/** Illustration of a 3D printer at work, used until real workshop photos are added. */
export function HeroArt({ bare = false }: { bare?: boolean }) {
  return (
    <div className={bare ? "relative h-full w-full" : "relative mx-auto aspect-square w-full max-w-md"}>
      {!bare && <div className="absolute inset-6 rounded-[2.5rem] bg-gradient-to-br from-orange-200 to-orange-400 opacity-60 blur-2xl" />}
      <svg viewBox="0 0 400 400" className="relative h-full w-full drop-shadow-xl" role="img" aria-label="A 3D printer printing an orange vase">
        <rect x="40" y="30" width="320" height="340" rx="28" fill="#1c1917" />
        <rect x="62" y="52" width="276" height="270" rx="16" fill="#292524" />
        <rect x="62" y="80" width="276" height="10" fill="#44403c" />
        <rect x="150" y="70" width="70" height="40" rx="8" fill="#57534e" />
        <rect x="178" y="110" width="14" height="22" fill="#a8a29e" />
        <path d="M181 132 h8 l-4 8z" fill="#f97316" />
        <g>
          <path d="M140 300 C145 240 160 220 152 170 L218 170 C210 220 225 240 230 300 Z" fill="#f97316" />
          {Array.from({ length: 16 }, (_, i) => (
            <line key={i} x1="140" x2="232" y1={176 + i * 8} y2={176 + i * 8} stroke="#c2410c" strokeOpacity="0.35" strokeWidth="2" />
          ))}
          <rect x="152" y="160" width="66" height="10" fill="#fb923c">
            <animate attributeName="opacity" values="1;0.4;1" dur="1.6s" repeatCount="indefinite" />
          </rect>
        </g>
        <rect x="90" y="300" width="220" height="12" rx="4" fill="#78716c" />
        <rect x="62" y="336" width="120" height="18" rx="9" fill="#44403c" />
        <circle cx="320" cy="345" r="9" fill="#22c55e" />
        <text x="72" y="349" fontSize="11" fill="#d6d3d1" fontFamily="monospace">PRINTING 64%</text>
      </svg>
    </div>
  );
}
