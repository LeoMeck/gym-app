import type { Art, MuskelAlle, Muster, Region, Uebung } from '../domain/types'

// Kompakte Liste. Muskeln, Geräte und Regionen durch Leerzeichen getrennt; Schritte und Fehler durch "|".
// Die Reihenfolge innerhalb eines Bewegungsmusters ist die Grundempfehlung (Praxisregel).
type Roh = [id: string, name: string, art: Art, schwierigkeit: 1 | 2 | 3, primaer: string, sekundaer: string, geraete: string, belastet: string, schritte: string, fehler: string]

const STUFE: Record<Art, number> = { langhantel: 2.5, kurzhantel: 2, maschine: 5, kabel: 2.5, koerper: 2.5 }
const MEHRGELENKIG: Muster[] = ['h_druecken', 'schraeg_druecken', 'v_druecken', 'h_ziehen', 'v_ziehen', 'kniebeuge', 'ausfallschritt', 'hueftstreckung']

const ROH: Record<Muster, Roh[]> = {
  h_druecken: [
    ['bankdruecken', 'Bankdrücken (Langhantel)', 'langhantel', 2, 'brust', 'trizeps schultern', 'langhantel bank rack', 'schulter ellenbogen handgelenk', 'Schulterblätter nach hinten unten ziehen, Füße fest am Boden|Stange kontrolliert zur unteren Brust senken|Kraftvoll nach oben drücken, Gesäß bleibt auf der Bank', 'Stange auf der Brust abprallen lassen|Ellenbogen ganz nach außen gestellt'],
    ['brustpresse', 'Brustpresse (Maschine)', 'maschine', 1, 'brust', 'trizeps schultern', 'brustpresse', '', 'Sitz so einstellen, dass die Griffe auf mittlerer Brusthöhe sind|Schulterblätter an die Lehne drücken|Nach vorn drücken, langsam zurückführen', 'Schultern wandern nach vorn|Gewicht zwischen den Wiederholungen ablegen'],
    ['kh_bankdruecken', 'Kurzhantel-Bankdrücken', 'kurzhantel', 2, 'brust', 'trizeps schultern', 'kurzhanteln bank', 'schulter', 'Hanteln über der Brust halten, Schulterblätter fixieren|Seitlich neben die Brust senken, Ellenbogen leicht angelegt|Nach oben zusammenführen', 'Hanteln zu tief fallen lassen|Gesäß hebt ab'],
    ['multi_bankdruecken', 'Bankdrücken an der Multipresse', 'maschine', 1, 'brust', 'trizeps schultern', 'multipresse bank', 'schulter handgelenk', 'Bank so stellen, dass die Stange zur unteren Brust geht|Kontrolliert senken|Drücken, ohne die Schultern anzuheben', 'Bank zu weit hinten platziert|Sicherung nicht eingestellt'],
    ['dips', 'Dips (Brust)', 'koerper', 3, 'brust trizeps', 'schultern', 'dipstation', 'schulter ellenbogen', 'Im Stütz den Oberkörper leicht vorbeugen|Absenken, bis die Oberarme etwa waagerecht sind|Hochdrücken', 'Zu tief absenken|Schultern hochziehen'],
    ['liegestuetz', 'Liegestütze', 'koerper', 1, 'brust', 'trizeps schultern bauch', '', 'handgelenk', 'Hände etwas breiter als schulterbreit, Körper gerade|Brust bis knapp über den Boden senken|Hochdrücken, Bauch bleibt angespannt', 'Hüfte hängt durch|Halbe Bewegung'],
    ['negativ_bankdruecken', 'Negativ-Bankdrücken (Langhantel)', 'langhantel', 2, 'brust', 'trizeps schultern', 'langhantel bank rack', 'ellenbogen handgelenk', 'Bank leicht nach unten neigen, Füße fixieren|Stange zur unteren Brust senken|Nach oben drücken', 'Ohne Sicherung mit schwerem Gewicht|Stange Richtung Hals senken'],
    ['brustpresse_scheiben', 'Brustpresse mit Scheiben (Plate Loaded)', 'maschine', 1, 'brust', 'trizeps schultern', 'brustpresse_scheiben', '', 'Sitz so einstellen, dass die Griffe auf mittlerer Brusthöhe sind|Schulterblätter an die Lehne drücken|Beide Arme gleichmäßig nach vorn drücken', 'Eine Seite drückt schneller|Schultern rollen nach vorn'],
    ['kabel_brustdruecken', 'Brustdrücken am Kabelzug', 'kabel', 2, 'brust', 'trizeps schultern bauch', 'kabelzug', '', 'Rollen auf Brusthöhe, Schrittstellung|Griffe nach vorn drücken und leicht zusammenführen|Kontrolliert zurück', 'Hohlkreuz|Ellenbogen weit hinter den Körper ziehen'],
    ['kh_bodendruecken', 'Kurzhantel-Drücken am Boden (Floor Press)', 'kurzhantel', 1, 'brust trizeps', 'schultern', 'kurzhanteln', '', 'Rückenlage, Beine angewinkelt|Hanteln senken, bis die Oberarme den Boden berühren|Kurz halten und hochdrücken', 'Oberarme auf den Boden fallen lassen|Handgelenke knicken ab'],
    ['dip_maschine', 'Dip-Maschine', 'maschine', 1, 'brust trizeps', 'schultern', 'dipmaschine', 'schulter', 'Aufrecht sitzen, Rücken an der Lehne|Griffe nach unten drücken|Langsam zurück, Schultern bleiben unten', 'Schultern hochziehen|Zu weit nach oben zurücklassen'],
    ['dips_unterstuetzt', 'Dips mit Unterstützung (Maschine)', 'koerper', 1, 'brust trizeps', 'schultern', 'klimmzug_assist', 'schulter ellenbogen', 'Auf das Polster knien, Oberkörper leicht vorbeugen|Absenken, bis die Oberarme etwa waagerecht sind|Hochdrücken. Trag als Gewicht 0 ein und schreib die Unterstützung in die Notiz', 'Zu tief absenken|Schultern zu den Ohren ziehen'],
  ],
  schraeg_druecken: [
    ['kh_schraegbank', 'Kurzhantel-Schrägbankdrücken', 'kurzhantel', 2, 'brust', 'schultern trizeps', 'kurzhanteln bank', 'schulter', 'Lehne auf etwa 30° stellen|Hanteln neben die obere Brust senken|Nach oben drücken, Schulterblätter bleiben fixiert', 'Lehne zu steil|Schwung aus dem Rücken'],
    ['schraegbrustpresse', 'Schrägbrustpresse (Maschine)', 'maschine', 1, 'brust', 'schultern trizeps', 'schraegbrustpresse', '', 'Griffe auf Höhe der oberen Brust einstellen|Nach schräg oben drücken|Langsam zurück', 'Schultern hochziehen|Zu kurze Bewegung'],
    ['lh_schraegbank', 'Schrägbankdrücken (Langhantel)', 'langhantel', 2, 'brust', 'schultern trizeps', 'langhantel bank rack', 'schulter ellenbogen handgelenk', 'Lehne auf etwa 30° stellen|Stange zur oberen Brust senken|Gerade nach oben drücken', 'Lehne zu steil|Handgelenke abgeknickt'],
    ['multi_schraegbank', 'Schrägbankdrücken an der Multipresse', 'maschine', 1, 'brust', 'schultern trizeps', 'multipresse bank', 'schulter handgelenk', 'Lehne auf etwa 30° stellen, Stange trifft die obere Brust|Kontrolliert senken|Nach oben drücken', 'Bank falsch ausgerichtet|Gewicht abprallen lassen'],
    ['schraegbrustpresse_scheiben', 'Schrägbrustpresse mit Scheiben (Plate Loaded)', 'maschine', 1, 'brust', 'schultern trizeps', 'schraegbrustpresse', '', 'Griffe auf Höhe der oberen Brust einstellen|Nach schräg oben drücken|Langsam zurück, Schulterblätter bleiben hinten', 'Gesäß hebt ab|Arme ruckartig strecken'],
    ['kabel_schraegdruecken', 'Schrägdrücken am Kabelzug', 'kabel', 2, 'brust', 'schultern trizeps', 'kabelzug bank', '', 'Bank auf etwa 30° zwischen die unteren Rollen stellen|Griffe über der oberen Brust zusammenführen|Langsam senken', 'Bank steht nicht mittig|Ellenbogen fallen weit nach unten'],
    ['landmine_druecken', 'Landmine-Drücken', 'langhantel', 2, 'brust schultern', 'trizeps bauch', 'langhantel landmine', '', 'Stangenende mit beiden Händen vor der Brust halten|Nach schräg oben drücken|Kontrolliert zur Brust zurück', 'Ins Hohlkreuz fallen|Nur aus den Beinen schieben'],
    ['liegestuetz_erhoeht', 'Liegestütze mit erhöhten Füßen', 'koerper', 2, 'brust', 'schultern trizeps bauch', 'bank', 'handgelenk schulter', 'Füße auf die Bank, Hände am Boden|Brust Richtung Boden senken, Körper bleibt gerade|Hochdrücken', 'Hüfte hängt durch|Kopf in den Nacken legen'],
  ],
  brust_iso: [
    ['butterfly', 'Butterfly (Maschine)', 'maschine', 1, 'brust', '', 'butterfly', '', 'Griffe auf Brusthöhe, Schulterblätter an die Lehne|Arme leicht gebeugt nach vorn führen, kurz halten|Langsam öffnen, bis ein leichter Dehnreiz da ist', 'Mit Schwung arbeiten|Schultern nach vorn schieben'],
    ['kabel_fliegende', 'Fliegende am Kabelzug', 'kabel', 2, 'brust', '', 'kabelzug', '', 'Rollen etwa auf Schulterhöhe, ein Schritt nach vorn|Arme im Bogen vor der Brust zusammenführen|Kontrolliert öffnen', 'Ellenbogen beugen und drücken|Oberkörper pendelt'],
    ['kh_fliegende', 'Fliegende mit Kurzhanteln', 'kurzhantel', 2, 'brust', '', 'kurzhanteln bank', 'schulter', 'Hanteln über der Brust, Ellenbogen leicht gebeugt|Im Bogen seitlich senken|Im selben Bogen zurück', 'Zu schwer und zu tief|Arme ganz gestreckt'],
    ['kabel_fliegende_unten', 'Fliegende am Kabelzug von unten', 'kabel', 2, 'brust', 'schultern', 'kabelzug', '', 'Rollen ganz unten, ein Schritt nach vorn|Arme im Bogen bis auf Höhe der oberen Brust zusammenführen|Kontrolliert zurück', 'Aus den Armen curlen|Schultern hochziehen'],
    ['kabel_fliegende_oben', 'Cable Crossover von oben', 'kabel', 2, 'brust', '', 'kabelzug', '', 'Rollen oben, Oberkörper leicht vorgebeugt|Arme im Bogen vor der Hüfte zusammenführen|Langsam öffnen', 'Mit dem Oberkörper nachdrücken|Arme ganz strecken'],
    ['kh_schraeg_fliegende', 'Schräge Fliegende mit Kurzhanteln', 'kurzhantel', 2, 'brust', 'schultern', 'kurzhanteln bank', 'schulter', 'Lehne auf etwa 30° stellen|Arme leicht gebeugt im Bogen seitlich senken|Im selben Bogen zurück', 'Zu tief absenken|Ellenbogen stark beugen und drücken'],
    ['kabel_fliegende_liegend', 'Fliegende am Kabelzug auf der Bank', 'kabel', 2, 'brust', '', 'kabelzug bank', 'schulter', 'Bank mittig zwischen die unteren Rollen|Arme im Bogen über der Brust zusammenführen|Langsam in die Dehnung', 'Bank steht nicht mittig|Mit zu viel Gewicht drücken'],
  ],
  v_druecken: [
    ['schulterpresse', 'Schulterpresse (Maschine)', 'maschine', 1, 'schultern', 'trizeps', 'schulterpresse', 'schulter', 'Griffe starten etwa auf Schulterhöhe|Nach oben drücken, Rücken bleibt an der Lehne|Langsam absenken', 'Hohlkreuz|Schultern zu den Ohren ziehen'],
    ['kh_schulterdruecken', 'Kurzhantel-Schulterdrücken (sitzend)', 'kurzhantel', 2, 'schultern', 'trizeps', 'kurzhanteln bank', 'schulter nacken', 'Lehne fast senkrecht, Hanteln auf Schulterhöhe|Nach oben drücken|Bis etwa Ohrhöhe senken', 'Hohlkreuz|Unterarme nicht senkrecht'],
    ['lh_schulterdruecken', 'Schulterdrücken stehend (Langhantel)', 'langhantel', 3, 'schultern', 'trizeps', 'langhantel rack', 'schulter nacken unterer_ruecken handgelenk', 'Stange auf den vorderen Schultern, Gesäß und Bauch anspannen|Am Gesicht vorbei nach oben drücken|Kontrolliert ablassen', 'Ins Hohlkreuz ausweichen|Mit den Beinen Schwung holen'],
    ['multi_schulterdruecken', 'Schulterdrücken an der Multipresse', 'maschine', 1, 'schultern', 'trizeps', 'multipresse bank', 'schulter nacken', 'Lehne fast senkrecht, Stange vor dem Gesicht|Bis Kinnhöhe senken|Nach oben drücken', 'Stange hinter den Kopf führen|Hohlkreuz'],
    ['arnold_press', 'Arnold Press', 'kurzhantel', 2, 'schultern', 'trizeps', 'kurzhanteln bank', 'schulter nacken', 'Hanteln vor den Schultern, Handflächen zum Gesicht|Beim Hochdrücken die Arme nach außen drehen|Auf demselben Weg zurück', 'Zu schnell drehen|Ins Hohlkreuz ausweichen'],
    ['schulterpresse_scheiben', 'Schulterpresse mit Scheiben (Plate Loaded)', 'maschine', 1, 'schultern', 'trizeps', 'schulterpresse', 'schulter', 'Griffe starten etwa auf Schulterhöhe|Gleichmäßig nach oben drücken|Langsam absenken', 'Rücken löst sich von der Lehne|Gewicht unten ablegen'],
    ['lh_schulterdruecken_sitzend', 'Schulterdrücken sitzend (Langhantel)', 'langhantel', 2, 'schultern', 'trizeps', 'langhantel bank rack', 'schulter nacken handgelenk', 'Lehne fast senkrecht, Stange etwas breiter als die Schultern greifen|Vor dem Gesicht bis Kinnhöhe senken|Nach oben drücken', 'Stange hinter den Kopf führen|Ins Hohlkreuz ausweichen'],
    ['kh_schulterdruecken_stehend', 'Kurzhantel-Schulterdrücken stehend', 'kurzhantel', 2, 'schultern', 'trizeps bauch', 'kurzhanteln', 'schulter nacken unterer_ruecken', 'Bauch und Gesäß anspannen, Hanteln auf Schulterhöhe|Nach oben drücken|Kontrolliert senken', 'Mit den Beinen Schwung holen|Ins Hohlkreuz ausweichen'],
    ['kabel_schulterdruecken', 'Schulterdrücken am Kabelzug', 'kabel', 2, 'schultern', 'trizeps', 'kabelzug bank', 'schulter', 'Bank vor die unteren Rollen, Griffe auf Schulterhöhe|Nach oben drücken|Langsam zurück', 'Arme wandern nach vorn|Schultern hochziehen'],
  ],
  h_ziehen: [
    ['kabelrudern', 'Kabelrudern sitzend (enger Griff)', 'kabel', 1, 'ruecken', 'bizeps', 'kabelrudern', '', 'Aufrecht sitzen, Knie leicht gebeugt|Griff zum Bauch ziehen, Schulterblätter zusammen|Arme langsam strecken', 'Oberkörper schwingt vor und zurück|Schultern hochziehen'],
    ['rudermaschine', 'Rudermaschine mit Brustpolster', 'maschine', 1, 'ruecken', 'bizeps', 'rudermaschine', '', 'Brust ans Polster, Griffe greifen|Ellenbogen nach hinten ziehen|Langsam zurück in die Dehnung', 'Brust vom Polster lösen|Nur mit den Armen ziehen'],
    ['kh_rudern', 'Einarmiges Kurzhantelrudern', 'kurzhantel', 1, 'ruecken', 'bizeps', 'kurzhanteln bank', '', 'Eine Hand und ein Knie auf der Bank abstützen|Hantel zur Hüfte ziehen|Langsam absenken', 'Oberkörper verdreht sich|Hantel zur Brust statt zur Hüfte ziehen'],
    ['lh_rudern', 'Langhantelrudern vorgebeugt', 'langhantel', 3, 'ruecken', 'bizeps unterer_ruecken', 'langhantel', 'unterer_ruecken', 'Oberkörper mit geradem Rücken vorbeugen|Stange zum Bauchnabel ziehen|Kontrolliert ablassen', 'Runder Rücken|Mit Schwung aufrichten'],
    ['tbar_rudern', 'T-Bar-Rudern', 'langhantel', 2, 'ruecken', 'bizeps unterer_ruecken', 'tbar', 'unterer_ruecken', 'Rücken gerade, Knie leicht gebeugt|Griff zum Oberbauch ziehen|Langsam absenken', 'Runder Rücken|Zu aufrecht stehen'],
    ['kabelrudern_breit', 'Kabelrudern sitzend (breiter Griff)', 'kabel', 1, 'ruecken', 'bizeps', 'kabelrudern', '', 'Aufrecht sitzen, breite Stange im Obergriff|Zum Oberbauch ziehen, Ellenbogen leicht nach außen|Arme langsam strecken', 'Oberkörper schwingt|Schultern bleiben hochgezogen'],
    ['kabelrudern_einarmig', 'Einarmiges Kabelrudern', 'kabel', 1, 'ruecken', 'bizeps', 'kabelzug', '', 'Rolle etwa auf Bauchhöhe, stabil stehen oder sitzen|Ellenbogen eng am Körper nach hinten ziehen|Arm langsam in die Dehnung strecken', 'Oberkörper dreht mit|Mit dem Arm statt mit dem Rücken ziehen'],
    ['ruderzug_scheiben', 'Rudermaschine mit Scheiben (Plate Loaded)', 'maschine', 1, 'ruecken', 'bizeps', 'rudermaschine', '', 'Brust ans Polster, Sitzhöhe so, dass die Griffe auf Bauchhöhe sind|Ellenbogen nach hinten ziehen|Langsam zurück in die Dehnung', 'Brust hebt vom Polster ab|Ruckartig ziehen'],
    ['kh_rudern_bank', 'Kurzhantelrudern auf der Schrägbank', 'kurzhantel', 1, 'ruecken', 'bizeps', 'kurzhanteln bank', '', 'Bäuchlings auf die schräge Bank legen|Beide Hanteln zur Hüfte ziehen|Langsam absenken', 'Kopf in den Nacken legen|Schultern hochziehen'],
    ['pendlay_rudern', 'Pendlay-Rudern', 'langhantel', 3, 'ruecken', 'bizeps unterer_ruecken', 'langhantel', 'unterer_ruecken', 'Oberkörper fast waagerecht, Rücken gerade|Stange vom Boden zum Oberbauch ziehen|Nach jeder Wiederholung am Boden ablegen', 'Oberkörper richtet sich auf|Runder Rücken'],
    ['multi_rudern', 'Rudern an der Multipresse', 'maschine', 2, 'ruecken', 'bizeps unterer_ruecken', 'multipresse', 'unterer_ruecken', 'Oberkörper mit geradem Rücken vorbeugen|Stange zum Bauch ziehen|Kontrolliert ablassen', 'Runder Rücken|Zu aufrecht stehen'],
    ['rudern_koerper', 'Umgekehrtes Rudern (Inverted Row)', 'koerper', 1, 'ruecken', 'bizeps', 'multipresse', '', 'Unter die fest eingehängte Stange hängen, Körper gerade|Brust zur Stange ziehen|Langsam ablassen', 'Hüfte hängt durch|Schultern zu den Ohren ziehen'],
  ],
  v_ziehen: [
    ['latzug', 'Latzug zur Brust', 'kabel', 1, 'ruecken', 'bizeps', 'latzug', '', 'Oberschenkel fixieren, Griff etwas breiter als die Schultern|Stange zur oberen Brust ziehen, Ellenbogen nach unten|Arme langsam strecken', 'Weit nach hinten lehnen|Stange in den Nacken ziehen'],
    ['klimmzug', 'Klimmzüge', 'koerper', 3, 'ruecken', 'bizeps', 'klimmzugstange', 'schulter ellenbogen', 'Schulterblätter nach unten ziehen|Brust Richtung Stange ziehen|Kontrolliert bis fast gestreckt ablassen', 'Schwung holen|Halbe Wiederholungen'],
    ['latzug_eng', 'Latzug mit engem Griff', 'kabel', 1, 'ruecken', 'bizeps', 'latzug', '', 'Enger neutraler Griff, aufrecht sitzen|Griff zur oberen Brust ziehen|Oben die Dehnung zulassen', 'Oberkörper schwingt|Schultern bleiben hochgezogen'],
    ['klimmzug_untergriff', 'Klimmzüge im Untergriff', 'koerper', 3, 'ruecken bizeps', '', 'klimmzugstange', 'ellenbogen handgelenk schulter', 'Handflächen zeigen zu dir, schulterbreit|Hochziehen, bis das Kinn über der Stange ist|Langsam ablassen', 'Schwung holen|Nur oben arbeiten'],
    ['ueberzug_kabel', 'Überzüge am Kabel', 'kabel', 2, 'ruecken', '', 'kabelzug', '', 'Leicht vorgebeugt, Arme fast gestreckt|Stange im Bogen zu den Oberschenkeln ziehen|Langsam zurück', 'Ellenbogen stark beugen|Mit dem Oberkörper drücken'],
    ['latzug_neutral', 'Latzug mit breitem Neutralgriff', 'kabel', 1, 'ruecken', 'bizeps', 'latzug', '', 'Handflächen zeigen zueinander, etwa schulterbreit|Griff zur oberen Brust ziehen|Arme langsam strecken', 'Weit nach hinten lehnen|Schultern bleiben oben'],
    ['latzug_untergriff', 'Latzug im Untergriff', 'kabel', 1, 'ruecken', 'bizeps', 'latzug', 'ellenbogen handgelenk', 'Handflächen zu dir, schulterbreit|Stange zur oberen Brust ziehen|Langsam in die Dehnung', 'Handgelenke einknicken|Mit Schwung ziehen'],
    ['latzug_einarmig', 'Einarmiger Latzug', 'kabel', 2, 'ruecken', 'bizeps', 'kabelzug', '', 'Rolle oben, aufrecht sitzen oder knien|Ellenbogen zur Hüfte ziehen|Arm langsam strecken', 'Oberkörper kippt zur Seite|Schulter bleibt hochgezogen'],
    ['latzug_scheiben', 'Latzugmaschine mit Scheiben (Plate Loaded)', 'maschine', 1, 'ruecken', 'bizeps', 'latmaschine_scheiben', '', 'Oberschenkel fixieren, Griffe greifen|Ellenbogen nach unten ziehen|Langsam nach oben zurück', 'Schultern ziehen hoch|Mit dem Oberkörper schwingen'],
    ['klimmzug_unterstuetzt', 'Klimmzüge mit Unterstützung (Maschine)', 'koerper', 1, 'ruecken', 'bizeps', 'klimmzug_assist', 'schulter', 'Auf das Polster knien, Griff etwas breiter als die Schultern|Brust Richtung Stange ziehen|Kontrolliert ablassen. Trag als Gewicht 0 ein und schreib die Unterstützung in die Notiz', 'Nicht ganz ablassen|Ins Hohlkreuz fallen'],
    ['klimmzug_neutral', 'Klimmzüge im Neutralgriff', 'koerper', 3, 'ruecken', 'bizeps', 'klimmzugstange', 'ellenbogen schulter', 'Handflächen zeigen zueinander|Schulterblätter nach unten, dann hochziehen|Kontrolliert ablassen', 'Schwung holen|Nur halbe Wege'],
    ['ueberzug_maschine', 'Überzugmaschine (Pullover)', 'maschine', 1, 'ruecken', '', 'ueberzugmaschine', 'schulter', 'Drehpunkt auf Schulterhöhe einstellen|Mit den Ellenbogen nach unten drücken|Langsam zurück in die Dehnung', 'Mit den Händen statt den Ellenbogen drücken|Rücken löst sich von der Lehne'],
    ['kh_ueberzug', 'Überzüge mit der Kurzhantel', 'kurzhantel', 2, 'ruecken', 'brust trizeps', 'kurzhanteln bank', 'schulter', 'Auf der Bank liegen, Hantel mit beiden Händen über der Brust|Mit leicht gebeugten Armen hinter den Kopf senken|Im Bogen zurück', 'Ellenbogen stark beugen|Rücken hebt weit ab'],
  ],
  seitheben: [
    ['kh_seitheben', 'Seitheben mit Kurzhanteln', 'kurzhantel', 1, 'schultern', '', 'kurzhanteln', '', 'Arme leicht gebeugt neben dem Körper|Seitlich bis etwa Schulterhöhe heben|Langsam senken', 'Schwung aus der Hüfte|Schultern zu den Ohren ziehen'],
    ['kabel_seitheben', 'Seitheben am Kabelzug', 'kabel', 1, 'schultern', '', 'kabelzug', '', 'Rolle unten, Griff in der äußeren Hand|Arm seitlich bis Schulterhöhe heben|Kontrolliert zurück', 'Oberkörper lehnt mit|Zu schweres Gewicht'],
    ['maschine_seitheben', 'Seitheben an der Maschine', 'maschine', 1, 'schultern', '', 'seithebemaschine', '', 'Drehpunkt der Maschine auf Schulterhöhe|Mit den Ellenbogen nach außen drücken|Langsam zurück', 'Schultern hochziehen|Ruckartig starten'],
    ['kh_seitheben_sitzend', 'Seitheben sitzend', 'kurzhantel', 1, 'schultern', '', 'kurzhanteln bank', '', 'Aufrecht auf der Bank sitzen|Arme seitlich bis Schulterhöhe heben|Langsam senken', 'Oberkörper wippt|Schultern hochziehen'],
    ['kh_seitheben_schraeg', 'Seitheben auf der Schrägbank', 'kurzhantel', 2, 'schultern', '', 'kurzhanteln bank', '', 'Seitlich an die schräge Bank lehnen|Oberen Arm bis etwa Schulterhöhe heben|Langsam senken', 'Zu schweres Gewicht|Arm wandert nach vorn'],
    ['kabel_seitheben_beidarmig', 'Seitheben am Kabelzug beidarmig', 'kabel', 2, 'schultern', '', 'kabelzug', '', 'Rollen etwa auf Hüfthöhe, Kabel überkreuz greifen|Beide Arme seitlich heben|Kontrolliert zurück', 'Schultern hochziehen|Arme stark beugen'],
    ['aufrechtes_rudern', 'Aufrechtes Rudern am Kabelzug', 'kabel', 2, 'schultern', 'trapez bizeps', 'kabelzug', 'schulter handgelenk', 'Stange breiter als schulterbreit greifen|Ellenbogen bis höchstens Schulterhöhe ziehen|Langsam senken', 'Zu enger Griff|Ellenbogen weit über die Schultern ziehen'],
  ],
  hintere_schulter: [
    ['reverse_butterfly', 'Reverse Butterfly (Maschine)', 'maschine', 1, 'schultern', 'ruecken', 'reverse_butterfly', '', 'Brust ans Polster, Griffe auf Schulterhöhe|Arme nach hinten außen führen|Langsam zurück', 'Schulterblätter übertrieben zusammenziehen|Schwung holen'],
    ['face_pull', 'Face Pulls am Kabelzug', 'kabel', 2, 'schultern', 'ruecken', 'kabelzug', '', 'Seil etwa auf Gesichtshöhe|Zum Gesicht ziehen, Ellenbogen hoch und außen|Langsam zurück', 'Zu schwer und mit Rücklage|Ellenbogen fallen ab'],
    ['kh_reverse', 'Vorgebeugtes Seitheben', 'kurzhantel', 2, 'schultern', 'ruecken', 'kurzhanteln', 'unterer_ruecken', 'Oberkörper vorbeugen, Rücken gerade|Arme seitlich nach oben führen|Langsam senken', 'Runder Rücken|Schwung holen'],
    ['kabel_reverse', 'Reverse Flys am Kabelzug', 'kabel', 2, 'schultern', 'ruecken', 'kabelzug', '', 'Rollen auf Schulterhöhe, Kabel überkreuz greifen|Arme nach hinten außen öffnen|Langsam zurück', 'Schulterblätter zuerst zusammenziehen|Ellenbogen stark beugen'],
    ['kh_reverse_bank', 'Reverse Flys auf der Schrägbank', 'kurzhantel', 1, 'schultern', 'ruecken', 'kurzhanteln bank', '', 'Bäuchlings auf die schräge Bank legen|Arme seitlich nach oben führen|Langsam senken', 'Schwung holen|Kopf in den Nacken legen'],
    ['rudern_hintere_schulter', 'Rudern mit weiten Ellenbogen (hintere Schulter)', 'kabel', 2, 'schultern', 'ruecken bizeps', 'kabelrudern', '', 'Breite Stange im Obergriff|Zur oberen Brust ziehen, Ellenbogen weit außen|Langsam zurück', 'Ellenbogen eng am Körper|Oberkörper schwingt'],
  ],
  bizeps_iso: [
    ['sz_curl', 'Bizepscurls mit SZ-Stange', 'langhantel', 1, 'bizeps', 'unterarme', 'sz_stange', 'ellenbogen', 'Ellenbogen seitlich am Körper|Stange hochcurlen|Langsam fast ganz strecken', 'Schwung aus dem Rücken|Ellenbogen wandern nach vorn'],
    ['kh_curl', 'Bizepscurls mit Kurzhanteln', 'kurzhantel', 1, 'bizeps', 'unterarme', 'kurzhanteln', '', 'Handflächen beim Heben nach oben drehen|Hochcurlen ohne Schwung|Langsam senken', 'Oberkörper pendelt|Zu schnell absenken'],
    ['kabel_curl', 'Bizepscurls am Kabelzug', 'kabel', 1, 'bizeps', 'unterarme', 'kabelzug', '', 'Rolle unten, Ellenbogen am Körper|Griff zur Schulter curlen|Langsam strecken', 'Ellenbogen bewegen sich|Nach hinten lehnen'],
    ['hammercurl', 'Hammercurls', 'kurzhantel', 1, 'bizeps', 'unterarme', 'kurzhanteln', '', 'Handflächen zeigen zueinander|Hanteln hochcurlen|Kontrolliert senken', 'Schwung holen|Schultern hochziehen'],
    ['schraegbank_curl', 'Schrägbank-Curls', 'kurzhantel', 2, 'bizeps', '', 'kurzhanteln bank', 'schulter', 'Lehne auf etwa 60°, Arme hängen nach unten|Hochcurlen, Oberarme bleiben hinten|Langsam in die Dehnung', 'Ellenbogen nach vorn ziehen|Zu schwer'],
    ['scott_curl', 'Scott-Curls / Preacher Curls (SZ-Stange)', 'langhantel', 1, 'bizeps', '', 'scottbank sz_stange', 'ellenbogen', 'Oberarme ganz auf das Polster legen|Hochcurlen|Langsam bis fast gestreckt senken', 'Unten fallen lassen|Schultern abheben'],
    ['bizepsmaschine', 'Bizepsmaschine', 'maschine', 1, 'bizeps', '', 'bizepsmaschine', '', 'Ellenbogen auf Höhe des Drehpunkts|Griffe hochziehen|Langsam zurück', 'Schultern abheben|Gewicht ablegen'],
    ['preacher_maschine', 'Preacher Curls an der Maschine', 'maschine', 1, 'bizeps', 'unterarme', 'preacher_maschine', 'ellenbogen', 'Sitz so einstellen, dass die Oberarme flach auf dem Polster liegen|Griffe hochcurlen|Langsam fast ganz strecken', 'Gesäß hebt vom Sitz ab|Unten in die Streckung fallen lassen'],
    ['preacher_kh', 'Preacher Curls mit Kurzhantel (einarmig)', 'kurzhantel', 1, 'bizeps', 'unterarme', 'scottbank kurzhanteln', 'ellenbogen', 'Oberarm ganz auf das Polster legen|Hantel hochcurlen|Langsam fast ganz strecken', 'Schulter zieht nach vorn|Handgelenk knickt ab'],
    ['preacher_kabel', 'Preacher Curls am Kabelzug', 'kabel', 1, 'bizeps', 'unterarme', 'scottbank kabelzug', 'ellenbogen', 'Scottbank vor die untere Rolle stellen|Stange zur Schulter curlen|Langsam zurück', 'Oberarme heben ab|Mit dem Oberkörper ziehen'],
    ['lh_curl', 'Bizepscurls mit Langhantel', 'langhantel', 1, 'bizeps', 'unterarme', 'langhantel', 'ellenbogen handgelenk', 'Griff schulterbreit, Ellenbogen am Körper|Stange hochcurlen|Langsam senken', 'Schwung aus der Hüfte|Ellenbogen wandern nach vorn'],
    ['konzentrationscurl', 'Konzentrationscurls', 'kurzhantel', 1, 'bizeps', 'unterarme', 'kurzhanteln bank', '', 'Im Sitzen den Oberarm innen am Oberschenkel abstützen|Hantel hochcurlen, kurz halten|Langsam strecken', 'Oberkörper hilft mit|Nur halbe Wege'],
    ['bayesian_curl', 'Curls am Kabelzug mit Arm hinter dem Körper (Bayesian)', 'kabel', 2, 'bizeps', '', 'kabelzug', 'schulter', 'Mit dem Rücken zur unteren Rolle, Arm leicht hinter dem Körper|Griff hochcurlen|Langsam in die Dehnung zurück', 'Ellenbogen wandert nach vorn|Oberkörper lehnt stark vor'],
    ['spider_curl', 'Spider Curls auf der Schrägbank', 'kurzhantel', 2, 'bizeps', '', 'kurzhanteln bank', '', 'Bäuchlings auf die schräge Bank, Arme hängen senkrecht|Hanteln hochcurlen|Langsam senken', 'Oberarme schwingen|Schultern hochziehen'],
    ['hammercurl_kabel', 'Hammercurls am Kabelzug (Seil)', 'kabel', 1, 'bizeps', 'unterarme', 'kabelzug', '', 'Seil an der unteren Rolle, Handflächen zueinander|Hochcurlen, Ellenbogen am Körper|Langsam senken', 'Ellenbogen wandern nach vorn|Oberkörper schwingt'],
    ['reverse_curl', 'Reverse Curls (SZ-Stange)', 'langhantel', 1, 'bizeps unterarme', '', 'sz_stange', 'handgelenk ellenbogen', 'Stange im Obergriff, Ellenbogen am Körper|Hochcurlen, Handgelenke bleiben gerade|Langsam senken', 'Handgelenke knicken ab|Zu schweres Gewicht'],
    ['curl_21_kabel_hoch', 'Bizepscurls am hohen Kabelzug (Doppelbizeps)', 'kabel', 2, 'bizeps', '', 'kabelzug', '', 'Rollen auf Schulterhöhe, Arme seitlich gestreckt|Griffe zum Kopf curlen|Langsam strecken', 'Ellenbogen sinken ab|Mit dem Körper schwingen'],
  ],
  trizeps_iso: [
    ['trizeps_seil', 'Trizepsdrücken am Kabel (Seil)', 'kabel', 1, 'trizeps', '', 'kabelzug', '', 'Ellenbogen am Körper, leicht vorgebeugt|Nach unten strecken, Seil leicht auseinander|Langsam zurück', 'Ellenbogen wandern nach vorn|Mit dem Oberkörper drücken'],
    ['trizeps_ueberkopf', 'Trizepsstrecken über Kopf am Kabel', 'kabel', 2, 'trizeps', '', 'kabelzug', 'schulter ellenbogen', 'Mit dem Rücken zum Kabel, Seil hinter dem Kopf|Arme nach vorn oben strecken|Langsam in die Dehnung', 'Hohlkreuz|Ellenbogen gehen weit auf'],
    ['trizeps_stange', 'Trizepsdrücken am Kabel (Stange)', 'kabel', 1, 'trizeps', '', 'kabelzug', '', 'Stange im Obergriff, Ellenbogen am Körper|Bis zur Streckung nach unten drücken|Langsam zurück', 'Schultern nach vorn rollen|Ellenbogen bewegen sich'],
    ['french_press', 'French Press (SZ-Stange)', 'langhantel', 2, 'trizeps', '', 'sz_stange bank', 'ellenbogen', 'Auf der Bank, Stange über der Stirn|Nur im Ellenbogen beugen, hinter den Kopf senken|Strecken', 'Ellenbogen gehen nach außen|Zu schnell absenken'],
    ['trizepsmaschine', 'Trizepsmaschine', 'maschine', 1, 'trizeps', '', 'trizepsmaschine', '', 'Ellenbogen auf Höhe des Drehpunkts|Arme strecken|Langsam zurück', 'Schultern hochziehen|Halbe Bewegung'],
    ['enges_bankdruecken', 'Enges Bankdrücken', 'langhantel', 2, 'trizeps', 'brust schultern', 'langhantel bank rack', 'schulter ellenbogen handgelenk', 'Etwa schulterbreit greifen|Stange zur unteren Brust senken, Ellenbogen nah am Körper|Nach oben drücken', 'Griff viel zu eng|Ellenbogen nach außen'],
    ['trizeps_einarmig', 'Einarmiges Trizepsdrücken am Kabel', 'kabel', 1, 'trizeps', '', 'kabelzug', '', 'Ellenbogen fest am Körper|Griff nach unten drücken, bis der Arm gestreckt ist|Langsam zurück', 'Schulter dreht nach vorn|Ellenbogen wandert mit'],
    ['trizeps_kickback', 'Trizeps-Kickbacks am Kabelzug', 'kabel', 2, 'trizeps', '', 'kabelzug', '', 'Oberkörper vorbeugen, Oberarm parallel zum Boden|Arm nach hinten strecken|Langsam beugen', 'Oberarm sinkt ab|Schwung holen'],
    ['kh_trizeps_ueberkopf', 'Trizepsstrecken über Kopf mit Kurzhantel', 'kurzhantel', 1, 'trizeps', '', 'kurzhanteln bank', 'schulter ellenbogen', 'Hantel mit beiden Händen über dem Kopf halten|Hinter den Kopf senken, Ellenbogen zeigen nach vorn|Arme strecken', 'Ellenbogen fallen nach außen|Ins Hohlkreuz ausweichen'],
    ['kh_french_press', 'French Press mit Kurzhanteln', 'kurzhantel', 2, 'trizeps', '', 'kurzhanteln bank', 'ellenbogen', 'Rückenlage, Arme gestreckt, Handflächen zueinander|Hanteln neben den Kopf senken|Arme strecken', 'Oberarme wandern mit|Ellenbogen fallen nach außen'],
    ['sz_trizeps_ueberkopf', 'Trizepsstrecken über Kopf (SZ-Stange)', 'langhantel', 2, 'trizeps', '', 'sz_stange bank', 'schulter ellenbogen', 'Im Sitzen die Stange über den Kopf strecken|Hinter den Kopf senken|Arme strecken', 'Ellenbogen weit außen|Zu schwer und mit Schwung'],
    ['jm_press', 'JM Press', 'langhantel', 3, 'trizeps', 'brust', 'langhantel bank rack', 'ellenbogen handgelenk schulter', 'Griff etwa schulterbreit, Stange über der oberen Brust|Ellenbogen beugen, Stange Richtung Hals senken|Arme strecken', 'Mit zu viel Gewicht beginnen|Ellenbogen fallen nach außen'],
    ['multi_enges_bankdruecken', 'Enges Bankdrücken an der Multipresse', 'maschine', 1, 'trizeps', 'brust schultern', 'multipresse bank', 'ellenbogen handgelenk', 'Griff etwa schulterbreit|Stange zur unteren Brust senken, Ellenbogen eng|Hochdrücken', 'Griff zu eng|Ellenbogen weit außen'],
    ['trizeps_dips', 'Dips (Trizeps, aufrecht)', 'koerper', 3, 'trizeps brust', 'schultern', 'dipstation', 'schulter ellenbogen', 'Im Stütz den Oberkörper aufrecht halten|Absenken, Ellenbogen bleiben eng|Hochdrücken', 'Schultern rollen nach vorn|Zu tief absenken'],
    ['liegestuetz_eng', 'Enge Liegestütze', 'koerper', 2, 'trizeps brust', 'schultern bauch', '', 'handgelenk ellenbogen', 'Hände etwa unter den Schultern|Absenken, Ellenbogen eng am Körper|Hochdrücken', 'Hüfte hängt durch|Ellenbogen weit außen'],
  ],
  kniebeuge: [
    ['kniebeuge', 'Kniebeuge (Langhantel)', 'langhantel', 3, 'quadrizeps gesaess', 'unterer_ruecken adduktoren', 'langhantel rack', 'knie unterer_ruecken huefte sprunggelenk schulter', 'Stange auf dem oberen Rücken, Füße etwa schulterbreit|Hüfte und Knie gemeinsam beugen, Knie über den Zehen|So tief wie mit geradem Rücken möglich, dann hochdrücken', 'Knie fallen nach innen|Fersen heben ab'],
    ['beinpresse', 'Beinpresse', 'maschine', 1, 'quadrizeps gesaess', 'adduktoren', 'beinpresse', 'knie', 'Füße schulterbreit mittig auf die Platte|Absenken, solange das Becken am Polster bleibt|Drücken, Knie nicht hart durchstrecken', 'Becken rollt ein|Knie fallen nach innen'],
    ['hackenschmidt', 'Hackenschmidt-Kniebeuge', 'maschine', 2, 'quadrizeps gesaess', '', 'hackenschmidt', 'knie', 'Rücken flach ans Polster, Füße schulterbreit|Kontrolliert tief beugen|Hochdrücken', 'Fersen heben ab|Zu kurze Bewegung'],
    ['multi_kniebeuge', 'Kniebeuge an der Multipresse', 'maschine', 1, 'quadrizeps gesaess', '', 'multipresse', 'knie unterer_ruecken huefte', 'Füße leicht vor der Stange|Gerade nach unten beugen|Über den ganzen Fuß hochdrücken', 'Füße zu weit vorn|Rücken rundet sich'],
    ['goblet_squat', 'Goblet Squat', 'kurzhantel', 1, 'quadrizeps gesaess', 'bauch', 'kurzhanteln', 'knie', 'Hantel senkrecht vor der Brust halten|Zwischen die Beine nach unten setzen|Hochdrücken, Brust bleibt aufrecht', 'Oberkörper kippt nach vorn|Knie fallen nach innen'],
    ['frontkniebeuge', 'Frontkniebeuge', 'langhantel', 3, 'quadrizeps gesaess', 'unterer_ruecken bauch', 'langhantel rack', 'knie handgelenk huefte', 'Stange auf den vorderen Schultern, Ellenbogen hoch|Aufrecht tief beugen|Über den ganzen Fuß aufstehen', 'Ellenbogen sinken ab|Fersen heben ab'],
    ['pendulum_squat', 'Pendulum Squat', 'maschine', 2, 'quadrizeps gesaess', '', 'pendulum', 'knie', 'Schultern unter die Polster, Füße mittig|Kontrolliert tief gehen|Über den ganzen Fuß hochdrücken', 'Fersen heben ab|Knie fallen nach innen'],
    ['belt_squat', 'Belt Squat', 'maschine', 1, 'quadrizeps gesaess', 'adduktoren', 'beltsquat', 'knie huefte', 'Gurt um die Hüfte legen, Füße schulterbreit|Aufrecht beugen|Hochdrücken', 'Oberkörper kippt nach vorn|Knie fallen nach innen'],
    ['v_squat', 'V-Squat-Maschine', 'maschine', 1, 'quadrizeps gesaess', '', 'vsquat', 'knie huefte', 'Schultern unter die Polster, Rücken an die Lehne|Kontrolliert beugen|Hochdrücken', 'Gesäß rollt ein|Nur halbe Wege'],
    ['beinpresse_einbeinig', 'Einbeinige Beinpresse', 'maschine', 2, 'quadrizeps gesaess', 'adduktoren', 'beinpresse', 'knie', 'Einen Fuß mittig auf die Platte stellen|Kontrolliert beugen|Drücken, Knie nicht überstrecken', 'Becken kippt zur Seite|Knie fällt nach innen'],
    ['beinpresse_horizontal', 'Beinpresse horizontal (sitzend)', 'maschine', 1, 'quadrizeps gesaess', 'adduktoren', 'beinpresse_horizontal', 'knie', 'Sitz so einstellen, dass die Knie stark gebeugt starten|Platte wegdrücken|Langsam zurück', 'Knie ganz durchstrecken|Gesäß löst sich vom Sitz'],
    ['box_kniebeuge', 'Box-Kniebeuge (Langhantel)', 'langhantel', 2, 'quadrizeps gesaess', 'beinbeuger unterer_ruecken', 'langhantel rack bank', 'knie unterer_ruecken huefte', 'Box oder Bank hinter dich stellen|Hüfte nach hinten, bis du kurz sitzt|Mit Spannung aufstehen', 'Auf die Box fallen lassen|Spannung im Sitzen verlieren'],
    ['sissy_squat', 'Sissy Squat', 'koerper', 3, 'quadrizeps', '', '', 'knie', 'Festhalten, auf die Fußballen gehen|Knie nach vorn schieben, Oberkörper und Oberschenkel bilden eine Linie|Wieder aufrichten', 'Hüfte knickt ein|Zu schnell tief gehen'],
  ],
  ausfallschritt: [
    ['bulgarian_split_squat', 'Bulgarian Split Squat', 'kurzhantel', 2, 'quadrizeps gesaess', 'adduktoren', 'kurzhanteln bank', 'knie huefte', 'Hinterer Fuß auf der Bank, vorderer weit genug vorn|Gerade nach unten beugen|Über den vorderen Fuß hochdrücken', 'Schritt zu kurz|Oberkörper kippt seitlich'],
    ['ausfallschritte', 'Ausfallschritte mit Kurzhanteln', 'kurzhantel', 2, 'quadrizeps gesaess', 'adduktoren', 'kurzhanteln', 'knie huefte', 'Großer Schritt nach vorn oder hinten|Hinteres Knie Richtung Boden|Über den vorderen Fuß zurückdrücken', 'Vorderes Knie knickt ein|Zu kurze Schritte'],
    ['step_up', 'Step-ups auf die Bank', 'kurzhantel', 1, 'quadrizeps gesaess', '', 'kurzhanteln bank', 'knie', 'Ganzen Fuß auf die Bank stellen|Mit dem oberen Bein hochdrücken|Langsam absteigen', 'Mit dem unteren Bein abstoßen|Bank zu hoch'],
    ['multi_split_squat', 'Split Squat an der Multipresse', 'maschine', 1, 'quadrizeps gesaess', 'adduktoren', 'multipresse', 'knie huefte', 'Schrittstellung unter der Stange|Hinteres Knie Richtung Boden senken|Über das vordere Bein hochdrücken', 'Schritt zu kurz|Vorderes Knie fällt nach innen'],
    ['rueckwaerts_ausfallschritt', 'Rückwärts-Ausfallschritte', 'kurzhantel', 1, 'quadrizeps gesaess', 'adduktoren', 'kurzhanteln', 'knie huefte', 'Einen großen Schritt nach hinten machen|Hinteres Knie kurz über den Boden senken|Über das vordere Bein zurück', 'Oberkörper kippt stark vor|Abdrücken mit dem hinteren Bein'],
    ['lh_ausfallschritt', 'Ausfallschritte mit Langhantel', 'langhantel', 3, 'quadrizeps gesaess', 'adduktoren unterer_ruecken', 'langhantel rack', 'knie huefte unterer_ruecken', 'Stange auf dem oberen Rücken|Schritt nach vorn, hinteres Knie senken|Zurückdrücken', 'Zu kurzer Schritt|Oberkörper schwankt'],
    ['gehende_ausfallschritte', 'Gehende Ausfallschritte', 'kurzhantel', 2, 'quadrizeps gesaess', 'adduktoren', 'kurzhanteln', 'knie huefte', 'Großen Schritt nach vorn, hinteres Knie senken|Über das vordere Bein aufstehen|Direkt mit dem anderen Bein weiter', 'Schritte zu kurz|Knie fällt nach innen'],
  ],
  knie_strecken: [
    ['beinstrecker', 'Beinstrecker', 'maschine', 1, 'quadrizeps', '', 'beinstrecker', 'knie', 'Knie auf Höhe des Drehpunkts|Beine strecken, kurz halten|Langsam absenken', 'Gesäß hebt ab|Gewicht fallen lassen'],
    ['beinstrecker_einbeinig', 'Beinstrecker einbeinig', 'maschine', 1, 'quadrizeps', '', 'beinstrecker', 'knie', 'Knie auf Höhe des Drehpunkts|Ein Bein strecken, kurz halten|Langsam senken', 'Gesäß hebt ab|Schwung holen'],
  ],
  hueftstreckung: [
    ['rdl', 'Rumänisches Kreuzheben', 'langhantel', 2, 'beinbeuger gesaess', 'unterer_ruecken unterarme', 'langhantel', 'unterer_ruecken huefte', 'Knie leicht gebeugt, Rücken gerade|Hüfte nach hinten schieben, Stange nah am Bein|Bei deutlicher Dehnung Hüfte nach vorn bringen', 'Runder Rücken|Stange entfernt sich vom Körper'],
    ['kh_rdl', 'Rumänisches Kreuzheben (Kurzhanteln)', 'kurzhantel', 2, 'beinbeuger gesaess', 'unterer_ruecken unterarme', 'kurzhanteln', 'unterer_ruecken huefte', 'Hanteln vor den Oberschenkeln|Hüfte nach hinten schieben, Rücken gerade|Hüfte strecken', 'In die Knie gehen statt Hüfte beugen|Runder Rücken'],
    ['hyperextension', 'Hyperextensions (Hüftstreckung)', 'koerper', 1, 'beinbeuger gesaess', 'unterer_ruecken', 'rueckenstrecker', 'unterer_ruecken', 'Polster unterhalb der Hüfte einstellen|Mit geradem Rücken aus der Hüfte absenken|Hüfte strecken, bis der Körper gerade ist', 'Oben überstrecken|Polster zu hoch'],
    ['kreuzheben', 'Kreuzheben', 'langhantel', 3, 'beinbeuger gesaess', 'ruecken quadrizeps unterer_ruecken unterarme', 'langhantel', 'unterer_ruecken huefte knie', 'Stange über dem Mittelfuß, Rücken gerade|Boden wegdrücken, Stange nah am Bein|Aufrecht stehen, kontrolliert ablegen', 'Runder Rücken|Hüfte schießt zuerst hoch'],
    ['trapbar_kreuzheben', 'Kreuzheben mit Trap-Bar', 'langhantel', 2, 'beinbeuger gesaess quadrizeps', 'unterer_ruecken unterarme', 'trapbar', 'unterer_ruecken huefte knie', 'Mittig in die Stange stellen, Rücken gerade|Boden wegdrücken|Kontrolliert ablegen', 'Runder Rücken|Ruckartig anheben'],
    ['sumo_kreuzheben', 'Sumo-Kreuzheben', 'langhantel', 3, 'gesaess beinbeuger quadrizeps', 'adduktoren unterer_ruecken unterarme', 'langhantel', 'unterer_ruecken huefte', 'Breiter Stand, Hände zwischen den Beinen|Rücken gerade, Knie nach außen|Stange nah am Körper hochziehen', 'Runder Rücken|Hüfte schießt zuerst hoch'],
    ['good_morning', 'Good Mornings', 'langhantel', 3, 'beinbeuger gesaess', 'unterer_ruecken', 'langhantel rack', 'unterer_ruecken huefte', 'Stange auf dem oberen Rücken, Knie leicht gebeugt|Hüfte nach hinten schieben, Rücken gerade|Hüfte strecken', 'Runder Rücken|Zu schweres Gewicht'],
    ['einbeiniges_rdl', 'Einbeiniges rumänisches Kreuzheben', 'kurzhantel', 3, 'beinbeuger gesaess', 'unterer_ruecken', 'kurzhanteln', 'unterer_ruecken huefte', 'Auf einem Bein stehen, Knie leicht gebeugt|Hüfte nach hinten, freies Bein geht nach hinten|Hüfte strecken', 'Becken dreht auf|Runder Rücken'],
    ['multi_rdl', 'Rumänisches Kreuzheben an der Multipresse', 'maschine', 1, 'beinbeuger gesaess', 'unterer_ruecken unterarme', 'multipresse', 'unterer_ruecken huefte', 'Stange nah an den Oberschenkeln|Hüfte nach hinten schieben, Rücken gerade|Hüfte strecken', 'Knie stark beugen|Runder Rücken'],
    ['pull_through', 'Cable Pull-through', 'kabel', 1, 'gesaess beinbeuger', '', 'kabelzug', 'huefte', 'Rücken zur unteren Rolle, Seil zwischen den Beinen|Hüfte nach hinten schieben|Hüfte nach vorn strecken', 'Mit den Armen ziehen|In die Kniebeuge gehen'],
    ['kettlebell_swing', 'Kettlebell Swings', 'kurzhantel', 2, 'gesaess beinbeuger', 'unterer_ruecken', 'kettlebell', 'unterer_ruecken huefte', 'Kettlebell zwischen den Beinen nach hinten schwingen|Hüfte kräftig strecken|Arme bleiben locker, Gewicht schwingen lassen', 'Mit den Armen heben|Runder Rücken'],
  ],
  hueft_iso: [
    ['hip_thrust', 'Hip Thrust (Langhantel)', 'langhantel', 2, 'gesaess', 'beinbeuger', 'langhantel bank', 'huefte', 'Schulterblätter auf der Bank, Stange mit Polster auf der Hüfte|Hüfte strecken, bis der Oberkörper waagerecht ist|Langsam senken', 'Ins Hohlkreuz drücken|Füße zu weit weg'],
    ['hipthrust_maschine', 'Hip-Thrust-Maschine', 'maschine', 1, 'gesaess', 'beinbeuger', 'hipthrust', 'huefte', 'Gurt oder Polster auf der Hüfte fixieren|Hüfte strecken, oben kurz halten|Langsam senken', 'Hohlkreuz|Zu kurze Bewegung'],
    ['kickback_kabel', 'Kickbacks am Kabelzug', 'kabel', 1, 'gesaess', '', 'kabelzug', '', 'Fußschlaufe an der unteren Rolle|Bein aus der Hüfte nach hinten strecken|Langsam zurück', 'Hohlkreuz|Mit Schwung arbeiten'],
    ['abduktoren', 'Abduktorenmaschine', 'maschine', 1, 'gesaess', '', 'abduktoren', 'huefte', 'Aufrecht oder leicht vorgebeugt sitzen|Knie nach außen drücken|Langsam zurück', 'Gewicht zurückschnellen lassen|Halbe Bewegung'],
    ['glute_bridge', 'Glute Bridge (Boden)', 'koerper', 1, 'gesaess', 'beinbeuger', '', '', 'Rückenlage, Füße nah am Gesäß|Hüfte anheben, oben kurz anspannen|Langsam senken', 'Hohlkreuz|Aus dem Rücken drücken'],
    ['multi_hipthrust', 'Hip Thrust an der Multipresse', 'maschine', 1, 'gesaess', 'beinbeuger', 'multipresse bank', 'huefte', 'Schulterblätter auf die Bank, Polster auf die Hüfte|Hüfte strecken, oben kurz halten|Langsam senken', 'Ins Hohlkreuz drücken|Füße zu weit weg'],
    ['glute_maschine', 'Glute-Kickback-Maschine', 'maschine', 1, 'gesaess', 'beinbeuger', 'glutemaschine', '', 'Fuß an die Platte, Oberkörper abstützen|Bein nach hinten drücken|Langsam zurück', 'Ins Hohlkreuz ausweichen|Mit Schwung drücken'],
    ['kabel_abduktion', 'Hüftabduktion am Kabelzug', 'kabel', 1, 'gesaess', '', 'kabelzug', 'huefte', 'Fußschlaufe an der unteren Rolle, seitlich stehen|Bein zur Seite führen|Langsam zurück', 'Oberkörper lehnt mit|Fuß dreht nach außen'],
    ['kh_glute_bridge', 'Glute Bridge mit Kurzhantel', 'kurzhantel', 1, 'gesaess', 'beinbeuger', 'kurzhanteln', '', 'Rückenlage, Hantel auf der Hüfte halten|Hüfte anheben, oben kurz halten|Langsam senken', 'Ins Hohlkreuz drücken|Füße zu weit weg'],
  ],
  knie_beugen: [
    ['beinbeuger_sitzend', 'Beinbeuger sitzend', 'maschine', 1, 'beinbeuger', '', 'beinbeuger_sitzend', '', 'Knie auf Höhe des Drehpunkts, Oberschenkel fixieren|Fersen nach unten hinten ziehen|Langsam strecken', 'Gesäß rutscht nach vorn|Zu schnell zurück'],
    ['beinbeuger_liegend', 'Beinbeuger liegend', 'maschine', 1, 'beinbeuger', '', 'beinbeuger_liegend', '', 'Bauchlage, Polster über der Ferse|Fersen Richtung Gesäß ziehen|Langsam senken', 'Hüfte hebt ab|Schwung holen'],
    ['beinbeuger_stehend', 'Beinbeuger stehend (einbeinig)', 'maschine', 1, 'beinbeuger', '', 'beinbeuger_stehend', '', 'Knie am Polster, Rolle über der Ferse|Ferse zum Gesäß ziehen|Langsam zurück', 'Hüfte beugt mit|Schwung holen'],
    ['kabel_beinbeuger', 'Beinbeuger am Kabelzug (stehend)', 'kabel', 2, 'beinbeuger', '', 'kabelzug', '', 'Fußschlaufe an der unteren Rolle|Ferse zum Gesäß ziehen|Langsam strecken', 'Oberschenkel wandert nach vorn|Hüfte dreht mit'],
    ['nordic_curl', 'Nordic Curls', 'koerper', 3, 'beinbeuger', '', '', 'knie', 'Kniend, Füße fest fixiert|Körper gerade langsam nach vorn sinken lassen|Mit den Händen abfangen und zurück', 'Hüfte knickt ein|Zu schnell fallen lassen'],
    ['ball_beinbeuger', 'Beinbeuger auf dem Gymnastikball', 'koerper', 2, 'beinbeuger', 'gesaess', 'gymnastikball', '', 'Rückenlage, Fersen auf dem Ball, Hüfte anheben|Ball zum Gesäß rollen|Langsam zurück', 'Hüfte sinkt ab|Zu schnell rollen'],
  ],
  waden: [
    ['waden_stehend', 'Wadenheben stehend (Maschine)', 'maschine', 1, 'waden', '', 'wadenmaschine_stehend', 'sprunggelenk', 'Fußballen auf die Kante, Knie fast gestreckt|Fersen tief senken|Ganz nach oben drücken, kurz halten', 'Federn|Halbe Bewegung'],
    ['waden_sitzend', 'Wadenheben sitzend (Maschine)', 'maschine', 1, 'waden', '', 'wadenmaschine_sitzend', 'sprunggelenk', 'Polster auf die unteren Oberschenkel|Fersen tief senken|Nach oben drücken', 'Federn|Zu schnell'],
    ['waden_beinpresse', 'Wadenheben an der Beinpresse', 'maschine', 1, 'waden', '', 'beinpresse', 'sprunggelenk', 'Fußballen an die untere Kante, Knie fast gestreckt|Zehen Richtung Körper kommen lassen|Fußballen wegdrücken', 'Sicherung gelöst|Knie beugen mit'],
    ['waden_kh', 'Einbeiniges Wadenheben (Kurzhantel)', 'kurzhantel', 1, 'waden', '', 'kurzhanteln', 'sprunggelenk', 'Auf einer Stufe stehen, mit einer Hand festhalten|Ferse tief senken|Hochdrücken', 'Schwung holen|Zu kurze Bewegung'],
    ['waden_multipresse', 'Wadenheben an der Multipresse', 'maschine', 1, 'waden', '', 'multipresse', 'sprunggelenk', 'Fußballen auf eine Scheibe oder Stufe|Fersen hoch, oben kurz halten|Langsam in die Dehnung', 'Knie beugen mit|Unten federn'],
    ['waden_hackenschmidt', 'Wadenheben am Hackenschmidt', 'maschine', 1, 'waden', '', 'hackenschmidt', 'sprunggelenk', 'Fußballen auf die untere Kante, Knie fast gestreckt|Fersen hoch, kurz halten|Langsam senken', 'Mit den Knien drücken|Nur halbe Wege'],
    ['waden_donkey', 'Donkey-Wadenheben (Maschine)', 'maschine', 1, 'waden', '', 'wadenmaschine_donkey', 'sprunggelenk', 'Oberkörper vorgebeugt, Polster auf dem unteren Rücken|Fersen hoch, kurz halten|Langsam in die Dehnung', 'Unten federn|Knie beugen mit'],
    ['waden_sitzend_kh', 'Wadenheben sitzend mit Kurzhanteln', 'kurzhantel', 1, 'waden', '', 'kurzhanteln bank', 'sprunggelenk', 'Hanteln auf die Oberschenkel, Fußballen erhöht|Fersen heben|Langsam in die Dehnung', 'Nur halbe Wege|Hanteln rutschen lassen'],
  ],
  bauch_beugen: [
    ['kabel_crunch', 'Crunches am Kabelzug', 'kabel', 2, 'bauch', '', 'kabelzug', '', 'Kniend, Seil neben dem Kopf|Oberkörper einrollen, Hüfte bleibt ruhig|Langsam aufrichten', 'Aus der Hüfte beugen|Mit den Armen ziehen'],
    ['bauchmaschine', 'Bauchmaschine', 'maschine', 1, 'bauch', '', 'bauchmaschine', '', 'Drehpunkt etwa auf Bauchhöhe|Oberkörper einrollen und ausatmen|Langsam zurück', 'Mit den Armen ziehen|Schwung holen'],
    ['beinheben', 'Knie- und Beinheben im Stütz', 'koerper', 2, 'bauch', '', 'beinhebestation', '', 'Rücken an die Lehne, Unterarme auflegen|Knie hochziehen und Becken einrollen|Langsam senken', 'Nur die Beine heben|Schwingen'],
    ['crunch', 'Crunches', 'koerper', 1, 'bauch', '', '', 'nacken', 'Rückenlage, Beine angewinkelt|Schulterblätter vom Boden einrollen|Langsam ablegen', 'Am Kopf ziehen|Mit Schwung hochreißen'],
    ['negativ_situp', 'Sit-ups auf der Negativbank', 'koerper', 2, 'bauch', '', 'negativbank', 'unterer_ruecken', 'Füße fixieren, Hände an die Brust|Oberkörper einrollen|Langsam zurück', 'Mit Schwung hochkommen|Am Nacken ziehen'],
    ['haengendes_beinheben', 'Hängendes Beinheben', 'koerper', 3, 'bauch', 'unterarme', 'klimmzugstange', 'schulter', 'An der Stange hängen, Schultern aktiv|Beine heben und das Becken einrollen|Langsam senken', 'Schwingen|Nur die Beine heben, Becken bleibt stehen'],
    ['reverse_crunch', 'Reverse Crunches', 'koerper', 1, 'bauch', '', '', '', 'Rückenlage, Beine angewinkelt|Becken einrollen, Knie zur Brust|Langsam senken', 'Schwung holen|Füße fallen lassen'],
    ['ball_crunch', 'Crunches auf dem Gymnastikball', 'koerper', 1, 'bauch', '', 'gymnastikball', 'nacken', 'Unterer Rücken auf dem Ball|Oberkörper einrollen|Langsam in die Dehnung', 'Am Nacken ziehen|Auf dem Ball rollen'],
  ],
  bauch_stabil: [
    ['plank', 'Unterarmstütz (Plank)', 'koerper', 1, 'bauch', '', '', '', 'Unterarme unter den Schultern|Körper gerade, Bauch und Gesäß anspannen|Ruhig weiteratmen', 'Hüfte hängt durch|Luft anhalten'],
    ['bauchroller', 'Bauchroller', 'koerper', 3, 'bauch', '', 'bauchroller', 'unterer_ruecken schulter', 'Kniend starten, Bauch fest|Nach vorn rollen, solange der Rücken gerade bleibt|Zurückziehen', 'Hohlkreuz|Zu weit ausrollen'],
    ['pallof_press', 'Pallof Press am Kabelzug', 'kabel', 1, 'bauch', '', 'kabelzug', '', 'Seitlich zur Rolle auf Brusthöhe stehen|Griff gerade nach vorn strecken, nicht verdrehen|Langsam zurück', 'Oberkörper dreht mit|Zu nah an der Rolle stehen'],
    ['dead_bug', 'Dead Bug', 'koerper', 1, 'bauch', '', '', '', 'Rückenlage, Arme hoch, Knie über der Hüfte|Gegenüberliegenden Arm und Bein strecken|Zurück und Seite wechseln', 'Unterer Rücken hebt ab|Zu schnell arbeiten'],
    ['seitstuetz', 'Seitstütz (Side Plank)', 'koerper', 1, 'bauch', 'gesaess', '', 'schulter', 'Unterarm unter der Schulter, Körper gerade|Hüfte anheben und halten|Zeit zählt pro Seite', 'Hüfte sinkt ab|Schulter sackt ein'],
  ],
  adduktion: [
    ['adduktoren', 'Adduktorenmaschine', 'maschine', 1, 'adduktoren', '', 'adduktoren', 'huefte', 'Polster innen an die Knie|Beine zusammendrücken|Langsam öffnen', 'Zu weite Startposition|Gewicht zurückschnellen lassen'],
    ['kabel_adduktion', 'Adduktion am Kabelzug', 'kabel', 1, 'adduktoren', '', 'kabelzug', 'huefte', 'Fußschlaufe an der unteren Rolle, seitlich stehen|Bein vor das Standbein ziehen|Langsam zurück', 'Oberkörper lehnt mit|Schwung holen'],
    ['copenhagen', 'Copenhagen Plank', 'koerper', 3, 'adduktoren', 'bauch', 'bank', 'huefte knie', 'Seitstütz, oberes Bein auf der Bank|Hüfte anheben und halten|Die Zeit in Sekunden zählt pro Seite', 'Hüfte sinkt ab|Mit gestrecktem Bein beginnen, ohne es geübt zu haben'],
  ],
  rumpf_strecken: [
    ['rueckenstrecker', 'Rückenstrecker', 'koerper', 1, 'unterer_ruecken', 'gesaess beinbeuger', 'rueckenstrecker', 'unterer_ruecken', 'Polster auf Höhe der Hüfte|Oberkörper langsam abrollen|Aufrichten, bis der Körper gerade ist', 'Überstrecken|Mit Schwung arbeiten'],
    ['rueckenmaschine', 'Rückenstrecker-Maschine (sitzend)', 'maschine', 1, 'unterer_ruecken', '', 'rueckenmaschine', 'unterer_ruecken', 'Polster am oberen Rücken, Becken fixieren|Gegen das Polster nach hinten drücken|Langsam zurück', 'Überstrecken|Ruckartig drücken'],
    ['bird_dog', 'Bird Dog', 'koerper', 1, 'unterer_ruecken', 'gesaess bauch', '', '', 'Vierfüßlerstand, Rücken gerade|Gegenüberliegenden Arm und Bein strecken|Kurz halten, Seite wechseln', 'Hüfte dreht auf|Ins Hohlkreuz fallen'],
    ['reverse_hyper', 'Reverse Hyperextensions', 'maschine', 2, 'unterer_ruecken gesaess', 'beinbeuger', 'reversehyper', 'unterer_ruecken', 'Oberkörper auf dem Polster, Beine hängen|Beine nach hinten heben|Langsam senken', 'Schwung holen|Zu hoch heben'],
  ],
  bauch_seitlich: [
    ['kabel_holzhacker', 'Holzhacker am Kabelzug', 'kabel', 2, 'bauch', '', 'kabelzug', 'unterer_ruecken', 'Rolle oben, seitlich stehen|Griff diagonal zur gegenüberliegenden Hüfte ziehen|Langsam zurück', 'Nur mit den Armen ziehen|Ruckartig drehen'],
    ['rumpfdrehmaschine', 'Rumpfdrehmaschine', 'maschine', 1, 'bauch', '', 'rumpfdreher', 'unterer_ruecken', 'Aufrecht sitzen, Polster fixieren|Langsam zur Seite drehen|Kontrolliert zurück', 'Mit Schwung drehen|Zu weiter Bewegungsweg'],
    ['russian_twist', 'Russian Twist', 'koerper', 2, 'bauch', '', '', 'unterer_ruecken', 'Sitzend leicht zurücklehnen, Rücken gerade|Oberkörper abwechselnd nach links und rechts drehen|Ruhig weiteratmen', 'Runder Rücken|Nur die Arme bewegen'],
    ['seitbeugen', 'Seitbeugen mit Kurzhantel', 'kurzhantel', 1, 'bauch', '', 'kurzhanteln', 'unterer_ruecken', 'Hantel in einer Hand, aufrecht stehen|Seitlich zur Hantel neigen|Wieder aufrichten', 'In beiden Händen Hanteln halten|Nach vorn kippen'],
  ],
  frontheben: [
    ['kh_frontheben', 'Frontheben mit Kurzhanteln', 'kurzhantel', 1, 'schultern', '', 'kurzhanteln', 'schulter', 'Hanteln vor den Oberschenkeln|Arme nach vorn bis Schulterhöhe heben|Langsam senken', 'Schwung aus dem Rücken|Über Schulterhöhe reißen'],
    ['kabel_frontheben', 'Frontheben am Kabelzug', 'kabel', 1, 'schultern', '', 'kabelzug', 'schulter', 'Rücken zur unteren Rolle, Seil zwischen den Beinen|Arme nach vorn bis Schulterhöhe heben|Langsam senken', 'Oberkörper lehnt zurück|Schultern hochziehen'],
    ['scheibe_frontheben', 'Frontheben mit Hantelscheibe', 'kurzhantel', 1, 'schultern', '', 'hantelscheibe', 'schulter', 'Scheibe mit beiden Händen vor der Hüfte|Bis Schulterhöhe heben|Langsam senken', 'Schwung holen|Ins Hohlkreuz ausweichen'],
  ],
  schulterheben: [
    ['kh_shrugs', 'Schulterheben mit Kurzhanteln (Shrugs)', 'kurzhantel', 1, 'trapez', 'unterarme', 'kurzhanteln', 'nacken', 'Hanteln neben dem Körper|Schultern gerade nach oben ziehen, kurz halten|Langsam senken', 'Schultern kreisen|Kopf nach vorn schieben'],
    ['lh_shrugs', 'Schulterheben mit Langhantel (Shrugs)', 'langhantel', 1, 'trapez', 'unterarme', 'langhantel rack', 'nacken', 'Stange vor den Oberschenkeln|Schultern gerade nach oben ziehen|Langsam senken', 'Mit den Armen ziehen|Schwung holen'],
    ['multi_shrugs', 'Schulterheben an der Multipresse (Shrugs)', 'maschine', 1, 'trapez', 'unterarme', 'multipresse', 'nacken', 'Stange etwa auf Höhe der Oberschenkel|Schultern gerade nach oben ziehen|Langsam senken', 'Arme beugen|Nur halbe Wege'],
    ['farmers_walk', 'Farmer\'s Walk', 'kurzhantel', 1, 'trapez unterarme', 'bauch', 'kurzhanteln', '', 'Schwere Hanteln greifen, aufrecht stehen|Mit kleinen Schritten gehen|Die Zeit in Sekunden zählt', 'Schultern hängen nach vorn|Zu hastig gehen'],
  ],
  unterarm_iso: [
    ['handgelenkcurl', 'Handgelenkcurls', 'kurzhantel', 1, 'unterarme', '', 'kurzhanteln bank', 'handgelenk', 'Unterarme auf der Bank, Handflächen nach oben|Handgelenke nach oben beugen|Langsam senken', 'Unterarme heben ab|Zu schweres Gewicht'],
    ['handgelenkcurl_reverse', 'Handgelenkstrecken (Reverse)', 'kurzhantel', 1, 'unterarme', '', 'kurzhanteln bank', 'handgelenk', 'Unterarme auf der Bank, Handflächen nach unten|Handrücken nach oben ziehen|Langsam senken', 'Schwung holen|Zu schweres Gewicht'],
    ['handgelenkcurl_kabel', 'Handgelenkcurls am Kabelzug', 'kabel', 1, 'unterarme', '', 'kabelzug bank', 'handgelenk', 'Stange an der unteren Rolle, Unterarme auflegen|Handgelenke nach oben beugen|Langsam zurück', 'Mit den Armen ziehen|Nur halbe Wege'],
  ],
}

/** Eingelenkig, obwohl das Muster sonst mehrgelenkig ist, und umgekehrt. */
const EINGELENKIG = ['ueberzug_kabel', 'ueberzug_maschine', 'kh_ueberzug', 'sissy_squat']
const DOCH_MEHRGELENKIG = ['enges_bankdruecken', 'multi_enges_bankdruecken', 'jm_press', 'trizeps_dips', 'liegestuetz_eng']
const AUF_ZEIT = ['plank', 'seitstuetz', 'farmers_walk', 'copenhagen']

const liste = (s: string) => (s ? s.split(' ') : [])

export const UEBUNGEN: Uebung[] = (Object.entries(ROH) as [Muster, Roh[]][]).flatMap(([muster, rows]) =>
  rows.map(([id, name, art, schwierigkeit, primaer, sekundaer, geraete, belastet, schritte, fehler]): Uebung => {
    const mehrgelenkig = (MEHRGELENKIG.includes(muster) && !EINGELENKIG.includes(id)) || DOCH_MEHRGELENKIG.includes(id)
    const zeit = AUF_ZEIT.includes(id)
    return {
      id, name, muster, art, schwierigkeit, mehrgelenkig, zeit,
      primaer: liste(primaer) as MuskelAlle[], sekundaer: liste(sekundaer) as MuskelAlle[],
      geraete: liste(geraete), belastet: liste(belastet) as Region[],
      ausfuehrung: schritte.split('|'), fehler: fehler.split('|'),
      standard: zeit
        ? { saetze: 3, wdhMin: 30, wdhMax: 60, rir: 2, pauseSek: 90 }
        : mehrgelenkig
          ? { saetze: 3, wdhMin: 8, wdhMax: 12, rir: 2, pauseSek: 150 }
          : { saetze: 3, wdhMin: 10, wdhMax: 15, rir: 2, pauseSek: 90 },
      stufe: STUFE[art],
    }
  }),
)

export const UEBUNG: Record<string, Uebung> = Object.fromEntries(UEBUNGEN.map((u) => [u.id, u]))
