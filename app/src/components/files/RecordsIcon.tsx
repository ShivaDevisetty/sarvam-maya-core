import s from "./records.module.css";

// Files › Records: a filing cabinet. Hovering it, or any element with the class "group" around it (a Files tile),
// slides the top drawer out and pops three coloured files up, in the same spirit as the Photos/Videos/Documents/Zips icons.
export function RecordsIcon({ size = 44 }: { size?: number }) {
  return (
    <span className={s.icon} style={{ width: size, height: size }} aria-hidden>
      <svg viewBox="0 0 64 64" width={size} height={size} className={s.svg}>
        <defs>
          <linearGradient id="rc-body" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#8b5cf6" /><stop offset="1" stopColor="#6d28d9" /></linearGradient>
          <linearGradient id="rc-drawer" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#c4b5fd" /><stop offset="1" stopColor="#a78bfa" /></linearGradient>
        </defs>
        <rect x="9" y="7" width="46" height="52" rx="7" fill="url(#rc-body)" />
        <rect x="9" y="7" width="46" height="4" rx="2" fill="#fff" opacity=".18" />
        {/* lower drawer */}
        <rect x="14" y="37" width="36" height="17" rx="3.5" fill="url(#rc-drawer)" />
        <rect x="27" y="43" width="10" height="3.2" rx="1.6" fill="#5b21b6" opacity=".7" />
        {/* files inside the top drawer: they rise out of it on hover */}
        <g className={s.files}>
          <rect className={`${s.file} ${s.f1}`} x="17" y="15" width="10" height="13" rx="1.5" fill="#60a5fa" />
          <rect className={`${s.file} ${s.f2}`} x="27" y="15" width="10" height="13" rx="1.5" fill="#34d399" />
          <rect className={`${s.file} ${s.f3}`} x="37" y="15" width="10" height="13" rx="1.5" fill="#fbbf24" />
        </g>
        {/* top drawer front: slides out towards you */}
        <g className={s.drawer}>
          <rect x="14" y="14" width="36" height="18" rx="3.5" fill="url(#rc-drawer)" />
          <rect x="18" y="17.5" width="12" height="4" rx="1" fill="#fff" opacity=".85" />
          <rect x="27" y="24" width="10" height="3.2" rx="1.6" fill="#5b21b6" opacity=".7" />
        </g>
        <rect className={s.shine} x="-30" y="0" width="14" height="64" fill="#fff" opacity="0" transform="skewX(-20)" />
      </svg>
    </span>
  );
}
