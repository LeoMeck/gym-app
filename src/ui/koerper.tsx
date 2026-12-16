// Antippbarer Körper von vorn und hinten. Selbst gezeichnet, deshalb keine fremde Lizenz.
// Jede Fläche ist für die rechte Bildhälfte angelegt und wird an der Mittelachse (x = 100) gespiegelt.
import type { ReactNode } from 'react'
import { MUSKEL_NAME, MUSKELN, type Muskel } from '../domain/types'

const UMRISS = 'M100 9 C111 9 117 18 116 31 C115 40 112 46 109 49 L110 59 C118 66 134 67 144 72 C155 77 160 88 160 101 C161 113 164 122 166 134 C170 148 174 164 176 182 L179 200 C182 209 181 219 177 223 C173 225 169 219 168 211 L165 200 C160 184 153 169 150 153 C148 143 146 131 144 120 C143 134 140 146 138 158 C137 170 140 182 143 194 C148 214 148 237 144 259 C142 271 140 281 140 291 C143 305 142 323 137 343 C134 357 132 371 132 383 C135 391 141 396 142 401 C142 406 131 406 122 405 C117 404 115 398 116 390 C116 372 114 352 112 336 C109 320 109 308 110 294 C109 276 105 250 101 226 L100 224 Z'

const UNTERARM = 'M151 157 C156 159 163 157 166 154 C171 166 174 181 175 196 C172 200 169 201 167 199 C162 185 154 172 151 157 Z'
/** Muskeln ohne eigene Priorität, nur für das Bild */
const NEUTRAL = {
  vorn: [UNTERARM, 'M103 226 C108 221 112 218 116 216 C111 228 109 242 108 254 C105 244 103 234 103 226 Z', 'M121 297 C126 293 130 297 130 301 C128 319 128 341 128 363 C125 372 122 371 121 363 C122 341 121 319 121 297 Z', 'M109 56 C114 62 124 66 134 69 C124 73 112 74 103 77 C105 70 107 63 109 56 Z'],
  hinten: [UNTERARM, 'M102 148 C110 156 120 163 131 165 C130 174 131 181 133 188 C122 185 110 189 102 197 Z'],
}
const FLAECHEN: Record<'vorn' | 'hinten', Partial<Record<Muskel, string[]>>> = {
  vorn: {
    schultern: ['M139 72 C151 75 160 87 159 104 C158 112 153 114 150 112 C147 103 143 93 137 84 C134 79 135 73 139 72 Z'],
    brust: ['M102 81 C112 76 125 76 135 84 C142 92 143 104 138 111 C128 120 110 119 102 113 Z'],
    bizeps: ['M147 115 C152 118 158 118 161 115 C165 128 166 142 164 151 C158 156 153 154 151 148 C148 137 145 125 147 115 Z'],
    bauch: [
      'M102 118 C108 121 114 121 120 120 L120 134 C114 136 108 136 102 135 Z', 'M102 138 C108 139 114 139 120 137 L120 153 C114 154 108 154 102 153 Z',
      'M102 156 C108 157 114 157 120 156 L120 171 C114 172 108 172 102 171 Z', 'M102 174 C108 175 114 175 120 174 C120 188 112 202 102 214 Z',
      'M123 120 C131 119 138 116 142 115 C142 132 137 146 136 159 C135 171 137 182 139 191 C133 198 125 204 118 209 C123 194 123 160 123 120 Z',
    ],
    quadrizeps: [
      'M135 204 C144 214 147 237 142 259 C140 270 137 277 134 279 C130 262 129 232 135 204 Z', 'M119 215 C124 210 129 207 132 206 C127 231 126 256 130 275 C127 280 122 280 119 275 C114 255 113 233 119 215 Z',
      'M115 238 C114 255 117 268 117 277 C114 285 111 277 110 267 C108 256 111 246 115 238 Z',
    ],
    waden: ['M135 297 C141 309 140 327 134 344 C131 331 131 311 135 297 Z', 'M113 299 C110 313 112 328 116 344 C120 329 118 311 113 299 Z'],
  },
  hinten: {
    ruecken: [
      'M101 50 C104 57 109 63 116 66 C126 70 134 70 141 73 C131 81 122 92 116 105 C112 118 106 131 101 141 Z',
      'M129 89 C136 95 143 103 147 111 C143 117 134 117 126 114 C120 111 118 108 119 104 C121 98 125 92 129 89 Z',
      'M117 111 C124 117 134 121 144 118 C143 134 139 148 134 161 C122 160 111 153 103 143 C109 133 113 122 117 111 Z',
    ],
    schultern: ['M143 73 C154 76 160 88 159 104 C157 111 152 112 149 108 C143 99 137 92 131 86 C135 80 139 75 143 73 Z'],
    trizeps: ['M148 114 C153 116 157 114 160 111 C164 125 167 139 165 151 C159 157 154 155 152 149 C149 137 146 125 148 114 Z'],
    gesaess: ['M102 202 C112 190 127 188 137 192 C145 204 146 221 141 231 C129 241 112 239 102 228 Z'],
    beinbeuger: ['M128 241 C135 240 140 237 144 233 C146 249 143 267 138 285 C132 290 129 285 128 277 C126 263 126 251 128 241 Z', 'M104 235 C112 241 119 242 125 241 C122 255 123 271 124 283 C120 289 114 287 112 281 C110 265 106 249 104 235 Z'],
    waden: ['M127 295 C133 293 138 297 140 305 C142 319 139 333 133 341 C128 339 126 331 126 319 Z', 'M112 297 C117 293 122 294 123 297 L123 320 C122 333 120 339 117 339 C111 327 109 311 112 297 Z', 'M118 343 C122 341 127 342 132 344 C130 356 129 368 128 378 L120 378 C120 364 119 353 118 343 Z'],
  },
}
const Spiegel = ({ children }: { children: ReactNode }) => <>{children}<g transform="translate(200 0) scale(-1 1)">{children}</g></>

export interface Aussehen { fill: string; stroke?: string; strich?: string }
/** Findet den Muskel unter dem Finger, sonst den nächsten im Umkreis von etwa einer halben Fingerbreite. */
function treffer(x: number, y: number): Muskel | null {
  for (const r of [0, 6, 12, 18, 24]) for (let w = 0; w < (r ? 12 : 1); w++) {
    const m = document.elementFromPoint(x + r * Math.cos((w * Math.PI) / 6), y + r * Math.sin((w * Math.PI) / 6))?.closest('[data-muskel]')?.getAttribute('data-muskel')
    if (m) return m as Muskel
  }
  return null
}

export function Koerper({ aussehen, gewaehlt, onWahl, sagt }: { aussehen: (m: Muskel) => Aussehen; gewaehlt: Muskel | null; onWahl: (m: Muskel) => void; sagt: (m: Muskel) => string }) {
  return (
    <div className="grid grid-cols-2" onClick={(e) => { const m = treffer(e.clientX, e.clientY); if (m) onWahl(m) }}>
      {(['vorn', 'hinten'] as const).map((seite) => (
        <figure key={seite} className="m-0 text-center">
          <svg viewBox="14 2 172 408" className="w-full touch-manipulation" role="group" aria-label={seite === 'vorn' ? 'Körper von vorn' : 'Körper von hinten'}>
            <defs><linearGradient id={`haut-${seite}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="var(--koerper-hell)" /><stop offset="1" stopColor="var(--koerper-dunkel)" /></linearGradient></defs>
            <Spiegel><path d={UMRISS} fill={`url(#haut-${seite})`} /></Spiegel>
            <Spiegel>{NEUTRAL[seite].map((d) => <path key={d} d={d} fill="var(--koerper-neben)" />)}</Spiegel>
            {MUSKELN.filter((m) => FLAECHEN[seite][m]).map((m) => {
              const a = aussehen(m), an = gewaehlt === m
              return (
                <g key={m} data-muskel={m} role="button" tabIndex={0} aria-pressed={an} aria-label={`${MUSKEL_NAME[m]}, ${sagt(m)}`} className="cursor-pointer outline-none transition-[fill] duration-200 focus-visible:stroke-text"
                  fill={a.fill} stroke={an ? 'var(--color-text)' : (a.stroke ?? 'none')} strokeWidth={an ? 1.8 : 1} strokeDasharray={an ? undefined : a.strich} strokeLinejoin="round"
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onWahl(m) } }}>
                  <Spiegel>{FLAECHEN[seite][m]!.map((d) => <path key={d} d={d} />)}</Spiegel>
                </g>
              )
            })}
          </svg>
          <figcaption className="text-[0.9rem] text-grau">{seite === 'vorn' ? 'Vorn' : 'Hinten'}</figcaption>
        </figure>
      ))}
    </div>
  )
}
