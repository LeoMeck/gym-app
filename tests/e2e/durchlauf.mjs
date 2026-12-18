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
  const rollbar = async (soll = 'auto') => { await p.waitForTimeout(100); assert.equal(await p.evaluate(() => getComputedStyle(document.getElementById('rollbereich')).overflowY), soll, soll === 'auto' ? 'Seite lässt sich nicht mehr scrollen' : 'Seite scrollt hinter dem Dialog') }
  const klick = (name, exact = true) => p.getByRole('button', { name, exact }).first().click()
  const bild = async (n) => { if (process.env.E2E_BILDER) { await p.waitForTimeout(400); await p.screenshot({ path: path.join(process.env.E2E_BILDER, `${n}.png`) }) } }
  const schritt = async (name, f) => { try { await f() } catch (e) { console.log(`FEHLER bei: ${name}\n${p.url()}\n${await p.evaluate(() => document.body.innerText).catch(() => '(Seite nicht lesbar)')}\nMeldungen: ${fehler.join(' | ')}`); await bild('fehler'); throw e } if (!(await p.getByRole('dialog').count()) && await p.locator('#rollbereich').count()) await rollbar(); console.log(`ok  ${name}`); const quer = await p.evaluate(() => Math.max(document.documentElement.scrollWidth - innerWidth, ...[...document.querySelectorAll('#rollbereich')].map((r) => r.scrollWidth - r.clientWidth))); assert.ok(quer <= 0, `${name}: Seite ist ${quer}px zu breit`) }
  const weiterUm = async (tage) => { start.setDate(start.getDate() + tage); await p.clock.setSystemTime(start); await p.reload() }

  await schritt('Einrichtung mit Unterbrechung', async () => {
    await p.goto(URL_)
    await klick('Neu starten')
    await p.getByRole('heading', { name: 'Wie willst du die App nutzen?' }).waitFor()
    assert.equal(await p.getByRole('radio', { name: /^Komplett/ }).getAttribute('aria-checked'), 'true')
    await klick('Weiter')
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
    // Weit nach unten gezogen bleibt die Übung in ihrem Tag, auf dem letzten Platz
    const tage = () => p.locator('[data-tag]').evaluateAll((k) => k.map((t) => [...t.querySelectorAll('[data-zeile] button:first-child > span:first-child')].map((s) => s.textContent)))
    const t0 = await tage()
    const start = await p.locator('[data-zeile]').first().boundingBox()
    await p.mouse.move(start.x + start.width - 8, start.y + start.height / 2); await p.mouse.down()
    const tag2 = await p.locator('[data-tag]').nth(1).boundingBox()
    for (let i = 1; i <= 8; i++) { await p.mouse.move(start.x + 200, start.y + ((tag2.y + 200 - start.y) * i) / 8); await p.waitForTimeout(16) }
    await bild('ziehen-grenze')
    await p.mouse.up(); await p.waitForTimeout(150)
    const [erste, ...rest] = t0[0]
    assert.deepEqual(await tage(), [[...rest, erste], ...t0.slice(1)])
    await p.getByRole('button', { name: `${erste} verschieben` }).first().focus()
    for (const _ of rest) await p.keyboard.press('ArrowUp')
    assert.deepEqual(await tage(), t0)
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
  // Ernährung mit nachgestellten Antworten von Open Food Facts, damit der Durchlauf ohne Internet funktioniert
  const PRODUKT = { code: '4337185761638', product_name: 'Magerquark', brands: 'Testmarke', serving_quantity: 125, product_quantity: 500, allergens_tags: ['en:milk'], nutriments: { 'energy-kcal_100g': 68, proteins_100g: 12, carbohydrates_100g: 4, fat_100g: 0.3 } }
  const stelleNach = async () => {
    await ctx.route('https://search.openfoodfacts.org/**', (r) => r.fulfill({ json: { hits: [PRODUKT, { ...PRODUKT, code: '2', product_name: 'Quark ohne Werte', nutriments: {} }] }, headers: { 'access-control-allow-origin': '*' } }))
    await ctx.route('https://world.openfoodfacts.org/**', (r) => r.fulfill({ json: { product: { ...PRODUKT, traces_tags: ['en:nuts'] } }, headers: { 'access-control-allow-origin': '*' } }))
  }
  const tab = (n) => p.getByRole('navigation', { name: 'Hauptnavigation' }).getByRole('button', { name: n }).click()
  await schritt('Ernährung einrichten', async () => {
    await klick(/^Ernährung einrichten/, false)
    await p.getByRole('heading', { name: 'Deine Ernährung' }).waitFor()
    await bild('ern-angaben')
    assert.ok(await p.getByRole('button', { name: 'Bedarf berechnen' }).isDisabled())
    await p.getByLabel('Schritte pro Tag').fill('8000')
    await klick('Milch')
    await p.getByLabel('Mag ich nicht', { exact: true }).fill('Rosinen')
    await klick('Mag ich nicht hinzufügen')
    await p.getByRole('button', { name: 'Rosinen entfernen' }).waitFor()
    await klick('Bedarf berechnen')
    await p.getByText('So wird gerechnet').waitFor()
    await bild('ern-ziele')
    await klick('Ziele anpassen')
    await p.getByRole('dialog').getByLabel('Kalorien').fill('2500')
    await p.getByText(/ergeben zusammen/).waitFor()
    await bild('ern-eigene')
    await klick('Eigene Ziele speichern')
    await p.getByText('Von dir festgelegt').waitFor()
    await klick('Ziele anpassen'); await klick('Wieder berechnete Ziele nutzen')
    await p.getByText(/Berechnet für/).waitFor()
    await klick('Zur Tagesübersicht')
    await p.getByRole('heading', { name: 'Heute', exact: true }).waitFor()
  })
  await schritt('Lebensmittel suchen und eintragen', async () => {
    await stelleNach()
    await klick('Frühstück hinzufügen')
    await p.getByLabel('Lebensmittel suchen').fill('magerquark')
    await klick('Suchen')
    await p.getByRole('button', { name: /^Magerquark/ }).waitFor()
    await bild('ern-suche')
    await klick(/^Quark ohne Werte/, false)
    await p.getByRole('button', { name: 'Werte korrigieren' }).waitFor() // Einzelabruf liefert vollständige Werte
    await klick('Zurück zur Auswahl')
    await klick(/^Magerquark/, false)
    await p.getByText('Enthält Milch.').waitFor()
    await p.getByText('Allergene und Zutaten werden geprüft').waitFor({ state: 'detached' })
    assert.equal(await p.getByLabel('Menge in g', { exact: true }).inputValue(), '125')
    await p.getByLabel('Menge in g', { exact: true }).fill('250')
    await p.getByText('170 kcal', { exact: true }).waitFor()
    await bild('ern-detail')
    await klick('Eintragen')
    await p.getByText('170 kcal · 30 g Protein').waitFor()
  })
  await schritt('Eigenes Lebensmittel, ändern und löschen', async () => {
    await klick('Mittagessen hinzufügen')
    await klick('Eigenes Lebensmittel anlegen')
    const d = p.getByRole('dialog')
    await d.getByLabel('Name').fill('Nudelsalat')
    for (const [l, w] of [['Kalorien', '180'], ['Protein', '5,5'], ['Kohlenhydrate', '22'], ['Fett', '7,5']]) await d.getByLabel(l).fill(w)
    await bild('ern-eigenes')
    await klick('Speichern'); await klick('100 g'); await klick('Eintragen')
    await klick(/^Nudelsalat/, false)
    await klick('Menge in g erhöhen'); await klick('Speichern')
    await p.getByText('198 kcal', { exact: true }).waitFor()
    await bild('ern-tag')
    await klick(/^Nudelsalat/, false); await klick('Eintrag löschen'); await klick('Abbrechen')
    await p.getByRole('button', { name: /^Nudelsalat/ }).waitFor()
    await klick(/^Nudelsalat/, false); await klick('Eintrag löschen'); await klick('Löschen')
    await p.getByRole('button', { name: /^Nudelsalat/ }).waitFor({ state: 'detached' })
    await tab('Dashboard')
    await p.getByText('Ernährung heute').waitFor()
    await bild('ern-dashboard')
  })
  await schritt('Eigene Mahlzeit aus Zutaten, von Hand, mit einem Tippen eintragen', async () => {
    const d = p.getByRole('dialog')
    await tab('Ernährung')
    await klick('Abendessen hinzufügen'); await klick('Eigene Mahlzeit anlegen')
    await d.getByLabel('Name der Mahlzeit').fill('Skyr-Bowl')
    await klick('Lebensmittel auswählen')
    await bild('ern-zutat')
    await d.getByRole('button', { name: /^Magerquark/ }).first().click()
    await d.getByLabel('Menge in g', { exact: true }).fill('100')
    await klick('Zur Mahlzeit hinzufügen')
    await klick('Oder Zutat von Hand eintragen')
    for (const [l, w] of [['Name', 'Beeren'], ['Protein', '1'], ['Kohlenhydrate', '10'], ['Fett', '0']]) await d.getByLabel(l).fill(w)
    await p.getByText('Aus den Makros berechnet: 44 kcal').waitFor()
    await klick('Zur Mahlzeit hinzufügen')
    assert.equal(await d.getByLabel('Name der Mahlzeit').inputValue(), 'Skyr-Bowl')
    await p.getByText('112 kcal', { exact: true }).waitFor()
    await bild('ern-mahlzeit')
    await d.getByRole('button', { name: 'Schließen' }).click()
    await p.getByText('Änderungen verwerfen?').waitFor(); await klick('Abbrechen')
    await klick('Nur speichern')
    await klick('Skyr-Bowl eintragen'); await d.waitFor({ state: 'detached' })
    await p.getByRole('button', { name: /^Skyr-Bowl/ }).waitFor()
    await klick('Abendessen hinzufügen'); await bild('ern-mahlzeiten')
    await klick('Skyr-Bowl bearbeiten'); await d.getByLabel('Magerquark', { exact: true }).fill('200'); await klick('Speichern und eintragen'); await d.waitFor({ state: 'detached' })
    await p.getByText('292 kcal · ', { exact: false }).waitFor() // 112 + 180
    // Zwei Fenster schließen gleichzeitig: Danach muss die Seite wieder scrollen (Fehler vom 16.12.2026)
    await klick('Snacks hinzufügen'); await klick('Eigene Mahlzeit anlegen'); await d.getByLabel('Name der Mahlzeit').fill('Test'); await rollbar('hidden')
    await d.getByRole('button', { name: 'Schließen' }).click(); await klick('Verwerfen'); await d.waitFor({ state: 'detached' })
    await rollbar()
    await klick('Snacks hinzufügen'); await klick('Von Hand eintragen')
    for (const [l, w] of [['Name', 'Riegel'], ['Protein', '20'], ['Kohlenhydrate', '20'], ['Fett', '7'], ['Kalorien', '210']]) await d.getByLabel(l).fill(w)
    await bild('ern-hand'); await klick('Eintragen')
    await p.getByText('210 kcal', { exact: true }).waitFor()
    await bild('ern-tag-mahlzeit')
    // Nach links wischen legt den Mülleimer frei, erst das Antippen löscht
    const riegel = p.getByRole('button', { name: /^Riegel.*kcal/ }).first(), muell = p.getByRole('button', { name: 'Riegel löschen' })
    const oben = () => p.evaluate(() => document.getElementById('rollbereich').scrollTop)
    let vorherOben = 0
    const wische = async (dx, dy = 0, zeile = riegel) => {
      await zeile.evaluate((x) => x.scrollIntoView({ block: 'center' })); await p.waitForTimeout(100)
      vorherOben = await oben()
      const b = await zeile.boundingBox(), cdp = await ctx.newCDPSession(p), x = b.x + 250, y = b.y + b.height / 2
      const t = (type, i) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: x + dx * i, y: y + dy * i }] })
      await t('touchStart', 0); for (let i = 1; i <= 8; i++) { await t('touchMove', i / 8); await p.waitForTimeout(16) } await t('touchEnd'); await p.waitForTimeout(300)
    }
    await wische(-20); assert.equal(await muell.count(), 0)
    await wische(0, 120); assert.ok((await oben()) < vorherOben, 'Senkrecht wischen scrollt weiter'); assert.equal(await muell.count(), 0)
    await wische(-120); await muell.waitFor(); await bild('ern-wischen'); assert.equal(await d.count(), 0)
    await riegel.click({ position: { x: 120, y: 20 } }); await muell.waitFor({ state: 'detached' }); assert.equal(await d.count(), 0)
    await wische(-120); await muell.click(); await p.getByText('Riegel gelöscht.').waitFor(); await riegel.waitFor({ state: 'detached' })
    // Über die Mitte hinaus geschoben: löscht ohne weiteres Tippen
    const bowls = p.getByRole('button', { name: /^Skyr-Bowl.*kcal/ })
    assert.equal(await bowls.count(), 2)
    await wische(-230, 0, bowls.first()); await p.getByText('Skyr-Bowl gelöscht.').waitFor(); await p.waitForTimeout(200)
    assert.equal(await bowls.count(), 1)
    // den Rest über das Fenster entfernen, damit die folgenden Schritte ihren Stand behalten
    for (const n of [/^Skyr-Bowl/]) {
      const vorher = await p.getByRole('button', { name: n }).count()
      await klick(n, false)
      await klick('Ganze Mahlzeit löschen'); await klick('Löschen'); await d.waitFor({ state: 'detached' })
      for (let i = 0; i < 40 && (await p.getByRole('button', { name: n }).count()) >= vorher; i++) await p.waitForTimeout(50)
    }
    assert.equal(await p.getByRole('button', { name: /^(Skyr-Bowl|Riegel)/ }).count(), 0)
    await tab('Dashboard')
  })
  await schritt('Rezept ansehen, einplanen, mit einem Tippen eintragen, eigenes anlegen', async () => {
    const d = p.getByRole('dialog')
    await tab('Ernährung'); await p.getByText('Passt zu deinen offenen Makros').waitFor(); await bild('rez-vorschlag')
    await klick('Rezepte'); await p.getByRole('heading', { name: 'Rezepte', exact: true }).waitFor(); await bild('rez-liste')
    await p.getByLabel('Rezept suchen').fill('chili'); await klick(/^Chili con Carne/, false)
    await p.getByText('468 kcal', { exact: true }).waitFor()
    await klick('Portionen erhöhen'); await p.getByText('702 kcal', { exact: true }).waitFor()
    await klick('Lieblingsrezept'); await bild('rez-detail')
    await klick('Einplanen'); await d.getByRole('button', { name: 'Heute' }).click(); await d.getByRole('button', { name: 'Morgen' }).click(); await d.getByRole('button', { name: 'Einplanen' }).click(); await d.waitFor({ state: 'detached' })
    await p.goto(`${URL_}#/mahlzeitenplan`); await p.getByText('Chili con Carne').nth(1).waitFor(); await bild('rez-plan')
    await klick('Chili con Carne eintragen'); await p.getByText('Gegessen').waitFor()
    await tab('Ernährung'); await klick(/^Chili con Carne/, false); await klick('Ganze Mahlzeit löschen'); await klick('Löschen'); await d.waitFor({ state: 'detached' })
    await p.getByRole('button', { name: /^Chili con Carne/ }).waitFor({ state: 'detached' })
    await p.goto(`${URL_}#/rezept-bearbeiten`)
    await p.getByLabel('Name', { exact: true }).fill('Testbrei'); await p.getByLabel('Dauer').fill('5'); await p.getByLabel('Ergibt Portionen').fill('2')
    await klick('Zutat hinzufügen'); await d.getByLabel('Lebensmittel suchen').fill('hafer'); await d.getByRole('button', { name: /^Haferflocken/ }).first().click(); await klick('Zum Rezept hinzufügen'); await d.waitFor({ state: 'detached' })
    await p.getByLabel('Haferflocken', { exact: true }).fill('200'); await p.getByLabel('Zubereitung').fill('Kochen.\nEssen.')
    await bild('rez-neu'); await klick('Speichern')
    await p.getByRole('heading', { name: 'Testbrei' }).waitFor(); await p.getByText('379 kcal', { exact: true }).waitFor()
    await tab('Dashboard')
  })
  await schritt('Gewicht eintragen, Dashboard und Tab Fortschritt', async () => {
    const d = p.getByRole('dialog')
    await klick('Gewicht eintragen'); await d.getByLabel('Körpergewicht', { exact: true }).fill('82,4'); await klick('Speichern'); await d.waitFor({ state: 'detached' })
    await p.getByText('82,4 kg').first().waitFor()
    await tab('Fortschritt'); await p.getByRole('heading', { name: 'Fortschritt', exact: true }).waitFor(); await p.getByText('82,4 kg').first().waitFor(); await bild('fort-koerper')
    for (const n of ['Training', 'Muskeln', 'Ernährung', 'Körper']) { await p.getByRole('radio', { name: n, exact: true }).click(); await p.waitForTimeout(300); await bild(`fort-${n}`) }
    // Umfänge (v4): Messanleitung aufklappen, einen Wert eintragen, im Diagrammsatz sehen
    await klick('Umfänge messen'); await d.getByRole('button', { name: 'Wo messen: Bauchumfang' }).click(); await d.getByText('Auf Höhe des Bauchnabels', { exact: false }).waitFor()
    assert.ok(await d.getByRole('button', { name: 'Speichern' }).isDisabled())
    await d.getByLabel('Bauchumfang', { exact: true }).fill('85,5'); await d.getByLabel('Oberarm', { exact: true }).fill('3600'); await d.getByRole('alert').waitFor()
    await d.getByLabel('Oberarm', { exact: true }).fill('36'); await bild('masse'); await klick('Speichern'); await d.waitFor({ state: 'detached' })
    await p.getByText('Bauchumfang: 85,5 cm', { exact: false }).waitFor(); await p.getByRole('heading', { name: 'Messungen' }).waitFor()
    await p.evaluate(() => document.getElementById('rollbereich').scrollTo(0, 0))
    // Beim Wechsel bleibt der Kopf stehen: kein Neuaufbau, kein Sprung, kein leerer Bereich (von Leo gemeldet am 17.12.2026)
    for (const n of ['Training', 'Ernährung', 'Körper']) {
      const r = await p.evaluate(async (n) => {
        const wahl = () => document.querySelector('[role=radiogroup][aria-label=Bereich]'), kopf = wahl(), y = kopf.getBoundingClientRect().top, rest = () => kopf.parentElement.lastElementChild.childElementCount
        let sprung = 0, leer = false, neu = false
        ;[...kopf.children].find((b) => b.textContent === n).click()
        for (let i = 0; i < 30; i++) { await new Promise((r) => requestAnimationFrame(r)); neu ||= wahl() !== kopf; sprung = Math.max(sprung, Math.abs((wahl()?.getBoundingClientRect().top ?? 999) - y)); leer ||= !rest() || !!kopf.parentElement.querySelector('[role=status]') }
        return { sprung, leer, neu, an: kopf.querySelector('[aria-checked=true]').textContent }
      }, n)
      assert.deepEqual(r, { sprung: 0, leer: false, neu: false, an: n })
    }
    await tab('Dashboard')
  })
  await schritt('Dashboard bearbeiten: entfernen, hinzufügen, verschieben', async () => {
    const reihe = () => p.locator('[data-widget]').evaluateAll((x) => x.map((y) => y.dataset.widget).join())
    const warte = async (soll) => { for (let i = 0; i < 40 && (await reihe()) !== soll; i++) await p.waitForTimeout(50); assert.equal(await reihe(), soll) }
    const zieh = async (w, dy, halten) => {
      const k = p.locator(`[data-widget="${w}"]`); await k.evaluate((x) => x.scrollIntoView({ block: 'center' })); await p.waitForTimeout(100)
      const b = await k.boundingBox(), cdp = await ctx.newCDPSession(p), x = halten ? b.x + 120 : b.x + b.width - 10, y = b.y + 60
      const t = (type, i) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y: y + dy * i }] })
      await t('touchStart', 0); if (halten) { await p.waitForTimeout(50); await p.clock.runFor(300); await p.waitForTimeout(50) }
      for (let i = 1; i <= 8; i++) { await t('touchMove', i / 8); await p.waitForTimeout(20) }
      if (halten) await bild('dash-ziehen')
      await t('touchEnd'); await p.waitForTimeout(150)
    }
    await klick('Dashboard bearbeiten')
    await warte('training,coach,ernaehrung,gewicht,fortschritt,ziel,letztes')
    await klick('Coach entfernen'); await klick('Körpergewicht entfernen'); await klick('Trainingsfortschritt entfernen')
    await warte('training,ernaehrung,ziel,letztes')
    await bild('dash-bearbeiten')
    await zieh('ernaehrung', -230); await warte('ernaehrung,training,ziel,letztes')
    await zieh('ziel', -260, true); await warte('ernaehrung,ziel,training,letztes')
    await klick('Ziel und Trainingswoche entfernen'); await warte('ernaehrung,training,letztes')
    await klick('Ernährung entfernen'); await bild('dash-entfernt')
    await klick('Fertig')
    assert.equal(await p.getByText('Ernährung heute').count(), 0)
    await p.reload(); await klick('Dashboard bearbeiten'); await warte('training,letztes')
    await klick('Ernährung hinzufügen'); await klick('Ziel und Trainingswoche hinzufügen'); await warte('training,letztes,ernaehrung,ziel')
    await klick('Körpergewicht hinzufügen'); await klick('Trainingsfortschritt hinzufügen'); await warte('training,letztes,ernaehrung,ziel,gewicht,fortschritt')
    await klick('Coach hinzufügen'); await warte('training,letztes,ernaehrung,ziel,gewicht,fortschritt,coach')
    await klick('Fertig'); await p.getByText('Ernährung heute').waitFor(); await bild('dash-fertig')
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
  await schritt('Ernährung ohne Netz: lokale Lebensmittel, häufige Mahlzeit, Hinweis bei der Suche', async () => {
    for (const u of ['https://search.openfoodfacts.org/**', 'https://world.openfoodfacts.org/**']) { await ctx.unroute(u); await ctx.route(u, (r) => r.abort('internetdisconnected')) }
    await tab('Ernährung')
    await klick('Frühstück hinzufügen')
    await p.getByText('Wieder eintragen').waitFor()
    await p.getByLabel('Lebensmittel suchen').fill('skyr')
    await klick('Suchen')
    await p.getByRole('alert').getByText(/Keine Internetverbindung|nicht erreichbar/).waitFor()
    await bild('ern-offline')
    await p.getByLabel('Lebensmittel suchen').fill('nudel')
    await p.getByRole('button', { name: /^Nudelsalat/ }).waitFor()
    await p.getByLabel('Lebensmittel suchen').fill('')
    await p.getByText('Wieder eintragen').locator('..').getByRole('button').first().click()
    await p.getByText('170 kcal · 30 g Protein').waitFor()
    // Kalender: zwei Wochen zurück, dann über den Punkt auf gestern
    const ort = (n) => { const x = new Date(start); x.setDate(x.getDate() + n); return x }, tagName = (n) => ort(n).toLocaleDateString('de-DE', { day: 'numeric', month: 'long' })
    const zumMonat = async (von, bis) => { const n = (ort(von).getFullYear() - ort(bis).getFullYear()) * 12 + ort(von).getMonth() - ort(bis).getMonth(); for (let i = 0; i < Math.abs(n); i++) await klick(n > 0 ? 'Vorheriger Monat' : 'Nächster Monat') }
    await klick('Kalender'); await zumMonat(0, -1)
    await p.getByRole('button', { name: `${tagName(-1)}, mit Einträgen` }).waitFor()
    await bild('ern-kalender')
    await zumMonat(-1, -14); await klick(tagName(-14))
    await p.getByRole('heading', { name: ort(-14).toLocaleDateString('de-DE', { weekday: 'long' }) }).waitFor()
    await p.getByRole('dialog').waitFor({ state: 'detached' }); await bild('ern-alter-tag')
    await klick('Kalender'); await zumMonat(-14, -1); await klick(`${tagName(-1)}, mit Einträgen`)
    await p.getByRole('heading', { name: 'Gestern' }).waitFor()
    await klick('Zurück zu heute')
    await p.getByRole('heading', { name: 'Heute', exact: true }).waitFor()
    await klick('Vorheriger Tag')
    await p.getByRole('heading', { name: 'Gestern' }).waitFor()
    await p.getByText('170 kcal · 30 g Protein').waitFor()
    await klick('Nächster Tag')
    await p.reload()
    await p.getByText('170 kcal · 30 g Protein').waitFor()
    await tab('Dashboard')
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
    assert.equal(b.daten.meal_items.length, 2)
    assert.equal(b.daten.weight_entries.length, 1)
    assert.ok(b.daten.recipes.some((r) => r.name === 'Testbrei'))
    assert.equal(b.daten.meal_plans.length, 2)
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
    await p.getByRole('button', { name: 'Dashboard bearbeiten' }).waitFor()
    await p.goto(`${URL_}#/rezepte`); await p.getByText('Testbrei').waitFor(); await p.goto(`${URL_}#/dashboard`)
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
  await schritt('Wochenbericht der letzten Trainingswoche', async () => {
    await klick(/^Wochenbericht/, false)
    await p.getByRole('heading', { name: 'Wochenbericht', exact: true }).waitFor(); await p.getByText('Für die nächste Woche').waitFor(); await bild('bericht')
    await klick('Neu rechnen')
    await tab('Dashboard'); await p.getByText('Letztes Training').waitFor()
    assert.equal(await p.getByRole('button', { name: /^Wochenbericht/ }).count(), 0, 'gelesener Bericht wird nicht mehr gemeldet')
  })
  await schritt('Muskeln am Körper gewichten', async () => {
    await p.goto(`${URL_}#/profil/prioritaeten`)
    const hinten = p.getByRole('group', { name: 'Körper von hinten' })
    const tippe = async (g, n) => { const z = g.getByRole('button', { name: n }).locator('path').first(); await z.evaluate((x) => x.scrollIntoView({ block: 'center' })); const b = await z.boundingBox(); await p.mouse.click(b.x + b.width / 2, b.y + b.height / 2) }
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
  await schritt('Muskel-Heatmap: Färbung, Liste, Details', async () => {
    await p.goto(`${URL_}#/fortschritt/muskeln`)
    await p.getByRole('heading', { name: 'Sätze pro Woche' }).waitFor(); await bild('heatmap')
    await p.getByRole('radio', { name: 'Diese Woche' }).click(); await p.getByRole('radio', { name: /^Schnitt/ }).click()
    assert.equal(await p.getByRole('radiogroup', { name: 'Zeitraum' }).count(), 0)
    const z = p.getByRole('group', { name: 'Körper von vorn' }).getByRole('button', { name: /^Schultern/ }).locator('path').first(); await z.evaluate((x) => x.scrollIntoView({ block: 'center' })); const bb = await z.boundingBox(); await p.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2)
    const d = p.getByRole('dialog'); await d.getByText('Sätze diese Woche').waitFor(); await d.getByRole('heading', { name: /Übungen der letzten/ }).waitFor(); await d.getByRole('heading', { name: 'Schultern' }).waitFor(); await bild('heatmap-muskel')
    await d.getByRole('button', { name: 'Schließen' }).click(); await d.waitFor({ state: 'detached' })
    await p.getByRole('button', { name: /^Quadrizeps\s*\d/ }).click(); await d.getByText('Zielbereich pro Woche').waitFor()
    await d.getByRole('button', { name: 'Schließen' }).click(); await d.waitFor({ state: 'detached' })
    await p.getByText('nicht wie viel ein Muskel tatsächlich gewachsen ist', { exact: false }).waitFor()
  })
  await schritt('Coach: Hinweis ansehen, Plan nach Bestätigung ändern', async () => {
    // Hinweis direkt in die Datenbank legen, damit der Ablauf nicht vom Zufall der Testdaten abhängt
    const alt = await p.evaluate(() => new Promise((ok, no) => {
      const r = indexedDB.open('gym-app')
      r.onerror = () => no(r.error)
      r.onsuccess = () => {
        const d = r.result, tx = d.transaction(['plans', 'plan_exercises', 'coach_hints'], 'readwrite')
        tx.objectStore('plans').getAll().onsuccess = (e) => {
          const plan = e.target.result.find((x) => x.status === 'aktiv')
          tx.objectStore('plan_exercises').getAll().onsuccess = (f) => {
            const u = f.target.result.find((x) => x.planId === plan.id), t = new Date().toISOString()
            tx.objectStore('coach_hints').put({ id: 'e2e-hinweis', createdAt: t, updatedAt: t, tag: t.slice(0, 10), schluessel: `alternative:${u.uebungId}`, regel: 'alternative', titel: 'Testhinweis: Übung ersetzen?', text: 'Nur für den Durchlauf.', begruendung: ['In 2 der letzten 3 Trainings ausgelassen.'], daten: {}, quelle: 'praxisregel', aktion: { art: 'tausch', uebungId: u.uebungId, neuId: u.uebungId === 'kh_curl' ? 'sz_curl' : 'kh_curl' }, positiv: false, status: 'offen', beantwortetAt: null })
            tx.oncomplete = () => { d.close(); ok(u.uebungId) }
          }
        }
      }
    }))
    await p.goto(`${URL_}#/coach/e2e-hinweis`)
    await p.getByRole('heading', { name: 'Testhinweis: Übung ersetzen?' }).waitFor(); await p.getByText('Praxisregel, keine einzelne Studie').waitFor(); await bild('coach-hinweis')
    await klick('Annehmen'); const d = p.getByRole('dialog'); await d.getByText('Bisherige Trainings bleiben unverändert').waitFor()
    await d.getByRole('button', { name: 'Abbrechen' }).click(); await d.waitFor({ state: 'detached' })
    await klick('Annehmen'); await d.getByRole('button', { name: 'Ja, Plan ändern' }).click()
    await p.getByRole('heading', { name: 'Beantwortet' }).waitFor(); await p.getByText('angenommen', { exact: true }).waitFor(); await bild('coach-uebersicht')
    await p.getByText('Wann sich der Coach meldet').waitFor()
    await p.goto(`${URL_}#/plan`); await p.waitForTimeout(500)
    assert.ok(alt, 'Planübung gefunden')
    await p.goto(`${URL_}#/dashboard`); await p.getByText('Coach', { exact: true }).first().waitFor(); await bild('dash-coach')
  })
  await schritt('Nutzungsart wechseln: Bereiche verschwinden und kommen mit ihren Daten zurück', async () => {
    const nav = p.getByRole('navigation', { name: 'Hauptnavigation' })
    await p.goto(`${URL_}#/einstellungen`); await p.getByRole('radio', { name: /^Nur Trainingsbegleiter/ }).click()
    await p.goto(`${URL_}#/dashboard`); await nav.waitFor()
    assert.equal(await nav.getByRole('button', { name: 'Ernährung' }).count(), 0)
    assert.equal(await p.getByText('Ernährung heute').count(), 0)
    assert.equal(await p.getByText('Keine offenen Hinweise').count() + await p.getByText('Testhinweis').count(), 0)
    await p.goto(`${URL_}#/fortschritt`); await p.getByRole('radio', { name: 'Muskeln', exact: true }).waitFor()
    assert.equal(await p.getByRole('radio', { name: 'Ernährung', exact: true }).count(), 0); await bild('nutzung-begleiter')
    await p.goto(`${URL_}#/einstellungen`); await p.getByRole('radio', { name: /^Komplett/ }).click()
    await p.goto(`${URL_}#/dashboard`); await nav.getByRole('button', { name: 'Ernährung' }).waitFor(); await p.getByText('Ernährung heute').waitFor()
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
    for (const [r, n] of [['einstellungen', 'hell-einstellungen'], ['dashboard', 'hell-dash'], ['training', 'hell-training'], ['ernaehrung', 'hell-ernaehrung'], ['profil/prioritaeten', 'hell-koerper'], ['plan', 'hell-plan']]) { await p.goto(`${URL_}#/${r}`); await p.waitForTimeout(400); await bild(n) }
    await p.goto(`${URL_}#/dashboard`)
    await starteTraining(); await p.waitForTimeout(400); await bild('hell-live')
    // Lange Zahlen müssen ganz zu sehen sein (von Leo gemeldet: 85,5 und 100 waren angeschnitten)
    const masse = p.viewportSize(), kgFeld = p.getByLabel('Gewicht in kg', { exact: true }), wdhFeld = p.getByLabel('Wiederholungen', { exact: true })
    for (const width of [390, 375, 320]) {
      await p.setViewportSize({ ...masse, width })
      for (const [f, w] of [...['85,5', '100', '102,5', '40'].map((w) => [kgFeld, w]), ...['100', '12'].map((w) => [wdhFeld, w])]) {
        await f.fill(w); await f.blur()
        const m = await f.evaluate((x) => { const c = document.createElement('canvas').getContext('2d'), s = getComputedStyle(x); c.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`; return { text: c.measureText(x.value).width, platz: x.clientWidth, schrift: s.fontSize } })
        assert.ok(m.text <= m.platz, `${w} passt bei ${width}px nicht`)
      }
      await kgFeld.fill('102,5'); await kgFeld.blur(); await bild(`zahl-${width}`)
    }
    await p.setViewportSize(masse)
    await klick('Tauschen'); await p.waitForTimeout(400); await bild('hell-tauschen'); await klick('Schließen')
    await p.goto(`${URL_}#/einstellungen`)
    await p.getByRole('radio', { name: 'Bunt', exact: true }).click(); await p.waitForTimeout(200); await p.reload()
    await p.getByRole('radio', { name: 'Bunt', exact: true }).waitFor(); await p.waitForTimeout(200)
    assert.deepEqual(await farben(), ['bunt', '#6fc6ff', 'dark'])
    assert.equal(await p.getByRole('radiogroup', { name: 'Akzentfarbe' }).count(), 0)
    for (const r of ['einstellungen', 'dashboard', 'training', 'ernaehrung', 'profil', 'live', 'plan', 'ernaehrung-ziele', 'fortschritt', 'fortschritt/training', 'rezepte', 'mahlzeitenplan']) { await p.goto(`${URL_}#/${r}`); await p.waitForTimeout(400); await bild(`bunt-${r}`) }
    await p.goto(`${URL_}#/einstellungen`)
    await p.getByRole('radio', { name: 'Dunkel' }).click()
    await p.waitForTimeout(200); assert.deepEqual(await farben(), ['dunkel', '#9d8cff', 'dark'])
    for (const r of ['dashboard', 'training', 'ernaehrung', 'profil']) { await p.goto(`${URL_}#/${r}`); await p.waitForTimeout(400); await bild(`grau-${r}`) }
  })
  await schritt('Alle Profilbereiche öffnen', async () => {
    for (const r of ['koerper', 'erfahrung', 'ziele', 'zeit', 'prioritaeten', 'einschraenkungen', 'vorlieben']) { await p.goto(`${URL_}#/profil/${r}`); await p.getByRole('button', { name: 'Speichern' }).waitFor() }
    for (const r of ['quellen', 'datenschutz', 'einstellungen', 'training', 'ernaehrung', 'ernaehrung-ziele', 'ernaehrung-angaben', 'plan', 'plan-wahl', 'fortschritt', 'fortschritt/training', 'fortschritt/ernaehrung', 'berichte', 'rezepte', 'mahlzeitenplan', 'rezept-bearbeiten']) { await p.goto(`${URL_}#/${r}`); await p.getByRole('heading', { level: 1 }).waitFor(); await bild(r) }
  })
  const klein = []
  for (const r of ['plan-wahl', 'dashboard', 'ernaehrung', 'fortschritt', 'fortschritt/training', 'berichte', 'rezepte', 'mahlzeitenplan', 'rezept-bearbeiten']) { await p.goto(`${URL_}#/${r}`); await p.waitForTimeout(400); klein.push(...await p.evaluate(() => [...document.querySelectorAll('button')].filter((b) => { const r = b.getBoundingClientRect(); return r.width && (r.height < 43.5 || r.width < 43.5) }).map((b) => `${location.hash} ${b.innerText || b.ariaLabel}`))) }
  assert.deepEqual(klein, [], 'zu kleine Touch-Flächen')
  assert.deepEqual(fehler.filter((f) => !/ERR_INTERNET_DISCONNECTED|Failed to load resource/.test(f)), [])
  console.log('Alles in Ordnung.')
} finally {
  await browser?.close()
  server.kill()
}
