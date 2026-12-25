function Wheel({ x, r }: { x: number; r: number }) {
  return (
    <g transform={`translate(${x} 262)`}>
      <circle r={r} fill="url(#tyre)" /><circle r={r - 3} fill="none" stroke="#39405f" strokeWidth="1.5" />
      <circle r={r * 0.74} fill="#07080e" stroke="url(#neonG)" strokeWidth="3" />
      <circle r={r * 0.5} fill="none" stroke="#6c7599" strokeWidth="5" strokeDasharray="4 5" opacity=".7" />
      <path d={`M${-r * .3} ${-r * .5}h${r * .34}l-4 ${r * .3}h${-r * .2}z`} fill="#ff3fae" />
      <g className="spin">
        <circle r={r * 0.7} fill="none" />
        {[0, 72, 144, 216, 288].map(a => (
          <g key={a} transform={`rotate(${a})`}><path d={`M-4 -8 L-13 ${-r * .7} L-5 ${-r * .71} L0 -14 L5 ${-r * .71} L13 ${-r * .7} L4 -8Z`} fill="url(#rim)" stroke="#0b0d16" strokeWidth=".8" /></g>
        ))}
        <circle r="10" fill="url(#rim)" /><circle r="4" fill="#19f0d8" />
      </g>
    </g>
  )
}
/** Original side-view sports car. The showroom name is on the door; the plate stands on the display floor. */
export function Car({ name, plate, label }: { name: string; plate: string; label: string }) {
  const n = name.length > 34 ? name.slice(0, 33) + '…' : name
  const size = Math.min(36, Math.max(13, 430 / Math.max(8, n.length)))
  return (
    <svg viewBox="40 48 880 352" role="img" aria-label={label} className="block w-full h-auto">
      <defs>
        <linearGradient id="neonG" x1="0" x2="1"><stop stopColor="#19f0d8" /><stop offset=".38" stopColor="#2b8cff" /><stop offset=".7" stopColor="#9a4dff" /><stop offset="1" stopColor="#ff3fae" /></linearGradient>
        <linearGradient id="paint" x1="0" x2="0" y1="0" y2="1"><stop stopColor="#8fa8ff" /><stop offset=".16" stopColor="#4a5be0" /><stop offset=".42" stopColor="#2a2a9c" /><stop offset=".7" stopColor="#1a1557" /><stop offset="1" stopColor="#0a0924" /></linearGradient>
        <linearGradient id="tint" x1="0" x2="1"><stop stopColor="#19f0d8" stopOpacity=".5" /><stop offset=".5" stopColor="#9a4dff" stopOpacity=".1" /><stop offset="1" stopColor="#ff3fae" stopOpacity=".6" /></linearGradient>
        <linearGradient id="glass" x1="0" x2=".5" y1="0" y2="1"><stop stopColor="#bfe9ff" /><stop offset=".22" stopColor="#33538f" /><stop offset="1" stopColor="#060a18" /></linearGradient>
        <linearGradient id="rim" x1="0" x2="1" y1="0" y2="1"><stop stopColor="#fff" /><stop offset=".5" stopColor="#99a3c6" /><stop offset="1" stopColor="#454d6e" /></linearGradient>
        <radialGradient id="tyre"><stop offset=".72" stopColor="#0a0b10" /><stop offset=".9" stopColor="#23262f" /><stop offset="1" stopColor="#0c0d12" /></radialGradient>
        <radialGradient id="floor"><stop stopColor="#7d5cff" stopOpacity=".85" /><stop offset=".5" stopColor="#2b8cff" stopOpacity=".32" /><stop offset="1" stopColor="#2b8cff" stopOpacity="0" /></radialGradient>
        <linearGradient id="beam" x1="0" x2="1"><stop stopColor="#e9fbff" stopOpacity=".7" /><stop offset=".85" stopColor="#9fe8ff" stopOpacity="0" /></linearGradient>
        <linearGradient id="plateG" x1="0" x2="0" y1="0" y2="1"><stop stopColor="#fff" /><stop offset=".7" stopColor="#f1f3f7" /><stop offset="1" stopColor="#cdd2dd" /></linearGradient>
        <filter id="blur"><feGaussianBlur stdDeviation="7" /></filter><filter id="soft"><feGaussianBlur stdDeviation="2.5" /></filter>
        <clipPath id="body"><path d="M96 268C84 248 82 214 92 186C98 172 108 164 126 160C172 150 214 144 252 130C304 100 366 74 452 74C536 75 594 112 648 142C716 150 786 162 826 188C850 204 862 228 858 256C856 270 848 277 834 278L757 278A67 67 0 0 0 623 278L294 284A69 69 0 0 0 156 279L112 278C104 277 99 274 96 268Z" /></clipPath>
      </defs>
      <ellipse cx="470" cy="322" rx="430" ry="42" fill="url(#floor)" className="pulse" />
      <ellipse cx="470" cy="322" rx="400" ry="26" fill="none" stroke="url(#neonG)" strokeWidth="3" /><ellipse cx="470" cy="322" rx="400" ry="26" fill="none" stroke="#fff" strokeOpacity=".85" strokeWidth="2" className="flow" />
      <ellipse cx="465" cy="314" rx="345" ry="11" fill="#000" opacity=".85" filter="url(#soft)" />
      <path d="M838 200L920 176V262L846 224Z" fill="url(#beam)" className="pulse" />
      {/* far-side wheels and floor of the car */}
      <path d="M150 232h620v48H150z" fill="#04050a" />
      {/* rear wing */}
      <path d="M150 152l16-30h14l-8 28z" fill="#0c0f22" /><path d="M96 112C130 104 176 106 214 116L208 126C174 118 130 118 98 124Z" fill="#141a44" stroke="url(#neonG)" strokeWidth="2" />
      {/* body */}
      <g clipPath="url(#body)">
        <rect x="80" y="60" width="790" height="230" fill="url(#paint)" /><rect x="80" y="60" width="790" height="230" fill="url(#tint)" />
        <path d="M80 206C260 178 420 184 600 176C720 172 800 184 870 210V170C700 130 560 150 420 150C280 150 180 160 80 180Z" fill="#fff" opacity=".13" />
        <path d="M80 262C300 246 620 252 870 240V300H80Z" fill="#05051a" opacity=".72" />
        <path d="M126 164C240 146 330 150 470 150C600 150 740 158 834 196" fill="none" stroke="#fff" strokeOpacity=".55" strokeWidth="2.5" filter="url(#soft)" />
      </g>
      {/* glass */}
      <path d="M306 140C350 108 400 91 456 91C522 92 570 118 606 144C560 149 400 150 306 146Z" fill="url(#glass)" stroke="#05060d" strokeWidth="4" />
      <path d="M452 90L446 149" stroke="#070917" strokeWidth="8" /><path d="M470 96C520 100 552 118 574 136L540 140C520 120 500 106 470 96Z" fill="#fff" opacity=".25" />
      <path d="M262 140C286 124 306 114 330 106L300 141Z" fill="#070917" />
      {/* door, skirts and vents */}
      <path d="M322 152C330 196 334 230 352 262L590 260C606 236 612 190 604 150" fill="none" stroke="#04051a" strokeWidth="3" /><path d="M324 154C332 198 336 231 354 260" fill="none" stroke="#fff" strokeOpacity=".25" strokeWidth="1" />
      <rect x="556" y="164" width="34" height="7" rx="3.500" fill="#05061a" stroke="#93a4ff" strokeWidth="1" />
      <path d="M262 176L312 168C310 190 304 206 288 216C284 200 276 186 262 176Z" fill="#04050f" stroke="#19f0d8" strokeWidth="1.500" /><path d="M640 226l-22 32h-14l16-34z" fill="#04050f" />
      <path d="M296 282L622 276L620 290L300 296Z" fill="#070816" />
      <path d="M298 289L622 283" stroke="url(#neonG)" strokeWidth="4" /><path d="M298 289L622 283" stroke="#fff" strokeWidth="3" className="flow" />
      <text x="466" y={206 + size * 0.34} textAnchor="middle" fontSize={size} fontWeight="800" fill="#fff" style={{ paintOrder: 'stroke', unicodeBidi: 'plaintext' }} stroke="#1a1060" strokeWidth="5" strokeLinejoin="round">{n}</text>
      {/* shoulder line */}
      <path d="M94 186C260 160 640 154 836 196" fill="none" stroke="url(#neonG)" strokeWidth="3" /><path d="M94 186C260 160 640 154 836 196" fill="none" stroke="#fff" strokeWidth="2.500" className="flow" />
      <path d="M252 130C304 100 366 74 452 74C536 75 594 112 648 142" fill="none" stroke="#dfe9ff" strokeOpacity=".8" strokeWidth="2" />
      {/* mirror, lamps, bumpers */}
      <path d="M584 136C594 124 612 124 620 132L616 144L590 145Z" fill="#2a2a9c" stroke="#070917" strokeWidth="2" />
      <path d="M762 176C794 178 822 188 838 204L800 200C784 194 770 186 762 176Z" fill="#f4fdff" /><path d="M762 176C794 178 822 188 838 204L800 200C784 194 770 186 762 176Z" fill="#9feaff" filter="url(#blur)" className="pulse" />
      <path d="M90 190L138 180V190L88 204Z" fill="#ff2f63" /><path d="M90 190L138 180V190L88 204Z" fill="#ff2f63" filter="url(#blur)" className="pulse" />
      <path d="M800 236L858 230C858 246 856 260 846 268L786 270Z" fill="#05060f" stroke="#ff3fae" strokeWidth="1.500" /><path d="M92 238L140 240L150 268L104 270Z" fill="#05060f" /><rect x="96" y="256" width="32" height="8" rx="4" fill="#99a3c6" />
      <Wheel x={225} r={57} /><Wheel x={690} r={55} />
      {/* registration plate */}
      <g transform="translate(470 366)">
        <path d="M-70 26l-10 8h160l-10-8z" fill="#11142a" stroke="#4b57a8" /><rect x="-96" y="-25" width="192" height="52" rx="8" fill="#6d7488" /><rect x="-96" y="-28" width="192" height="52" rx="8" fill="url(#plateG)" /><rect x="-90" y="-22" width="180" height="40" rx="5" fill="none" stroke="#14161c" strokeWidth="2" />
        <circle cx="-82" cy="-2" r="2.500" fill="#8b91a3" /><circle cx="82" cy="-2" r="2.500" fill="#8b91a3" />
        <text y="8" textAnchor="middle" fontSize={Math.min(27, 178 / Math.max(1, plate.length))} fontWeight="800" letterSpacing="2" fill="#0a0a0d" textLength={plate.length > 14 ? 160 : undefined} lengthAdjust="spacingAndGlyphs">{plate}</text>
      </g>
    </svg>
  )
}
