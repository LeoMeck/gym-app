// Selbst gezeichnete Motive in den Farben der App. Keine Fotos, deshalb keine fremde Lizenz.
const ton = (anteil: number) => `color-mix(in srgb, var(--color-akzent) ${anteil}%, var(--color-grund))`
/** Zweiter Ton, den es nur im bunten Modus gibt */
const SONNE = 'var(--color-akzent2, var(--color-akzent))'

/** Berglandschaft für den Kopf des Dashboards, läuft unten in den Hintergrund aus */
export const Landschaft = () => (
  <svg viewBox="0 0 400 200" preserveAspectRatio="xMidYMax slice" className="pointer-events-none absolute inset-0 size-full" aria-hidden>
    <defs>
      <linearGradient id="himmel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={ton(9)} /><stop offset="1" stopColor={ton(30)} /></linearGradient>
      <radialGradient id="sonne"><stop offset="0" stopColor={SONNE} stopOpacity=".5" /><stop offset="1" stopColor={SONNE} stopOpacity="0" /></radialGradient>
      <linearGradient id="auslauf" x1="0" y1="0" x2="0" y2="1"><stop offset=".55" stopColor="var(--color-grund)" stopOpacity="0" /><stop offset="1" stopColor="var(--color-grund)" /></linearGradient>
    </defs>
    <rect width="400" height="200" fill="url(#himmel)" />
    <circle cx="306" cy="92" r="95" fill="url(#sonne)" />
    <circle cx="306" cy="92" r="15" fill={SONNE} opacity=".75" />
    <path d="M0 150 L38 128 L62 136 L104 104 L128 122 L150 112 L196 142 L232 118 L262 130 L300 96 L322 112 L338 104 L400 146 V200 H0 Z" fill={ton(34)} />
    <path d="M0 168 L46 146 L78 158 L130 130 L172 160 L214 144 L256 164 L318 126 L352 148 L400 134 V200 H0 Z" fill={ton(22)} />
    <path d="M0 178 C50 160 92 176 140 170 S232 158 280 172 S364 164 400 158 V200 H0 Z" fill={ton(11)} />
    <rect width="400" height="200" fill="url(#auslauf)" />
  </svg>
)

/** Angeschnittene Hantel für die Trainingskarte */
export const HantelMotiv = () => (
  <svg viewBox="0 0 200 200" className="pointer-events-none absolute -right-8 -top-9 size-44 opacity-25" aria-hidden>
    <defs><linearGradient id="hantel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="var(--color-akzent)" /><stop offset="1" stopColor="var(--color-akzent)" stopOpacity=".25" /></linearGradient></defs>
    <g transform="rotate(-38 100 100)" fill="url(#hantel)">
      <rect x="70" y="93" width="60" height="14" rx="4" /><rect x="46" y="58" width="22" height="84" rx="8" /><rect x="132" y="58" width="22" height="84" rx="8" />
      <rect x="24" y="70" width="18" height="60" rx="7" /><rect x="158" y="70" width="18" height="60" rx="7" /><rect x="10" y="92" width="11" height="16" rx="4" /><rect x="179" y="92" width="11" height="16" rx="4" />
    </g>
  </svg>
)
