/**
 * Ilustrasi asisten AI Campus Companion: robot ramah bertopi toga
 * dengan gelembung percakapan dan kilau. Warna mengikuti identitas
 * Campus Companion (navy, amber, krem, biru primer).
 */
export function AdvisorIllustration({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 320 240" role="img" aria-labelledby="ai-illus-title" xmlns="http://www.w3.org/2000/svg">
      <title id="ai-illus-title">Ilustrasi Campus AI, asisten akademik</title>
      <defs>
        <linearGradient id="ai-illus-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fbf2e3" />
          <stop offset="1" stopColor="#edf0f6" />
        </linearGradient>
        <linearGradient id="ai-illus-head" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#f1ede5" />
        </linearGradient>
        <linearGradient id="ai-illus-screen" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#243047" />
          <stop offset="1" stopColor="#1b2333" />
        </linearGradient>
      </defs>

      {/* latar */}
      <circle cx="160" cy="128" r="98" fill="url(#ai-illus-bg)" />
      <circle cx="160" cy="128" r="98" fill="none" stroke="#e6e1d7" strokeDasharray="3 7" />
      <circle cx="160" cy="128" r="76" fill="none" stroke="#efe5d3" />

      {/* gelembung kiri */}
      <g className="ai-illus-float-a">
        <rect x="24" y="58" width="78" height="44" rx="14" fill="#fff" stroke="#e6e1d7" />
        <path d="M44 102 l-6 12 l16 -12z" fill="#fff" stroke="#e6e1d7" strokeLinejoin="round" />
        <rect x="38" y="100" width="20" height="4" fill="#fff" />
        <rect x="37" y="71" width="40" height="6" rx="3" fill="#d48a2c" opacity=".85" />
        <rect x="37" y="83" width="52" height="5" rx="2.5" fill="#e6e1d7" />
      </g>

      {/* gelembung kanan */}
      <g className="ai-illus-float-b">
        <rect x="226" y="142" width="74" height="40" rx="14" fill="#2f528f" />
        <path d="M280 182 l8 11 l-20 -11z" fill="#2f528f" />
        <circle cx="248" cy="162" r="4" fill="#fff" />
        <circle cx="263" cy="162" r="4" fill="#fff" opacity=".75" />
        <circle cx="278" cy="162" r="4" fill="#fff" opacity=".5" />
      </g>

      {/* badan & kepala robot */}
      <g className="ai-illus-bot">
        <rect x="126" y="176" width="68" height="34" rx="16" fill="#1b2333" />
        <rect x="150" y="186" width="20" height="6" rx="3" fill="#d48a2c" />
        <rect x="152" y="164" width="16" height="16" rx="4" fill="#d9d3c6" />
        <rect x="104" y="92" width="112" height="80" rx="30" fill="url(#ai-illus-head)" stroke="#d9d3c6" strokeWidth="2" />
        <rect x="96" y="118" width="10" height="26" rx="5" fill="#d48a2c" />
        <rect x="214" y="118" width="10" height="26" rx="5" fill="#d48a2c" />
        <rect x="118" y="106" width="84" height="52" rx="20" fill="url(#ai-illus-screen)" />
        <g className="ai-illus-eyes">
          <ellipse cx="144" cy="130" rx="7" ry="8" fill="#f2b860" />
          <ellipse cx="176" cy="130" rx="7" ry="8" fill="#f2b860" />
        </g>
        <path d="M150 145 q10 7 20 0" fill="none" stroke="#f2b860" strokeWidth="3" strokeLinecap="round" />

        {/* topi toga */}
        <path d="M160 60 l58 22 l-58 22 l-58 -22z" fill="#1b2333" />
        <path d="M128 92 v12 q32 14 64 0 v-12 l-32 12z" fill="#2a3448" />
        <path d="M206 87 v22" stroke="#d48a2c" strokeWidth="3" strokeLinecap="round" />
        <circle cx="206" cy="112" r="5" fill="#d48a2c" />
        <circle cx="160" cy="82" r="4" fill="#d48a2c" />
      </g>

      {/* kilau */}
      <g className="ai-illus-spark" fill="#d48a2c">
        <path d="M252 56 l4 11 l11 4 l-11 4 l-4 11 l-4 -11 l-11 -4 l11 -4z" />
        <path d="M70 168 l2.5 7 l7 2.5 l-7 2.5 l-2.5 7 l-2.5 -7 l-7 -2.5 l7 -2.5z" opacity=".7" />
        <circle cx="236" cy="104" r="3" opacity=".6" />
        <circle cx="96" cy="44" r="2.5" fill="#2f528f" opacity=".5" />
      </g>
    </svg>
  );
}

/** Avatar kecil Campus AI untuk gelembung jawaban. */
export function AdvisorAvatar() {
  return (
    <svg viewBox="0 0 40 40" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
      <rect width="40" height="40" rx="12" fill="#1b2333" />
      <rect x="8" y="13" width="24" height="17" rx="7" fill="#2a3448" />
      <ellipse cx="15.5" cy="21.5" rx="2.4" ry="2.8" fill="#f2b860" />
      <ellipse cx="24.5" cy="21.5" rx="2.4" ry="2.8" fill="#f2b860" />
      <path d="M20 5 l11 4.5 l-11 4.5 l-11 -4.5z" fill="#d48a2c" />
    </svg>
  );
}