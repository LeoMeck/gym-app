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
  ],
  schraeg_druecken: [
    ['kh_schraegbank', 'Kurzhantel-Schrägbankdrücken', 'kurzhantel', 2, 'brust', 'schultern trizeps', 'kurzhanteln bank', 'schulter', 'Lehne auf etwa 30° stellen|Hanteln neben die obere Brust senken|Nach oben drücken, Schulterblätter bleiben fixiert', 'Lehne zu steil|Schwung aus dem Rücken'],
    ['schraegbrustpresse', 'Schrägbrustpresse (Maschine)', 'maschine', 1, 'brust', 'schultern trizeps', 'schraegbrustpresse', '', 'Griffe auf Höhe der oberen Brust einstellen|Nach schräg oben drücken|Langsam zurück', 'Schultern hochziehen|Zu kurze Bewegung'],
    ['lh_schraegbank', 'Schrägbankdrücken (Langhantel)', 'langhantel', 2, 'brust', 'schultern trizeps', 'langhantel bank rack', 'schulter ellenbogen handgelenk', 'Lehne auf etwa 30° stellen|Stange zur oberen Brust senken|Gerade nach oben drücken', 'Lehne zu steil|Handgelenke abgeknickt'],
    ['multi_schraegbank', 'Schrägbankdrücken an der Multipresse', 'maschine', 1, 'brust', 'schultern trizeps', 'multipresse bank', 'schulter handgelenk', 'Lehne auf etwa 30° stellen, Stange trifft die obere Brust|Kontrolliert senken|Nach oben drücken', 'Bank falsch ausgerichtet|Gewicht abprallen lassen'],
  ],
  brust_iso: [
    ['butterfly', 'Butterfly (Maschine)', 'maschine', 1, 'brust', '', 'butterfly', '', 'Griffe auf Brusthöhe, Schulterblätter an die Lehne|Arme leicht gebeugt nach vorn führen, kurz halten|Langsam öffnen, bis ein leichter Dehnreiz da ist', 'Mit Schwung arbeiten|Schultern nach vorn schieben'],
    ['kabel_fliegende', 'Fliegende am Kabelzug', 'kabel', 2, 'brust', '', 'kabelzug', '', 'Rollen etwa auf Schulterhöhe, ein Schritt nach vorn|Arme im Bogen vor der Brust zusammenführen|Kontrolliert öffnen', 'Ellenbogen beugen und drücken|Oberkörper pendelt'],
    ['kh_fliegende', 'Fliegende mit Kurzhanteln', 'kurzhantel', 2, 'brust', '', 'kurzhanteln bank', 'schulter', 'Hanteln über der Brust, Ellenbogen leicht gebeugt|Im Bogen seitlich senken|Im selben Bogen zurück', 'Zu schwer und zu tief|Arme ganz gestreckt'],
  ],
  v_druecken: [
    ['schulterpresse', 'Schulterpresse (Maschine)', 'maschine', 1, 'schultern', 'trizeps', 'schulterpresse', 'schulter', 'Griffe starten etwa auf Schulterhöhe|Nach oben drücken, Rücken bleibt an der Lehne|Langsam absenken', 'Hohlkreuz|Schultern zu den Ohren ziehen'],
    ['kh_schulterdruecken', 'Kurzhantel-Schulterdrücken (sitzend)', 'kurzhantel', 2, 'schultern', 'trizeps', 'kurzhanteln bank', 'schulter nacken', 'Lehne fast senkrecht, Hanteln auf Schulterhöhe|Nach oben drücken|Bis etwa Ohrhöhe senken', 'Hohlkreuz|Unterarme nicht senkrecht'],
    ['lh_schulterdruecken', 'Schulterdrücken stehend (Langhantel)', 'langhantel', 3, 'schultern', 'trizeps', 'langhantel rack', 'schulter nacken unterer_ruecken handgelenk', 'Stange auf den vorderen Schultern, Gesäß und Bauch anspannen|Am Gesicht vorbei nach oben drücken|Kontrolliert ablassen', 'Ins Hohlkreuz ausweichen|Mit den Beinen Schwung holen'],
    ['multi_schulterdruecken', 'Schulterdrücken an der Multipresse', 'maschine', 1, 'schultern', 'trizeps', 'multipresse bank', 'schulter nacken', 'Lehne fast senkrecht, Stange vor dem Gesicht|Bis Kinnhöhe senken|Nach oben drücken', 'Stange hinter den Kopf führen|Hohlkreuz'],
  ],
  h_ziehen: [
    ['kabelrudern', 'Kabelrudern sitzend (enger Griff)', 'kabel', 1, 'ruecken', 'bizeps', 'kabelrudern', '', 'Aufrecht sitzen, Knie leicht gebeugt|Griff zum Bauch ziehen, Schulterblätter zusammen|Arme langsam strecken', 'Oberkörper schwingt vor und zurück|Schultern hochziehen'],
    ['rudermaschine', 'Rudermaschine mit Brustpolster', 'maschine', 1, 'ruecken', 'bizeps', 'rudermaschine', '', 'Brust ans Polster, Griffe greifen|Ellenbogen nach hinten ziehen|Langsam zurück in die Dehnung', 'Brust vom Polster lösen|Nur mit den Armen ziehen'],
    ['kh_rudern', 'Einarmiges Kurzhantelrudern', 'kurzhantel', 1, 'ruecken', 'bizeps', 'kurzhanteln bank', '', 'Eine Hand und ein Knie auf der Bank abstützen|Hantel zur Hüfte ziehen|Langsam absenken', 'Oberkörper verdreht sich|Hantel zur Brust statt zur Hüfte ziehen'],
    ['lh_rudern', 'Langhantelrudern vorgebeugt', 'langhantel', 3, 'ruecken', 'bizeps unterer_ruecken', 'langhantel', 'unterer_ruecken', 'Oberkörper mit geradem Rücken vorbeugen|Stange zum Bauchnabel ziehen|Kontrolliert ablassen', 'Runder Rücken|Mit Schwung aufrichten'],
    ['tbar_rudern', 'T-Bar-Rudern', 'langhantel', 2, 'ruecken', 'bizeps unterer_ruecken', 'tbar', 'unterer_ruecken', 'Rücken gerade, Knie leicht gebeugt|Griff zum Oberbauch ziehen|Langsam absenken', 'Runder Rücken|Zu aufrecht stehen'],
  ],
  v_ziehen: [
    ['latzug', 'Latzug zur Brust', 'kabel', 1, 'ruecken', 'bizeps', 'latzug', '', 'Oberschenkel fixieren, Griff etwas breiter als die Schultern|Stange zur oberen Brust ziehen, Ellenbogen nach unten|Arme langsam strecken', 'Weit nach hinten lehnen|Stange in den Nacken ziehen'],
    ['klimmzug', 'Klimmzüge', 'koerper', 3, 'ruecken', 'bizeps', 'klimmzugstange', 'schulter ellenbogen', 'Schulterblätter nach unten ziehen|Brust Richtung Stange ziehen|Kontrolliert bis fast gestreckt ablassen', 'Schwung holen|Halbe Wiederholungen'],
    ['latzug_eng', 'Latzug mit engem Griff', 'kabel', 1, 'ruecken', 'bizeps', 'latzug', '', 'Enger neutraler Griff, aufrecht sitzen|Griff zur oberen Brust ziehen|Oben die Dehnung zulassen', 'Oberkörper schwingt|Schultern bleiben hochgezogen'],
    ['klimmzug_untergriff', 'Klimmzüge im Untergriff', 'koerper', 3, 'ruecken bizeps', '', 'klimmzugstange', 'ellenbogen handgelenk schulter', 'Handflächen zeigen zu dir, schulterbreit|Hochziehen, bis das Kinn über der Stange ist|Langsam ablassen', 'Schwung holen|Nur oben arbeiten'],
    ['ueberzug_kabel', 'Überzüge am Kabel', 'kabel', 2, 'ruecken', '', 'kabelzug', '', 'Leicht vorgebeugt, Arme fast gestreckt|Stange im Bogen zu den Oberschenkeln ziehen|Langsam zurück', 'Ellenbogen stark beugen|Mit dem Oberkörper drücken'],
  ],
  seitheben: [
    ['kh_seitheben', 'Seitheben mit Kurzhanteln', 'kurzhantel', 1, 'schultern', '', 'kurzhanteln', '', 'Arme leicht gebeugt neben dem Körper|Seitlich bis etwa Schulterhöhe heben|Langsam senken', 'Schwung aus der Hüfte|Schultern zu den Ohren ziehen'],
    ['kabel_seitheben', 'Seitheben am Kabelzug', 'kabel', 1, 'schultern', '', 'kabelzug', '', 'Rolle unten, Griff in der äußeren Hand|Arm seitlich bis Schulterhöhe heben|Kontrolliert zurück', 'Oberkörper lehnt mit|Zu schweres Gewicht'],
    ['maschine_seitheben', 'Seitheben an der Maschine', 'maschine', 1, 'schultern', '', 'seithebemaschine', '', 'Drehpunkt der Maschine auf Schulterhöhe|Mit den Ellenbogen nach außen drücken|Langsam zurück', 'Schultern hochziehen|Ruckartig starten'],
  ],
  hintere_schulter: [
    ['reverse_butterfly', 'Reverse Butterfly (Maschine)', 'maschine', 1, 'schultern', 'ruecken', 'reverse_butterfly', '', 'Brust ans Polster, Griffe auf Schulterhöhe|Arme nach hinten außen führen|Langsam zurück', 'Schulterblätter übertrieben zusammenziehen|Schwung holen'],
    ['face_pull', 'Face Pulls am Kabelzug', 'kabel', 2, 'schultern', 'ruecken', 'kabelzug', '', 'Seil etwa auf Gesichtshöhe|Zum Gesicht ziehen, Ellenbogen hoch und außen|Langsam zurück', 'Zu schwer und mit Rücklage|Ellenbogen fallen ab'],
    ['kh_reverse', 'Vorgebeugtes Seitheben', 'kurzhantel', 2, 'schultern', 'ruecken', 'kurzhanteln', 'unterer_ruecken', 'Oberkörper vorbeugen, Rücken gerade|Arme seitlich nach oben führen|Langsam senken', 'Runder Rücken|Schwung holen'],
  ],
  bizeps_iso: [
    ['sz_curl', 'Bizepscurls mit SZ-Stange', 'langhantel', 1, 'bizeps', 'unterarme', 'sz_stange', 'ellenbogen', 'Ellenbogen seitlich am Körper|Stange hochcurlen|Langsam fast ganz strecken', 'Schwung aus dem Rücken|Ellenbogen wandern nach vorn'],
    ['kh_curl', 'Bizepscurls mit Kurzhanteln', 'kurzhantel', 1, 'bizeps', 'unterarme', 'kurzhanteln', '', 'Handflächen beim Heben nach oben drehen|Hochcurlen ohne Schwung|Langsam senken', 'Oberkörper pendelt|Zu schnell absenken'],
    ['kabel_curl', 'Bizepscurls am Kabelzug', 'kabel', 1, 'bizeps', 'unterarme', 'kabelzug', '', 'Rolle unten, Ellenbogen am Körper|Griff zur Schulter curlen|Langsam strecken', 'Ellenbogen bewegen sich|Nach hinten lehnen'],
    ['hammercurl', 'Hammercurls', 'kurzhantel', 1, 'bizeps', 'unterarme', 'kurzhanteln', '', 'Handflächen zeigen zueinander|Hanteln hochcurlen|Kontrolliert senken', 'Schwung holen|Schultern hochziehen'],
    ['schraegbank_curl', 'Schrägbank-Curls', 'kurzhantel', 2, 'bizeps', '', 'kurzhanteln bank', 'schulter', 'Lehne auf etwa 60°, Arme hängen nach unten|Hochcurlen, Oberarme bleiben hinten|Langsam in die Dehnung', 'Ellenbogen nach vorn ziehen|Zu schwer'],
    ['scott_curl', 'Scott-Curls', 'langhantel', 1, 'bizeps', '', 'scottbank sz_stange', 'ellenbogen', 'Oberarme ganz auf das Polster legen|Hochcurlen|Langsam bis fast gestreckt senken', 'Unten fallen lassen|Schultern abheben'],
    ['bizepsmaschine', 'Bizepsmaschine', 'maschine', 1, 'bizeps', '', 'bizepsmaschine', '', 'Ellenbogen auf Höhe des Drehpunkts|Griffe hochziehen|Langsam zurück', 'Schultern abheben|Gewicht ablegen'],
  ],
  trizeps_iso: [
    ['trizeps_seil', 'Trizepsdrücken am Kabel (Seil)', 'kabel', 1, 'trizeps', '', 'kabelzug', '', 'Ellenbogen am Körper, leicht vorgebeugt|Nach unten strecken, Seil leicht auseinander|Langsam zurück', 'Ellenbogen wandern nach vorn|Mit dem Oberkörper drücken'],
    ['trizeps_ueberkopf', 'Trizepsstrecken über Kopf am Kabel', 'kabel', 2, 'trizeps', '', 'kabelzug', 'schulter ellenbogen', 'Mit dem Rücken zum Kabel, Seil hinter dem Kopf|Arme nach vorn oben strecken|Langsam in die Dehnung', 'Hohlkreuz|Ellenbogen gehen weit auf'],
    ['trizeps_stange', 'Trizepsdrücken am Kabel (Stange)', 'kabel', 1, 'trizeps', '', 'kabelzug', '', 'Stange im Obergriff, Ellenbogen am Körper|Bis zur Streckung nach unten drücken|Langsam zurück', 'Schultern nach vorn rollen|Ellenbogen bewegen sich'],
    ['french_press', 'French Press (SZ-Stange)', 'langhantel', 2, 'trizeps', '', 'sz_stange bank', 'ellenbogen', 'Auf der Bank, Stange über der Stirn|Nur im Ellenbogen beugen, hinter den Kopf senken|Strecken', 'Ellenbogen gehen nach außen|Zu schnell absenken'],
    ['trizepsmaschine', 'Trizepsmaschine', 'maschine', 1, 'trizeps', '', 'trizepsmaschine', '', 'Ellenbogen auf Höhe des Drehpunkts|Arme strecken|Langsam zurück', 'Schultern hochziehen|Halbe Bewegung'],
    ['enges_bankdruecken', 'Enges Bankdrücken', 'langhantel', 2, 'trizeps', 'brust schultern', 'langhantel bank rack', 'schulter ellenbogen handgelenk', 'Etwa schulterbreit greifen|Stange zur unteren Brust senken, Ellenbogen nah am Körper|Nach oben drücken', 'Griff viel zu eng|Ellenbogen nach außen'],
  ],
  kniebeuge: [
    ['kniebeuge', 'Kniebeuge (Langhantel)', 'langhantel', 3, 'quadrizeps gesaess', 'unterer_ruecken adduktoren', 'langhantel rack', 'knie unterer_ruecken huefte sprunggelenk schulter', 'Stange auf dem oberen Rücken, Füße etwa schulterbreit|Hüfte und Knie gemeinsam beugen, Knie über den Zehen|So tief wie mit geradem Rücken möglich, dann hochdrücken', 'Knie fallen nach innen|Fersen heben ab'],
    ['beinpresse', 'Beinpresse', 'maschine', 1, 'quadrizeps gesaess', 'adduktoren', 'beinpresse', 'knie', 'Füße schulterbreit mittig auf die Platte|Absenken, solange das Becken am Polster bleibt|Drücken, Knie nicht hart durchstrecken', 'Becken rollt ein|Knie fallen nach innen'],
    ['hackenschmidt', 'Hackenschmidt-Kniebeuge', 'maschine', 2, 'quadrizeps gesaess', '', 'hackenschmidt', 'knie', 'Rücken flach ans Polster, Füße schulterbreit|Kontrolliert tief beugen|Hochdrücken', 'Fersen heben ab|Zu kurze Bewegung'],
    ['multi_kniebeuge', 'Kniebeuge an der Multipresse', 'maschine', 1, 'quadrizeps gesaess', '', 'multipresse', 'knie unterer_ruecken huefte', 'Füße leicht vor der Stange|Gerade nach unten beugen|Über den ganzen Fuß hochdrücken', 'Füße zu weit vorn|Rücken rundet sich'],
    ['goblet_squat', 'Goblet Squat', 'kurzhantel', 1, 'quadrizeps gesaess', 'bauch', 'kurzhanteln', 'knie', 'Hantel senkrecht vor der Brust halten|Zwischen die Beine nach unten setzen|Hochdrücken, Brust bleibt aufrecht', 'Oberkörper kippt nach vorn|Knie fallen nach innen'],
  ],
  ausfallschritt: [
    ['bulgarian_split_squat', 'Bulgarian Split Squat', 'kurzhantel', 2, 'quadrizeps gesaess', 'adduktoren', 'kurzhanteln bank', 'knie huefte', 'Hinterer Fuß auf der Bank, vorderer weit genug vorn|Gerade nach unten beugen|Über den vorderen Fuß hochdrücken', 'Schritt zu kurz|Oberkörper kippt seitlich'],
    ['ausfallschritte', 'Ausfallschritte mit Kurzhanteln', 'kurzhantel', 2, 'quadrizeps gesaess', 'adduktoren', 'kurzhanteln', 'knie huefte', 'Großer Schritt nach vorn oder hinten|Hinteres Knie Richtung Boden|Über den vorderen Fuß zurückdrücken', 'Vorderes Knie knickt ein|Zu kurze Schritte'],
    ['step_up', 'Step-ups auf die Bank', 'kurzhantel', 1, 'quadrizeps gesaess', '', 'kurzhanteln bank', 'knie', 'Ganzen Fuß auf die Bank stellen|Mit dem oberen Bein hochdrücken|Langsam absteigen', 'Mit dem unteren Bein abstoßen|Bank zu hoch'],
  ],
  knie_strecken: [
    ['beinstrecker', 'Beinstrecker', 'maschine', 1, 'quadrizeps', '', 'beinstrecker', 'knie', 'Knie auf Höhe des Drehpunkts|Beine strecken, kurz halten|Langsam absenken', 'Gesäß hebt ab|Gewicht fallen lassen'],
  ],
  hueftstreckung: [
    ['rdl', 'Rumänisches Kreuzheben', 'langhantel', 2, 'beinbeuger gesaess', 'unterer_ruecken unterarme', 'langhantel', 'unterer_ruecken huefte', 'Knie leicht gebeugt, Rücken gerade|Hüfte nach hinten schieben, Stange nah am Bein|Bei deutlicher Dehnung Hüfte nach vorn bringen', 'Runder Rücken|Stange entfernt sich vom Körper'],
    ['kh_rdl', 'Rumänisches Kreuzheben (Kurzhanteln)', 'kurzhantel', 2, 'beinbeuger gesaess', 'unterer_ruecken unterarme', 'kurzhanteln', 'unterer_ruecken huefte', 'Hanteln vor den Oberschenkeln|Hüfte nach hinten schieben, Rücken gerade|Hüfte strecken', 'In die Knie gehen statt Hüfte beugen|Runder Rücken'],
    ['hyperextension', 'Hyperextensions (Hüftstreckung)', 'koerper', 1, 'beinbeuger gesaess', 'unterer_ruecken', 'rueckenstrecker', 'unterer_ruecken', 'Polster unterhalb der Hüfte einstellen|Mit geradem Rücken aus der Hüfte absenken|Hüfte strecken, bis der Körper gerade ist', 'Oben überstrecken|Polster zu hoch'],
    ['kreuzheben', 'Kreuzheben', 'langhantel', 3, 'beinbeuger gesaess', 'ruecken quadrizeps unterer_ruecken unterarme', 'langhantel', 'unterer_ruecken huefte knie', 'Stange über dem Mittelfuß, Rücken gerade|Boden wegdrücken, Stange nah am Bein|Aufrecht stehen, kontrolliert ablegen', 'Runder Rücken|Hüfte schießt zuerst hoch'],
    ['trapbar_kreuzheben', 'Kreuzheben mit Trap-Bar', 'langhantel', 2, 'beinbeuger gesaess quadrizeps', 'unterer_ruecken unterarme', 'trapbar', 'unterer_ruecken huefte knie', 'Mittig in die Stange stellen, Rücken gerade|Boden wegdrücken|Kontrolliert ablegen', 'Runder Rücken|Ruckartig anheben'],
  ],
  hueft_iso: [
    ['hip_thrust', 'Hip Thrust (Langhantel)', 'langhantel', 2, 'gesaess', 'beinbeuger', 'langhantel bank', 'huefte', 'Schulterblätter auf der Bank, Stange mit Polster auf der Hüfte|Hüfte strecken, bis der Oberkörper waagerecht ist|Langsam senken', 'Ins Hohlkreuz drücken|Füße zu weit weg'],
    ['hipthrust_maschine', 'Hip-Thrust-Maschine', 'maschine', 1, 'gesaess', 'beinbeuger', 'hipthrust', 'huefte', 'Gurt oder Polster auf der Hüfte fixieren|Hüfte strecken, oben kurz halten|Langsam senken', 'Hohlkreuz|Zu kurze Bewegung'],
    ['kickback_kabel', 'Kickbacks am Kabelzug', 'kabel', 1, 'gesaess', '', 'kabelzug', '', 'Fußschlaufe an der unteren Rolle|Bein aus der Hüfte nach hinten strecken|Langsam zurück', 'Hohlkreuz|Mit Schwung arbeiten'],
    ['abduktoren', 'Abduktorenmaschine', 'maschine', 1, 'gesaess', '', 'abduktoren', 'huefte', 'Aufrecht oder leicht vorgebeugt sitzen|Knie nach außen drücken|Langsam zurück', 'Gewicht zurückschnellen lassen|Halbe Bewegung'],
    ['glute_bridge', 'Glute Bridge (Boden)', 'koerper', 1, 'gesaess', 'beinbeuger', '', '', 'Rückenlage, Füße nah am Gesäß|Hüfte anheben, oben kurz anspannen|Langsam senken', 'Hohlkreuz|Aus dem Rücken drücken'],
  ],
  knie_beugen: [
    ['beinbeuger_sitzend', 'Beinbeuger sitzend', 'maschine', 1, 'beinbeuger', '', 'beinbeuger_sitzend', '', 'Knie auf Höhe des Drehpunkts, Oberschenkel fixieren|Fersen nach unten hinten ziehen|Langsam strecken', 'Gesäß rutscht nach vorn|Zu schnell zurück'],
    ['beinbeuger_liegend', 'Beinbeuger liegend', 'maschine', 1, 'beinbeuger', '', 'beinbeuger_liegend', '', 'Bauchlage, Polster über der Ferse|Fersen Richtung Gesäß ziehen|Langsam senken', 'Hüfte hebt ab|Schwung holen'],
  ],
  waden: [
    ['waden_stehend', 'Wadenheben stehend (Maschine)', 'maschine', 1, 'waden', '', 'wadenmaschine_stehend', 'sprunggelenk', 'Fußballen auf die Kante, Knie fast gestreckt|Fersen tief senken|Ganz nach oben drücken, kurz halten', 'Federn|Halbe Bewegung'],
    ['waden_sitzend', 'Wadenheben sitzend (Maschine)', 'maschine', 1, 'waden', '', 'wadenmaschine_sitzend', 'sprunggelenk', 'Polster auf die unteren Oberschenkel|Fersen tief senken|Nach oben drücken', 'Federn|Zu schnell'],
    ['waden_beinpresse', 'Wadenheben an der Beinpresse', 'maschine', 1, 'waden', '', 'beinpresse', 'sprunggelenk', 'Fußballen an die untere Kante, Knie fast gestreckt|Zehen Richtung Körper kommen lassen|Fußballen wegdrücken', 'Sicherung gelöst|Knie beugen mit'],
    ['waden_kh', 'Einbeiniges Wadenheben (Kurzhantel)', 'kurzhantel', 1, 'waden', '', 'kurzhanteln', 'sprunggelenk', 'Auf einer Stufe stehen, mit einer Hand festhalten|Ferse tief senken|Hochdrücken', 'Schwung holen|Zu kurze Bewegung'],
  ],
  bauch_beugen: [
    ['kabel_crunch', 'Crunches am Kabelzug', 'kabel', 2, 'bauch', '', 'kabelzug', '', 'Kniend, Seil neben dem Kopf|Oberkörper einrollen, Hüfte bleibt ruhig|Langsam aufrichten', 'Aus der Hüfte beugen|Mit den Armen ziehen'],
    ['bauchmaschine', 'Bauchmaschine', 'maschine', 1, 'bauch', '', 'bauchmaschine', '', 'Drehpunkt etwa auf Bauchhöhe|Oberkörper einrollen und ausatmen|Langsam zurück', 'Mit den Armen ziehen|Schwung holen'],
    ['beinheben', 'Knie- und Beinheben im Stütz', 'koerper', 2, 'bauch', '', 'beinhebestation', '', 'Rücken an die Lehne, Unterarme auflegen|Knie hochziehen und Becken einrollen|Langsam senken', 'Nur die Beine heben|Schwingen'],
    ['crunch', 'Crunches', 'koerper', 1, 'bauch', '', '', 'nacken', 'Rückenlage, Beine angewinkelt|Schulterblätter vom Boden einrollen|Langsam ablegen', 'Am Kopf ziehen|Mit Schwung hochreißen'],
  ],
  bauch_stabil: [
    ['plank', 'Unterarmstütz (Plank)', 'koerper', 1, 'bauch', '', '', '', 'Unterarme unter den Schultern|Körper gerade, Bauch und Gesäß anspannen|Ruhig weiteratmen', 'Hüfte hängt durch|Luft anhalten'],
    ['bauchroller', 'Bauchroller', 'koerper', 3, 'bauch', '', 'bauchroller', 'unterer_ruecken schulter', 'Kniend starten, Bauch fest|Nach vorn rollen, solange der Rücken gerade bleibt|Zurückziehen', 'Hohlkreuz|Zu weit ausrollen'],
  ],
  adduktion: [
    ['adduktoren', 'Adduktorenmaschine', 'maschine', 1, 'adduktoren', '', 'adduktoren', 'huefte', 'Polster innen an die Knie|Beine zusammendrücken|Langsam öffnen', 'Zu weite Startposition|Gewicht zurückschnellen lassen'],
  ],
  rumpf_strecken: [
    ['rueckenstrecker', 'Rückenstrecker', 'koerper', 1, 'unterer_ruecken', 'gesaess beinbeuger', 'rueckenstrecker', 'unterer_ruecken', 'Polster auf Höhe der Hüfte|Oberkörper langsam abrollen|Aufrichten, bis der Körper gerade ist', 'Überstrecken|Mit Schwung arbeiten'],
  ],
}

const liste = (s: string) => (s ? s.split(' ') : [])

export const UEBUNGEN: Uebung[] = (Object.entries(ROH) as [Muster, Roh[]][]).flatMap(([muster, rows]) =>
  rows.map(([id, name, art, schwierigkeit, primaer, sekundaer, geraete, belastet, schritte, fehler]): Uebung => {
    const mehrgelenkig = (MEHRGELENKIG.includes(muster) && id !== 'ueberzug_kabel') || id === 'enges_bankdruecken'
    const zeit = id === 'plank'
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
