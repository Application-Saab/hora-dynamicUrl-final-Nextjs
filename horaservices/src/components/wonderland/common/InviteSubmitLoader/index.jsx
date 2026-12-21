const INK = "#6b4436";
const PINK = "#f29aa3";
const GOLD = "#e9b54d";
const CREAM = "#ffe3a8";
const BLUE = "#8fd0e8";

const icons = [
  // cake
  <>
    <path d="M16 6c3 3 2 6 0 6s-3-3 0-6z" fill={GOLD} stroke="none" />
    <path d="M16 12v5" />
    <rect x="7" y="17" width="18" height="6" rx="2" fill={PINK} />
    <rect x="4" y="23" width="24" height="6" rx="2" fill={CREAM} />
  </>,
  // balloons
  <>
    <ellipse cx="11" cy="11" rx="7" ry="8" fill={PINK} />
    <ellipse cx="22" cy="13" rx="6" ry="7" fill={BLUE} />
    <path d="M11 19c0 6 5 6 5 11M22 20c0 5-6 5-6 10" fill="none" />
  </>,
  // rings
  <>
    <circle cx="11" cy="20" r="7" fill="none" stroke={GOLD} strokeWidth="3" />
    <circle cx="20" cy="20" r="7" fill="none" stroke={GOLD} strokeWidth="3" />
    <path d="M8 9l3-4 3 4-3 4z" fill={BLUE} />
  </>,
  // gift
  <>
    <rect x="6" y="15" width="20" height="14" rx="2" fill={PINK} />
    <rect x="4" y="10" width="24" height="6" rx="2" fill={PINK} />
    <path d="M16 10v19" stroke={GOLD} strokeWidth="3" />
    <path d="M16 10c-8-1-8-8-3-6 2 1 3 6 3 6s1-5 3-6c5-2 5 5-3 6" fill={CREAM} />
  </>,
  // champagne glasses
  <>
    <path d="M6 5l7-1 1 10c0 4-6 5-7 1z" fill={CREAM} />
    <path d="M26 5l-7-1-1 10c0 4 6 5 7 1z" fill={CREAM} />
    <path d="M11 18l1 10M21 18l-1 10M8 29h8M16 29h8" />
  </>,
  // baby bottle
  <>
    <path d="M13 8c0-6 6-6 6 0" fill={CREAM} />
    <rect x="11" y="8" width="10" height="4" rx="1" fill={BLUE} />
    <rect x="9" y="12" width="14" height="18" rx="5" fill="#fff" />
    <path d="M16 24l-3-3c-1-2 2-4 3-1 1-3 4-1 3 1z" fill={PINK} stroke="none" />
  </>,
];

export default function InviteSubmitLoader() {
  return (
    <div className="isl" role="status">
      <link href="https://fonts.googleapis.com/css2?family=Caveat:wght@700&display=swap" rel="stylesheet" />
      <div className="isl-box">
        <span className="isl-deco" style={{ top: "12%", left: "10%", color: GOLD }}>✦</span>
        <span className="isl-deco" style={{ top: "16%", right: "9%", color: PINK }}>♡</span>
        <span className="isl-deco" style={{ bottom: "20%", left: "7%", color: PINK }}>♡</span>
        <span className="isl-deco" style={{ bottom: "26%", right: "7%", color: GOLD }}>✦</span>

        <div className="isl-icons">
          {icons.map((icon, i) => (
            <svg
              key={i}
              viewBox="0 0 32 32"
              stroke={INK}
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
              aria-hidden="true"
              style={{ animationDelay: `${i * 0.15}s` }}
            >
              {icon}
            </svg>
          ))}
        </div>

        <div className="isl-bar"><div /></div>
        <p className="isl-title">loading...</p>
        <p className="isl-sub">Your invitation is almost here</p>

      </div>

      <style>{`
        .isl{position:fixed;inset:0;z-index:9999;border:0;outline:0;box-shadow:none;display:flex;flex-direction:column;align-items:center;justify-content:center;
          background:#ffffff;border-radius:0;overflow:hidden;cursor:wait;color:${INK}}
        .isl-box{position:relative;display:flex;flex-direction:column;align-items:center;width:100%;max-width:360px;padding:72px 0}
        .isl-icons{display:flex;justify-content:space-between;width:86%;margin-bottom:8%}
        .isl-icons svg{width:13%;max-width:46px;height:auto;animation:isl-hop 1.5s ease-in-out infinite}
        .isl-bar{width:70%;height:16px;border:2px solid ${INK};border-radius:20px;background:#fff;overflow:hidden}
        .isl-bar div{height:100%;width:92%;border-radius:20px;
          background:repeating-linear-gradient(135deg,${PINK} 0 10px,${CREAM} 10px 20px);
          animation:isl-fill 8s cubic-bezier(.2,.7,.3,1) both}
        .isl p.isl-title{font-family:Caveat,cursive;font-weight:700;font-size:38px;line-height:1.1;margin:12px 0 4px}
        .isl p.isl-sub{font-size:13px;margin:0;padding:0 12px;text-align:center}
        .isl-deco{position:absolute;font-size:18px;animation:isl-twinkle 2s ease-in-out infinite}
        @keyframes isl-hop{0%,60%,100%{transform:translateY(0)}30%{transform:translateY(-8px)}}
        @keyframes isl-fill{from{width:8%}to{width:92%}}
        @keyframes isl-twinkle{50%{opacity:.3}}
        @media (prefers-reduced-motion:reduce){.isl *{animation:none!important}}
      `}</style>
    </div>
  );
}