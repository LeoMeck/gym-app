// Spielt die gebaute App in einem unsichtbaren Browser durch (Edge oder Chrome, leeres Testprofil).
// Aufruf: npm run build, dann npm run e2e. Bilder landen in dem Ordner aus E2E_BILDER, falls gesetzt.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { readFile, writeFile, mkdtemp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { chromium, devices } from 'playwright-core'

const PORT = 4188
const URL_ = `http://localhost:${PORT}/`
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'ignore' })
const tmp = await mkdtemp(path.join(tmpdir(), 'gym-e2e-'))
let browser
try {
  let da = false
  for (let i = 0; i < 100 && !da && server.exitCode === null; i++) { try { await fetch(URL_); da = true } catch { await new Promise((r) => setTimeout(r, 100)) } }
  assert.ok(da, 'Vorschau-Server startet nicht. Läuft noch ein anderer (npm run preview)? Dann zuerst beenden.')
  for (const channel of ['msedge', 'chrome']) { try { browser = await chromium.launch({ channel }); break } catch { /* nächster Browser */ } }
  assert.ok(browser, 'Weder Edge noch Chrome gefunden')
  const { defaultBrowserType: _, ...iphone } = devices['iPhone 14']
  const ctx = await browser.newContext({ ...iphone, viewport: { width: 390, height: 844 }, acceptDownloads: true, locale: 'de-DE', timezoneId: 'Europe/Berlin' })
  const fehler = []
  const neueSeite = async () => { const p = await ctx.newPage(); p.setDefaultTimeout(7000); const cdp = await ctx.newCDPSession(p); await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 59, topMax: 59, bottom: 34, bottomMax: 34 } }); p.on('pageerror', (e) => fehler.push(String(e))); p.on('console', (m) => m.type() === 'error' && fehler.push(m.text())); return p }
  let p = await neueSeite()
  const start = new Date(); start.setHours(10, 0, 0, 0)
  await p.clock.install({ time: start })
  const klick = (name, exact = true) => p.getByRole('button', { name, exact }).first().click()
  const bild = async (n) => { if (process.env.E2E_BILDER) { await p.waitForTimeout(400); await p.screenshot({ path: path.join(process.env.E2E_BILDER, `${n}.png`) }) } }
  const schritt = async (name, f) => { try { await f() } catch (e) { console.log(`FEHLER bei: ${name}\n${p.url()}\n${await p.evaluate(() => document.body.innerText).catch(() => '(Seite nicht lesbar)')}\nMeldungen: ${fehler.join(' | ')}`); await bild('fehler'); throw e } console.log(`ok  ${name}`); const quer = await p.evaluate(() => Math.max(document.documentElement.scrollWidth - innerWidth, ...[...document.querySelectorAll('#rollbereich')].map((r) => r.scrollWidth - r.clientWidth))); assert.ok(quer <= 0, `${name}: Seite ist ${quer}px zu breit`) }
  const weiterUm = async (tage) => { start.setDate(start.getDate() + tage); await p.clock.setSystemTime(start); await p.reload() }

  await schritt('Einrichtung mit Unterbrechung', async () => {
    await p.goto(URL_)
    await klick('Neu starten')
    await p.getByLabel('Alter', { exact: true }).fill('250')
    await p.getByRole('alert').waitFor()
    assert.ok(await p.getByRole('button', { name: 'Weiter' }).isDisabled())
    await p.getByLabel('Alter', { exact: true }).fill('27')
    await p.getByLabel('Größe').fill('182')
    await p.getByLabel('Gewicht').fill('81,5')
    await klick('Weiter')
    await p.getByLabel('Krafttraining seit').fill('14')
    await p.waitForTimeout(200)
    await p.reload()
    assert.equal(await p.getByLabel('Krafttraining seit').inputValue(), '14')
    for (let i = 0; i < 5; i++) { if (await p.getByText('Feste Trainingstage').count()) { await p.getByRole('button', { name: 'Montag', exact: true }).click(); await p.getByRole('button', { name: 'Freitag', exact: true }).click(); await bild('zeit') } await klick('Weiter'); await bild(`onboarding-${i + 3}`) }
    await klick('Pläne ansehen')
    await p.getByText('Wähle deinen Plan').waitFor()
    await bild('planwahl')
  })
  /** Startet im Dashboard und bestätigt die Rückfrage, falls heute schon trainiert wurde. */
  const starteTraining = async () => {
    await klick('Training starten')
    const frage = p.getByRole('button', { name: 'Trotzdem starten' })
    await frage.or(p.getByRole('navigation', { name: 'Übungen' })).first().waitFor()
    if (await frage.count()) await frage.click()
  }
  const namen = () => p.locator('[data-zeile] button:first-child > span:first-child').allInnerTexts()
  let reihenfolge = []
  /** Zieht eine Übung auf den Platz einer anderen, mit der Maus am Griff oder mit dem Finger nach langem Drücken. */
  const ziehe = async (von, nach, art) => {
    const zeile = (n) => p.locator('[data-zeile]', { has: p.getByText(n, { exact: true }) }).first()
    await zeile(von).evaluate((z) => z.scrollIntoView({ block: 'center' }))
    const a = await zeile(von).boundingBox(), b = await zeile(nach).boundingBox()
    const y0 = a.y + a.height / 2, y1 = b.y + b.height * (b.y > a.y ? 0.8 : 0.2)
    if (art === 'griff') {
      const x = a.x + a.width - 8
      await p.mouse.move(x, y0); await p.mouse.down()
      for (let i = 1; i <= 8; i++) { await p.mouse.move(x, y0 + ((y1 - y0) * i) / 8); await p.waitForTimeout(16) }
      await p.mouse.up()
    } else {
      const cdp = await ctx.newCDPSession(p), x = a.x + 60
      const t = (type, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] })
      await t('touchStart', y0); await p.waitForTimeout(100); await p.clock.runFor(450); await p.waitForTimeout(100)
      for (let i = 1; i <= 8; i++) { await t('touchMove', y0 + ((y1 - y0) * i) / 8); await p.waitForTimeout(16) }
      await bild('ziehen')
      await t('touchEnd')
    }
    await p.waitForTimeout(150)
  }
  await schritt('Eigene Aufteilung, dann Vorlage wählen', async () => {
    await p.getByRole('radio', { name: '2 T.' }).click()
    await klick('Eigene Aufteilung')
    for (const b of await p.getByRole('dialog').getByRole('button', { name: /^(Brust|Rücken|Quadrizeps)$/ }).all()) await b.click()
    await klick('Plan erstellen')
    await p.getByRole('heading', { name: 'Eigene Aufteilung' }).waitFor()
    await klick('Zurück')
    await p.getByRole('radio', { name: '4 T.' }).click()
    await klick(/Empfehlung/, false)
    await bild('plan')
    // Vorschlag vor der Übernahme anpassen: am Griff ziehen
    const vorher = await namen()
    await ziehe(vorher[0], vorher[2], 'griff')
    assert.deepEqual((await namen()).slice(0, 3), [vorher[1], vorher[2], vorher[0]])
    await ziehe(vorher[0], vorher[1], 'griff')
    assert.deepEqual(await namen(), vorher)
    // Lange drücken und ziehen, mit echtem Touch
    await ziehe(vorher[1], vorher[3], 'finger')
    assert.deepEqual((await namen()).slice(0, 4), [vorher[0], vorher[2], vorher[3], vorher[1]])
    assert.equal(await p.getByRole('dialog').count(), 0, 'Ziehen darf nichts öffnen')
    reihenfolge = await namen()
    await klick('Diesen Plan nehmen')
    await starteTraining()
  })

  const gewichte = []
  const training = async (gewicht, wdh) => {
    await p.getByRole('navigation', { name: 'Übungen' }).waitFor()
    const n = await p.getByRole('navigation', { name: 'Übungen' }).getByRole('button').count()
    for (let i = 0; i < n; i++) {
      for (let s = 0; s < 8; s++) {
        const haken = p.getByRole('button', { name: 'Satz abhaken' })
        await p.getByRole('button', { name: /^(Satz abhaken|Weiter: .*|Training beenden)$/ }).last().waitFor()
        if (!(await haken.count())) break
        if (gewicht && s === 0) { const f = p.getByLabel('Gewicht in kg', { exact: true }); await f.fill(gewicht); await f.blur() }
        if (wdh && s === 0) { const f = p.getByLabel('Wiederholungen', { exact: true }); if (await f.count()) { await f.fill(wdh); await f.blur() } }
        await haken.click()
        const trotzdem = p.getByRole('button', { name: 'Trotzdem abhaken' })
        await p.waitForTimeout(60)
        if (await trotzdem.count()) await trotzdem.click()
        await p.waitForTimeout(60)
      }
      const w = p.getByRole('button', { name: /^Weiter: / })
      if (await w.count()) { await w.click(); await p.waitForTimeout(60) }
    }
    await p.getByRole('button', { name: 'Training beenden' }).last().click()
    await klick('Beenden und speichern')
    await p.getByText('Training geschafft').waitFor()
  }
  await schritt('Schneller Feldwechsel: Eingabe landet im richtigen Feld', async () => {
    await p.getByLabel('Gewicht in kg', { exact: true }).waitFor()
    const gewicht = p.getByLabel('Gewicht in kg', { exact: true }), wdh = p.getByLabel('Wiederholungen', { exact: true })
    await p.evaluate(async () => {
      const f = (l) => document.querySelector(`input[aria-label="${l}"]`)
      f('Gewicht in kg').focus()
      f('Wiederholungen').focus()
      f('Wiederholungen').select()
      await new Promise((r) => setTimeout(r, 200))
    })
    await p.keyboard.insertText('9')
    assert.deepEqual([await gewicht.inputValue(), await wdh.inputValue()], ['0', '9'])
    await wdh.blur()
  })
  await schritt('Training übersteht Neuladen und Schließen der App', async () => {
    const f = p.getByLabel('Gewicht in kg', { exact: true })
    await f.fill('60'); await f.blur()
    const r = p.getByLabel('Wiederholungen', { exact: true })
    await r.fill('15'); await r.blur()
    await klick('Satz abhaken')
    await p.getByRole('button', { name: /Satz 1, erledigt: 60 kg/ }).waitFor()
    await bild('live')
    await p.close()
    p = await neueSeite()
    await p.clock.install({ time: start })
    await p.goto(URL_)
    await klick('Training fortsetzen')
    await p.getByRole('button', { name: /Satz 1, erledigt: 60 kg/ }).waitFor()
  })
  await schritt('Tippfehler-Warnung, Pausieren, Training beenden', async () => {
    await p.getByRole('button', { name: 'Gewicht in kg erhöhen' }).click()
    await klick('Training pausieren'); await klick('Weiter trainieren')
    await training('60', '15')
    await bild('fertig')
    await klick('Fertig')
    await p.getByText('Letztes Training').waitFor()
    await bild('dashboard')
  })
  await schritt('Offline: Start und ganzes Training ohne Netz', async () => {
    await p.evaluate(() => navigator.serviceWorker.ready)
    await p.waitForTimeout(500)
    await p.reload()
    await p.waitForFunction(() => navigator.serviceWorker.controller)
    await ctx.setOffline(true)
    server.kill()
    await weiterUm(1)
    await starteTraining()
    await training('50', '15')
    await klick('Fertig')
  })
  await schritt('Nächste Runde: Vorbelegung und Vorschlag nur nach Bestätigung', async () => {
    await p.getByRole('button', { name: 'Training', exact: true }).click()
    await klick(/^Oberkörper A/, false)
    // Heute ist schon ein Training beendet: erst nachfragen, Abbrechen startet nichts
    const frage = p.getByRole('dialog', { name: 'Heute schon trainiert' })
    await klick('Dieses Training starten')
    await frage.waitFor(); await p.waitForTimeout(350); await bild('schon-trainiert')
    await frage.getByRole('button', { name: 'Abbrechen' }).click()
    await frage.waitFor({ state: 'detached' })
    assert.ok(!p.url().includes('live'), 'Abbrechen darf nichts starten')
    await klick('Dieses Training starten'); await klick('Trotzdem starten')
    await p.getByText('Vorschlag: 62,5 kg').waitFor()
    await bild('vorschlag')
    assert.equal(await p.getByLabel('Gewicht in kg', { exact: true }).inputValue(), '60')
    await klick('Übernehmen')
    await p.waitForTimeout(150)
    assert.equal(await p.getByLabel('Gewicht in kg', { exact: true }).inputValue(), '62,5')
    await p.getByLabel('Gewicht in kg', { exact: true }).fill('300')
    await klick('Satz abhaken')
    await p.getByText('300 kg, stimmt das?').waitFor()
    await klick('Abbrechen')
    await p.getByLabel('Gewicht in kg', { exact: true }).fill('62,5')
    await training(null, '15')
    await p.getByText(/neue Rekorde?|Neuer Rekord/).first().waitFor()
    await bild('rekord')
    await klick('Fertig')
  })
  await schritt('Pausentimer', async () => {
    await p.getByRole('button', { name: 'Profil', exact: true }).click()
    await bild('profil')
    await klick(/^Einstellungen/, false)
    assert.equal(await p.getByRole('switch', { name: /Pausentimer/ }).getAttribute('aria-checked'), 'false')
    await p.getByRole('switch', { name: /Pausentimer/ }).click()
    await p.getByRole('switch', { name: /Automatisch/ }).waitFor()
    await klick('Zurück')
    await p.getByRole('button', { name: 'Dashboard', exact: true }).click()
    await starteTraining()
    await p.getByLabel('Gewicht in kg', { exact: true }).fill('50')
    await klick('Satz abhaken')
    await p.getByRole('timer').waitFor()
    await bild('timer')
    await p.getByRole('timer').click()
    await klick('15 Sekunden mehr')
    await bild('timer-gross')
    await klick('Timer verkleinern')
    await p.getByRole('timer').waitFor()
    await p.clock.runFor(400000)
    assert.equal(await p.getByRole('timer').count(), 0)
    await klick('Training beenden'); await klick('Training verwerfen'); await klick('Endgültig löschen')
    await starteTraining()
    await klick('Training beenden'); await klick('Training verwerfen'); await klick('Endgültig löschen')
  })
  await schritt('Navigationsleiste bleibt unten', async () => {
    const rand = () => p.evaluate(() => ({ unten: innerHeight - document.querySelector('nav[aria-label=Hauptnavigation]').getBoundingClientRect().bottom, fenster: document.documentElement.scrollHeight - innerHeight, roll: document.getElementById('rollbereich').scrollTop }))
    await p.getByRole('button', { name: 'Profil', exact: true }).click()
    await p.getByText('Alle Daten löschen').waitFor()
    assert.deepEqual(await rand(), { unten: 0, fenster: 0, roll: 0 })
    await p.evaluate(() => document.getElementById('rollbereich').scrollTo(0, 300))
    assert.deepEqual(await rand(), { unten: 0, fenster: 0, roll: 300 })
    await bild('gerollt')
    await p.reload()
    await p.getByText('Alle Daten löschen').waitFor()
    assert.equal((await rand()).unten, 0)
    await p.evaluate(() => document.getElementById('rollbereich').scrollTo(0, 300))
    await p.getByRole('button', { name: 'Dashboard', exact: true }).click()
    await p.getByText('Letztes Training').waitFor()
    assert.deepEqual(await rand(), { unten: 0, fenster: 0, roll: 0 })
  })
  // Leos iPhone am 16.12.2026: Fenster um die Statusleiste (62 pt) zu kurz, Dialog nach dem Tippen aus dem Bild geschoben
  await schritt('Zu kurzes iPhone-Fenster, nichts rutscht hoch', async () => {
    const q = await ctx.newPage()
    await (await ctx.newCDPSession(q)).send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 59, topMax: 59, bottom: 34, bottomMax: 34 } })
    await q.addInitScript(() => {
      Object.defineProperty(navigator, 'standalone', { value: true })
      Object.defineProperty(screen, 'height', { value: innerHeight + 62 })
    })
    const foto = async (n) => { if (process.env.E2E_BILDER) await q.screenshot({ path: `${process.env.E2E_BILDER}/${n}.png` }) }
    const hoehe = q.viewportSize().height
    const kasten = (l) => l.boundingBox()
    await q.goto(`${URL_}#/dashboard`)
    const nav = q.getByRole('navigation', { name: 'Hauptnavigation' })
    await nav.waitFor()
    const n = await kasten(nav)
    assert.equal(Math.round(n.y + n.height), hoehe, 'Leiste endet am sichtbaren Rand')
    assert.ok(n.height < 70, `Leiste ohne doppelten Abstand, ist ${n.height}`)
    assert.ok((await kasten(q.getByText(/^Guten /))).y >= 59 + 34, 'Begrüßung liegt unter dem unscharfen Bereich')
    await foto('kurz-dash')
    await q.goto(`${URL_}#/plan`)
    await q.getByRole('button', { name: /×/ }).first().click()
    const schiebe = () => q.evaluate(async () => {
      for (const e of [document.documentElement, document.body, document.getElementById('root')]) e.scrollTop = 700
      scrollTo(0, 62)
      await new Promise((r) => setTimeout(r, 60))
      return [scrollY, document.body.scrollTop, document.getElementById('root').scrollTop]
    })
    assert.deepEqual(await schiebe(), [0, 0, 0], 'Rahmen lässt sich verschieben')
    await q.getByRole('textbox', { name: 'Sätze' }).click()
    await q.keyboard.press('Enter')
    assert.deepEqual(await schiebe(), [0, 0, 0])
    const d = await kasten(q.getByRole('dialog'))
    assert.ok(d.y > 59 && Math.round(d.y + d.height) <= hoehe + 1, `Dialog im Bild: ${JSON.stringify(d)}`)
    await q.getByRole('dialog').getByRole('button', { name: 'Tauschen' }).click()
    await q.getByPlaceholder(/Kabel/).click()
    await q.waitForTimeout(350)
    assert.deepEqual(await schiebe(), [0, 0, 0])
    assert.ok((await kasten(q.getByPlaceholder(/Kabel/))).y < hoehe * 0.4, 'Suchfeld über der Tastatur')
    await foto('kurz-tauschen')
    await q.close()
  })
  await schritt('Übung tauschen mit Suche', async () => {
    await starteTraining()
    await p.getByRole('navigation', { name: 'Übungen' }).waitFor()
    await klick('Tauschen')
    await bild('tauschen')
    const suche = p.getByLabel('Übung suchen')
    await suche.fill('beinpresse')
    await p.getByRole('dialog').getByRole('button', { name: /^Beinpresse/ }).first().waitFor()
    await suche.fill('bizeps')
    await p.getByText(/Keine passende Übung/).waitFor()
    await suche.fill('einbeinige beinpresse')
    await bild('suche')
    await klick(/^Einbeinige Beinpresse/, false)
    await p.getByRole('heading', { name: 'Einbeinige Beinpresse' }).waitFor()
    await klick('Training beenden'); await klick('Training verwerfen'); await klick('Endgültig löschen')
  })
  await schritt('Plan bearbeiten', async () => {
    await p.getByRole('button', { name: 'Training', exact: true }).click()
    await bild('training')
    await klick('Bearbeiten')
    await p.locator('[data-zeile]').first().waitFor()
    assert.deepEqual(await namen(), reihenfolge, 'Reihenfolge wurde nicht gespeichert')
    await klick(/^Übung hinzufügen/, false); await klick('Schließen')
    await p.getByRole('button', { name: /×/ }).first().click()
    await klick('Sätze erhöhen')
    await bild('plan-bearbeiten')
    await klick('Schließen'); await klick('Speichern')
    await p.getByText(/Version 2/).waitFor()
  })
  const datei = path.join(tmp, 'backup.json')
  await schritt('Backup-Hinweis und Export', async () => {
    await weiterUm(15)
    await p.getByRole('button', { name: 'Dashboard', exact: true }).click()
    await klick(/Backup fällig/, false)
    const [d] = await Promise.all([p.waitForEvent('download'), klick('Daten exportieren')])
    await d.saveAs(datei)
    const b = JSON.parse(await readFile(datei, 'utf8'))
    assert.equal(b.daten.sessions.length, 3)
    await p.getByText('Backup fällig').waitFor({ state: 'detached' })
  })
  await schritt('Alles löschen und wiederherstellen', async () => {
    await p.reload()
    await p.getByRole('button', { name: 'Profil', exact: true }).click()
    await klick('Alle Daten löschen'); await klick('Weiter zum Löschen')
    await p.getByLabel('LÖSCHEN eintippen').fill('löschen')
    await klick('Endgültig löschen')
    await klick('Backup importieren')
    const kaputt = path.join(tmp, 'kaputt.json')
    await writeFile(kaputt, '{"app":"gym-app"')
    await p.getByLabel('Backup-Datei').setInputFiles(kaputt)
    await p.getByRole('alert').getByText(/beschädigt/).waitFor()
    await p.getByLabel('Backup-Datei').setInputFiles(datei)
    await p.getByText('Neue Einträge').waitFor()
    await bild('import')
    await klick('Jetzt importieren')
    await p.getByText('Letztes Training').waitFor()
  })
  await schritt('Deload nach 6 Trainingswochen', async () => {
    let gefunden = false
    for (let w = 0; w < 9 && !gefunden; w++) {
      await starteTraining()
      const f = p.getByLabel('Gewicht in kg', { exact: true })
      if ((await f.inputValue()) === '0') await f.fill('40')
      await klick('Satz abhaken')
      await p.waitForTimeout(100)
      await klick('Training beenden')
      await p.getByRole('dialog').getByText('ausgelassen').first().waitFor()
      if (!w) await bild('vorzeitig')
      await klick('Beenden und speichern')
      await p.getByText('Nicht absolviert').waitFor()
      if (!w) await bild('vorzeitig-fertig')
      await klick('Fertig')
      await weiterUm(7)
      await p.getByText('Letztes Training').waitFor()
      gefunden = (await p.getByRole('button', { name: /^Deload/ }).count()) > 0
    }
    assert.ok(gefunden, 'kein Deload-Hinweis')
    await klick(/^Deload/, false)
    await bild('deload')
    await klick('Überspringen')
    await p.getByRole('button', { name: /^Deload/ }).waitFor({ state: 'detached' })
  })
  await schritt('Muskeln am Körper gewichten', async () => {
    await p.goto(`${URL_}#/profil/prioritaeten`)
    const hinten = p.getByRole('group', { name: 'Körper von hinten' })
    const tippe = async (g, n) => { const b = await g.getByRole('button', { name: n }).locator('path').first().boundingBox(); await p.mouse.click(b.x + b.width / 2, b.y + b.height / 2) }
    await tippe(hinten, /^Gesäß/)
    await p.getByRole('radiogroup', { name: 'Gesäß' }).getByRole('radio', { name: 'Hoch' }).click()
    await tippe(p.getByRole('group', { name: 'Körper von vorn' }), /^Brust/)
    await p.getByRole('radiogroup', { name: 'Brust' }).getByRole('radio', { name: 'Aus' }).click()
    await tippe(hinten, /^Trizeps/)
    await p.getByRole('radiogroup', { name: 'Trizeps' }).getByRole('radio', { name: 'Erhalt' }).click()
    await bild('koerper')
    await p.evaluate(() => document.getElementById('rollbereich').scrollTo(0, 9999))
    await bild('koerper-unten')
    await klick('Speichern')
    await klick('Neue Pläne ansehen')
    await klick(/Empfehlung/, false)
    await p.getByText('Wie oft pro Woche', { exact: true }).waitFor()
    const brust = (await namen()).filter((n) => /bankdrücken|Brustpresse|Butterfly|Fliegende/i.test(n) && !/Reverse/i.test(n))
    assert.deepEqual(brust, [], 'Brust ist ausgeschlossen')
    await p.getByText('Wie oft pro Woche', { exact: true }).evaluate((z) => z.scrollIntoView())
    await bild('wochensaetze')
  })
  await schritt('Heller Modus und Akzentfarbe', async () => {
    const farben = () => p.evaluate(() => [document.documentElement.dataset.thema, getComputedStyle(document.documentElement).getPropertyValue('--color-akzent').trim(), getComputedStyle(document.body).colorScheme])
    assert.deepEqual(await farben(), ['dunkel', '#9d8cff', 'dark'])
    await p.goto(`${URL_}#/dashboard`); await p.waitForTimeout(400); await bild('dash-dunkel')
    await p.goto(`${URL_}#/einstellungen`)
    await p.getByRole('radio', { name: 'Türkis' }).click()
    await p.waitForTimeout(200); await bild('farbe-dunkel')
    await p.getByRole('radio', { name: 'Hell', exact: true }).click()
    await p.waitForTimeout(200)
    await p.reload()
    await p.getByRole('radio', { name: 'Hell', exact: true }).waitFor()
    assert.deepEqual(await farben(), ['hell', '#0a6f66', 'light'])
    await p.getByRole('radio', { name: 'Lavendel' }).click()
    await p.waitForTimeout(200)
    for (const [r, n] of [['einstellungen', 'hell-einstellungen'], ['dashboard', 'hell-dash'], ['training', 'hell-training'], ['profil/prioritaeten', 'hell-koerper'], ['plan', 'hell-plan']]) { await p.goto(`${URL_}#/${r}`); await p.waitForTimeout(400); await bild(n) }
    await p.goto(`${URL_}#/dashboard`)
    await starteTraining(); await p.waitForTimeout(400); await bild('hell-live')
    await klick('Tauschen'); await p.waitForTimeout(400); await bild('hell-tauschen'); await klick('Schließen')
    await p.goto(`${URL_}#/einstellungen`)
    await p.getByRole('radio', { name: 'Dunkel' }).click()
  })
  await schritt('Alle Profilbereiche öffnen', async () => {
    for (const r of ['koerper', 'erfahrung', 'ziele', 'zeit', 'prioritaeten', 'einschraenkungen', 'vorlieben']) { await p.goto(`${URL_}#/profil/${r}`); await p.getByRole('button', { name: 'Speichern' }).waitFor() }
    for (const r of ['quellen', 'datenschutz', 'einstellungen', 'training', 'plan', 'plan-wahl']) { await p.goto(`${URL_}#/${r}`); await p.getByRole('heading', { level: 1 }).waitFor(); await bild(r) }
  })
  const klein = await p.evaluate(() => [...document.querySelectorAll('button')].filter((b) => { const r = b.getBoundingClientRect(); return r.width && (r.height < 43.5 || r.width < 43.5) }).map((b) => b.innerText || b.ariaLabel))
  assert.deepEqual(klein, [], 'zu kleine Touch-Flächen')
  assert.deepEqual(fehler.filter((f) => !/ERR_INTERNET_DISCONNECTED|Failed to load resource/.test(f)), [])
  console.log('Alles in Ordnung.')
} finally {
  await browser?.close()
  server.kill()
}
