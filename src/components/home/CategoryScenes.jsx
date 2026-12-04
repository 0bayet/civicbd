
const W = 320;
const H = 170;

function Cloud({ x, y, s = 1, tone = "#fff", opacity = 0.9 }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <g className="sc-drift" fill={tone} opacity={opacity}>
        <ellipse cx="0" cy="0" rx="20" ry="7" />
        <ellipse cx="12" cy="-5" rx="12" ry="7" />
        <ellipse cx="-11" cy="-4" rx="11" ry="6" />
      </g>
    </g>
  );
}

function Rain({ x0 = 20, x1 = 300, y = 40, count = 14, color = "#dbe9ff" }) {
  return (
    <g stroke={color} strokeWidth="1.6" strokeLinecap="round" opacity=".9">
      {Array.from({ length: count }, (_, i) => {
        const x = x0 + ((x1 - x0) / count) * i + (i % 3) * 5;
        return <path key={i} className="sc-fall" style={{ animationDelay: `${(i % 7) * 0.13}s` }} d={`M${x} ${y + (i % 4) * 6} l-3 9`} />;
      })}
    </g>
  );
}

function Stars({ list, color = "#fff" }) {
  return (
    <g fill={color}>
      {list.map(([x, y, r], i) => (
        <circle key={i} className="sc-twinkle" style={{ animationDelay: `${i * 0.35}s` }} cx={x} cy={y} r={r} />
      ))}
    </g>
  );
}

function Sparkle({ x, y, s = 1, delay = 0, color = "#fff" }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path className="sc-twinkle" style={{ animationDelay: `${delay}s` }} d="M0 -7 L2 -2 L7 0 L2 2 L0 7 L-2 2 L-7 0 L-2 -2Z" fill={color} />
    </g>
  );
}

function Grass({ y = 140, color = "#8fd18c", dark = "#6fb870" }) {
  return (
    <g>
      <rect y={y} width={W} height={H - y} fill={color} />
      <path d={`M0 ${y} q20 -8 40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 V${y + 8} H0Z`} fill={dark} opacity=".5" />
    </g>
  );
}

function Road({ y = 104, color = "#5f6a80", kerb = "#8d97ab", dashes = true }) {
  return (
    <g>
      <rect y={y} width={W} height={H - y} fill={color} />
      <rect y={y} width={W} height="6" fill={kerb} />
      {dashes &&
        [14, 100, 186, 272].map((x) => <rect key={x} x={x} y={y + 38} width="36" height="4" rx="2" fill="#fff" opacity=".9" />)}
    </g>
  );
}

function Skyline({ y = 104, color = "#bfd2ee", opacity = 1 }) {
  return (
    <g fill={color} opacity={opacity}>
      <rect x="6" y={y - 30} width="26" height="30" />
      <rect x="36" y={y - 46} width="22" height="46" />
      <rect x="62" y={y - 24} width="30" height="24" />
      <rect x="98" y={y - 38} width="20" height="38" />
      <rect x="196" y={y - 34} width="26" height="34" />
      <rect x="226" y={y - 52} width="22" height="52" />
      <rect x="252" y={y - 28} width="30" height="28" />
      <rect x="286" y={y - 40} width="30" height="40" />
    </g>
  );
}

function Cone({ x, y, s = 1 }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <g className="sc-wobble">
        <path d="M-9 0 L-4 -26 H4 L9 0Z" fill="#ff7a1a" />
        <rect x="-6" y="-17" width="12" height="4" fill="#fff" />
        <rect x="-12" y="0" width="24" height="4" rx="2" fill="#e55d00" />
      </g>
    </g>
  );
}

function Tree({ x, y, s = 1, leaf = "#4fae6a", trunk = "#7a5436" }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <rect x="-4" y="-34" width="8" height="36" rx="3" fill={trunk} />
      <g className="sc-sway">
        <circle cx="0" cy="-46" r="22" fill={leaf} />
        <circle cx="-14" cy="-36" r="14" fill={leaf} />
        <circle cx="14" cy="-37" r="14" fill={leaf} />
      </g>
    </g>
  );
}

function Lamp({ x, y = 150, h = 90, glow = true, glowId, tilt = 0, delay = 0 }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect x="-2.5" y={-h} width="5" height={h} rx="2" fill="#3a4666" />
      <rect x="-9" y="-2" width="18" height="4" rx="2" fill="#2b3552" />
      <g transform={`rotate(${tilt} 0 ${-h})`}>
        <path d={`M0 ${-h} h16`} stroke="#3a4666" strokeWidth="4" strokeLinecap="round" />
        <rect x="10" y={-h} width="16" height="7" rx="3" fill="#2b3552" />
        {glow && (
          <g className="sc-pulse" style={{ animationDelay: `${delay}s` }}>
            <path d={`M12 ${-h + 7} L-8 ${-h + 70} H46 L24 ${-h + 7}Z`} fill={`url(#${glowId})`} />
            <ellipse cx="18" cy={-h + 8} rx="8" ry="3.5" fill="#ffe9a3" />
          </g>
        )}
      </g>
    </g>
  );
}

function GlowDef({ id }) {
  return (
    <defs>
      <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#ffe9a3" stopOpacity=".85" />
        <stop offset="1" stopColor="#ffe9a3" stopOpacity="0" />
      </linearGradient>
    </defs>
  );
}

const roads = [
  () => (
    <>
      <rect width={W} height={H} fill="#d9e8ff" />
      <circle cx="262" cy="34" r="16" fill="#ffd36b" />
      <Cloud x={70} y={36} />
      <Skyline />
      <Road />
      <ellipse cx="165" cy="130" rx="40" ry="11" fill="#363d4f" />
      <ellipse cx="165" cy="128" rx="31" ry="7.5" fill="#1f2532" />
      <path d="M126 126 l-12 -4 M204 131 l13 -3 M168 118 l-2 -9" stroke="#363d4f" strokeWidth="2.2" strokeLinecap="round" />
      <Cone x={230} y={134} />
    </>
  ),
  () => (
    <>
      <rect width={W} height={H} fill="#ffe9c9" />
      <circle cx="60" cy="36" r="15" fill="#ffc15a" />
      <Cloud x={200} y={32} s={0.9} />
      <Skyline color="#f0cfa0" />
      <Road color="#6a6f80" />
      <g>
        <rect x="92" y="108" width="5" height="30" rx="2" fill="#4b5166" />
        <rect x="190" y="108" width="5" height="30" rx="2" fill="#4b5166" />
        {Array.from({ length: 8 }, (_, i) => (
          <rect key={i} x={94 + i * 12.5} y="112" width="12.5" height="14" fill={i % 2 ? "#ffffff" : "#e5392f"} />
        ))}
        <rect x="94" y="112" width="100" height="14" fill="none" stroke="#4b5166" strokeWidth="1.5" />
      </g>
      <g transform="translate(248 104)">
        <rect x="-2" y="0" width="4" height="30" fill="#4b5166" />
        <path d="M0 -34 L22 2 H-22Z" fill="#ffc400" stroke="#4b5166" strokeWidth="2" strokeLinejoin="round" />
        <rect x="-1.8" y="-22" width="3.6" height="14" rx="1.5" fill="#4b5166" />
        <circle cx="0" cy="-3" r="2.3" fill="#4b5166" />
      </g>
      {[0, 1, 2].map((i) => (
        <circle key={i} className="sc-rise" style={{ animationDelay: `${i * 0.6}s` }} cx={120 + i * 22} cy="108" r={5 - i} fill="#fff" opacity=".7" />
      ))}
    </>
  ),
  () => (
    <>
      <rect width={W} height={H} fill="#cfe4ff" />
      <Cloud x={230} y={30} />
      <Cloud x={90} y={46} s={0.7} />
      <Skyline color="#b6cbea" />
      <Road />
      <ellipse cx="96" cy="140" rx="30" ry="8" fill="#363d4f" />
      <ellipse cx="96" cy="138.5" rx="23" ry="5.5" fill="#1f2532" />
      <g className="sc-drive">
        <g className="sc-bob" transform="translate(0 112)">
          <path d="M2 18 V10 Q2 6 7 6 H14 L22 -3 H42 L50 6 H56 Q61 6 61 10 V18Z" fill="#e5392f" />
          <path d="M20 5 L25 -1 H33 V5Z M36 5 V-1 H41 L46 5Z" fill="#cfe9ff" />
          <circle cx="16" cy="19" r="6.5" fill="#2b3040" />
          <circle cx="16" cy="19" r="2.5" fill="#aab2c4" />
          <circle cx="47" cy="19" r="6.5" fill="#2b3040" />
          <circle cx="47" cy="19" r="2.5" fill="#aab2c4" />
          <rect x="57" y="9" width="4" height="4" rx="1" fill="#ffe37a" />
        </g>
      </g>
    </>
  ),
];

const waste = [
  () => (
    <>
      <rect width={W} height={H} fill="#e3f4e6" />
      <rect y="40" width={W} height="90" fill="#d3ead8" />
      <rect y="128" width={W} height="42" fill="#b9d2bd" />
      <g>
        <path d="M122 84 H198 L190 142 H130Z" fill="#2f8f5b" />
        <rect x="136" y="92" width="6" height="42" rx="3" fill="#25774b" />
        <rect x="157" y="92" width="6" height="42" rx="3" fill="#25774b" />
        <rect x="178" y="92" width="6" height="42" rx="3" fill="#25774b" />
        <g transform="rotate(-18 190 80)">
          <rect x="116" y="74" width="88" height="10" rx="5" fill="#3aa86d" />
        </g>
        <circle cx="146" cy="78" r="12" fill="#3b4a42" />
        <circle cx="168" cy="72" r="13" fill="#f0b840" />
        <circle cx="184" cy="82" r="10" fill="#5aa0e8" />
        <path d="M120 142 q-14 -4 -22 4 q10 6 24 0Z" fill="#8a6a4a" />
        <rect x="206" y="136" width="22" height="7" rx="3.5" fill="#5aa0e8" transform="rotate(-14 217 140)" />
        <path d="M96 150 h20 l-4 -8 h-12Z" fill="#fff" stroke="#c9d5cc" />
      </g>
      <g className="sc-orbit" style={{ transformOrigin: "160px 70px" }} fill="#3b4a42">
        <circle cx="196" cy="58" r="2.4" />
        <circle cx="126" cy="66" r="2.4" />
        <circle cx="170" cy="40" r="2.4" />
      </g>
    </>
  ),
  () => (
    <>
      <rect width={W} height={H} fill="#edf7ee" />
      <Cloud x={70} y={34} s={0.9} />
      <Cloud x={250} y={44} s={0.7} />
      <rect y="124" width={W} height="46" fill="#bcd3c0" />
      <g>
        <ellipse cx="160" cy="138" rx="86" ry="12" fill="#a4bfa9" />
        <ellipse cx="130" cy="118" rx="38" ry="28" fill="#39463f" />
        <ellipse cx="184" cy="120" rx="34" ry="26" fill="#566a5e" />
        <ellipse cx="158" cy="96" rx="30" ry="24" fill="#4a5d52" />
        <ellipse cx="112" cy="132" rx="20" ry="13" fill="#7ab87d" />
        <ellipse cx="212" cy="132" rx="18" ry="12" fill="#e3a63b" />
        <path d="M148 76 q10 -10 18 0" stroke="#39463f" strokeWidth="3" fill="none" strokeLinecap="round" />
        <rect x="170" y="100" width="8" height="18" rx="3" fill="#7fc3f0" transform="rotate(20 174 109)" />
        <rect x="122" y="104" width="8" height="18" rx="3" fill="#9be08a" transform="rotate(-24 126 113)" />
      </g>
      <g stroke="#7aa085" strokeWidth="2.4" fill="none" strokeLinecap="round">
        {[110, 160, 212].map((x, i) => (
          <path key={x} className="sc-rise" style={{ animationDelay: `${i * 0.55}s` }} d={`M${x} 82 q-5 -7 0 -13 t0 -13`} />
        ))}
      </g>
    </>
  ),
  () => (
    <>
      <rect width={W} height={H} fill="#dcf5e3" />
      <circle cx="262" cy="34" r="15" fill="#ffe08a" />
      <Cloud x={80} y={36} />
      <Grass y={132} color="#9bdc98" dark="#78c47a" />
      <Tree x={60} y={140} s={0.8} />
      <Tree x={270} y={140} s={0.7} leaf="#5cc07a" />
      <g>
        <path d="M128 70 H192 L186 138 H134Z" fill="#2f8f5b" />
        <rect x="122" y="62" width="76" height="11" rx="5" fill="#37a366" />
        <g className="sc-spin" style={{ transformOrigin: "160px 104px" }}>
          <path d="M172 96 A14 14 0 1 0 169 117" fill="none" stroke="#fff" strokeWidth="4.5" strokeLinecap="round" />
          <path d="M178 90 L175 103 L163 98Z" fill="#fff" />
        </g>
      </g>
      <Sparkle x={104} y={78} delay={0} />
      <Sparkle x={222} y={92} s={0.8} delay={0.5} />
      <Sparkle x={196} y={50} s={0.6} delay={1} />
    </>
  ),
];

const drainage = [
  () => (
    <>
      <rect width={W} height={H} fill="#9fb4d4" />
      <Cloud x={70} y={26} s={1.3} tone="#6f82a6" opacity={1} />
      <Cloud x={190} y={20} s={1.5} tone="#7a8db0" opacity={1} />
      <Cloud x={270} y={34} s={1.1} tone="#6f82a6" opacity={1} />
      <Skyline color="#8197bb" y={112} />
      <rect y="108" width={W} height="62" fill="#7e8aa0" />
      <rect y="124" width={W} height="46" fill="#5d9be6" />
      <g fill="none" stroke="#cfe3ff" strokeWidth="2">
        {[70, 160, 250].map((x, i) => (
          <ellipse key={x} className="sc-ripple" style={{ animationDelay: `${i * 0.5}s` }} cx={x} cy={146 + (i % 2) * 8} rx="16" ry="4" />
        ))}
      </g>
      <Rain y={44} />
    </>
  ),
  () => (
    <>
      <rect width={W} height={H} fill="#e3ecfb" />
      <Cloud x={240} y={30} s={0.9} />
      <rect y="96" width={W} height="74" fill="#8b95a9" />
      <rect y="96" width={W} height="6" fill="#b4bccb" />
      <ellipse cx="160" cy="138" rx="120" ry="22" fill="#6fa8ea" opacity=".85" />
      <rect x="110" y="122" width="100" height="30" rx="4" fill="#3c4558" />
      {[0, 1, 2, 3, 4, 5, 6].map((i) => (
        <rect key={i} x={118 + i * 13} y="125" width="6" height="24" rx="2" fill="#6b768d" />
      ))}
      <rect x="128" y="127" width="22" height="9" rx="3" fill="#e5a93a" transform="rotate(-10 139 131)" />
      <rect x="172" y="132" width="26" height="8" rx="3" fill="#5aa0e8" transform="rotate(8 185 136)" />
      {[0, 1, 2, 3].map((i) => (
        <circle key={i} className="sc-rise" style={{ animationDelay: `${i * 0.45}s` }} cx={128 + i * 20} cy="120" r={3 + (i % 2)} fill="#cfe5ff" />
      ))}
    </>
  ),
  () => (
    <>
      <rect width={W} height={H} fill="#b9c9e6" />
      <Cloud x={80} y={30} s={1.2} tone="#8da0c4" opacity={1} />
      <Cloud x={230} y={26} s={1.3} tone="#8da0c4" opacity={1} />
      <rect y="128" width={W} height="42" fill="#8794ad" />
      <ellipse cx="160" cy="146" rx="84" ry="14" fill="#6fa8ea" />
      <g fill="none" stroke="#e1eeff" strokeWidth="2">
        {[0, 1, 2].map((i) => (
          <ellipse key={i} className="sc-ripple" style={{ animationDelay: `${i * 0.6}s` }} cx="160" cy="146" rx="26" ry="6" />
        ))}
      </g>
      <g className="sc-bob">
        <path d="M110 84 Q160 30 210 84 Q197 76 185 84 Q172 76 160 84 Q148 76 135 84 Q122 76 110 84Z" fill="#e5392f" />
        <path d="M160 42 V112 q0 8 -8 8" fill="none" stroke="#3a4666" strokeWidth="3.5" strokeLinecap="round" />
        <path d="M160 52 L137 84 M160 52 L183 84" stroke="#b92a22" strokeWidth="1.5" />
      </g>
      <Rain y={20} x0={30} x1={290} color="#eaf2ff" count={16} />
    </>
  ),
];

const streetlight = [
  () => (
    <>
      <defs>
        <linearGradient id="sl1-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1a2457" />
          <stop offset="1" stopColor="#34479a" />
        </linearGradient>
      </defs>
      <GlowDef id="sl1-glow" />
      <rect width={W} height={H} fill="url(#sl1-sky)" />
      <Stars list={[[40, 24, 1.6], [92, 46, 1.2], [140, 20, 1.8], [236, 30, 1.4], [286, 58, 1.6], [200, 66, 1.1], [24, 70, 1.2]]} />
      <circle cx="270" cy="34" r="13" fill="#fff4c2" />
      <circle cx="275" cy="31" r="12" fill="#2c3b86" opacity=".9" />
      <Skyline color="#27367c" y={130} />
      <rect y="130" width={W} height="40" fill="#222c5e" />
      <Lamp x={124} glowId="sl1-glow" h={96} />
      <circle className="sc-moth" cx="150" cy="62" r="2" fill="#fff" />
      <circle className="sc-moth" style={{ animationDelay: ".6s" }} cx="136" cy="70" r="1.6" fill="#fff" />
    </>
  ),
  () => (
    <>
      <GlowDef id="sl2-glow" />
      <rect width={W} height={H} fill="#1b2350" />
      <Stars list={[[52, 30, 1.4], [110, 52, 1.6], [220, 26, 1.5], [270, 62, 1.3], [30, 80, 1.2]]} />
      <circle cx="60" cy="40" r="12" fill="#e9eeff" opacity=".9" />
      <Skyline color="#2a356e" y={132} />
      <rect y="132" width={W} height="38" fill="#161d46" />
      <g transform="translate(150 150)">
        <rect x="-3" y="-92" width="6" height="92" rx="2" fill="#7f8fc4" />
        <rect x="-10" y="-2" width="20" height="4" rx="2" fill="#6272a8" />
        <g transform="rotate(28 0 -92)">
          <path d="M0 -92 h16" stroke="#7f8fc4" strokeWidth="4.5" strokeLinecap="round" />
          <rect x="10" y="-92" width="16" height="8" rx="3" fill="#6272a8" />
          <g className="sc-flicker">
            <ellipse cx="18" cy="-84" rx="8" ry="3.5" fill="#ffe9a3" />
            <path d="M12 -84 L-6 -20 H42 L24 -84Z" fill="url(#sl2-glow)" opacity=".7" />
          </g>
        </g>
        <g className="sc-flicker" stroke="#ffe9a3" strokeWidth="2" strokeLinecap="round">
          <path d="M44 -66 l8 -6 M50 -58 l10 2 M40 -52 l6 8" />
        </g>
      </g>
    </>
  ),
  () => (
    <>
      <defs>
        <linearGradient id="sl3-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2a2f73" />
          <stop offset="1" stopColor="#6a5bb0" />
        </linearGradient>
      </defs>
      <GlowDef id="sl3-glow" />
      <rect width={W} height={H} fill="url(#sl3-sky)" />
      <circle cx="60" cy="40" r="17" fill="#fff6cf" />
      <Stars list={[[120, 24, 1.4], [200, 40, 1.2], [260, 22, 1.6], [290, 60, 1.1]]} />
      <Skyline color="#3c3f8a" y={122} />
      <rect y="122" width={W} height="48" fill="#2a2d68" />
      <rect y="122" width={W} height="4" fill="#4a4d92" />
      <Lamp x={70} h={70} glowId="sl3-glow" delay={0} />
      <Lamp x={160} h={62} glowId="sl3-glow" delay={0.5} />
      <Lamp x={246} h={54} glowId="sl3-glow" delay={1} />
    </>
  ),
];

const infrastructure = [
  () => (
    <>
      <rect width={W} height={H} fill="#ffe6ec" />
      <circle cx="268" cy="34" r="15" fill="#ffd3a0" />
      <Cloud x={92} y={34} />
      <Grass y={120} color="#a7dc9d" dark="#86c47f" />
      <Tree x={60} y={128} s={0.95} />
      <g>
        <rect x="118" y="100" width="92" height="9" rx="3" fill="#a86f43" />
        <rect x="118" y="112" width="60" height="9" rx="3" fill="#a86f43" />
        <g className="sc-bob">
          <rect x="182" y="116" width="36" height="8" rx="3" fill="#a86f43" transform="rotate(26 200 120)" />
        </g>
        <rect x="124" y="121" width="7" height="24" rx="2" fill="#4b5166" />
        <rect x="196" y="121" width="7" height="24" rx="2" fill="#4b5166" />
        <rect x="118" y="84" width="92" height="7" rx="3" fill="#a86f43" />
        <rect x="124" y="84" width="6" height="22" fill="#4b5166" />
        <rect x="198" y="84" width="6" height="22" fill="#4b5166" />
      </g>
    </>
  ),
  () => (
    <>
      <rect width={W} height={H} fill="#fbe0e8" />
      <Cloud x={230} y={30} s={0.9} />
      <Skyline color="#efc3d0" y={112} />
      <rect y="110" width={W} height="60" fill="#9aa3b8" />
      <rect y="110" width={W} height="6" fill="#c3cad9" />
      <g fill="#4b5166">
        {[16, 56, 96, 224, 264, 300].map((x) => (
          <rect key={x} x={x} y="76" width="6" height="40" rx="2" />
        ))}
        <rect x="10" y="84" width="104" height="5" rx="2" />
        <rect x="10" y="100" width="104" height="5" rx="2" />
        <rect x="218" y="84" width="96" height="5" rx="2" />
        <rect x="218" y="100" width="96" height="5" rx="2" />
      </g>
      <g className="sc-sway" style={{ transformOrigin: "160px 96px" }}>
        <path d="M110 92 Q160 108 214 92" fill="none" stroke="#ffc400" strokeWidth="7" />
        <path d="M110 92 Q160 108 214 92" fill="none" stroke="#2b3040" strokeWidth="7" strokeDasharray="7 9" />
      </g>
    </>
  ),
  () => (
    <>
      <rect width={W} height={H} fill="#e4e8ff" />
      <circle cx="56" cy="34" r="15" fill="#ffe08a" />
      <Cloud x={220} y={32} />
      <Skyline color="#c9d0f0" y={104} />
      <rect y="104" width={W} height="66" fill="#7fb2ec" />
      <g className="sc-wave" fill="none" stroke="#bcdaff" strokeWidth="2.2" strokeLinecap="round">
        <path d="M-40 128 q10 -6 20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0" />
        <path d="M-30 148 q10 -6 20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0" />
      </g>
      <rect y="96" width="64" height="14" fill="#8f9ab8" />
      <rect x="256" y="96" width="64" height="14" fill="#8f9ab8" />
      <path d="M56 96 Q160 52 264 96 V106 Q160 64 56 106Z" fill="#5a6684" />
      <g stroke="#3f4a66" strokeWidth="3" strokeLinecap="round">
        <path d="M70 90 V70 M100 80 V58 M130 72 V48 M160 70 V44 M190 72 V48 M220 80 V58 M250 90 V70" />
        <path d="M66 70 Q160 24 254 70" fill="none" />
      </g>
    </>
  ),
];

const water = [
  () => (
    <>
      <rect width={W} height={H} fill="#d6eefb" />
      <Cloud x={250} y={34} s={0.9} />
      <rect y="136" width={W} height="34" fill="#a9cfe2" />
      <g>
        <rect x="0" y="44" width="150" height="14" rx="4" fill="#6b7a99" />
        <rect x="128" y="44" width="14" height="30" rx="4" fill="#6b7a99" />
        <path d="M128 70 H168 Q176 70 176 78 V84" fill="none" stroke="#6b7a99" strokeWidth="10" strokeLinecap="round" />
        <rect x="166" y="82" width="20" height="9" rx="3" fill="#4b5873" />
      </g>
      {[0, 1, 2].map((i) => (
        <path key={i} className="sc-drip" style={{ animationDelay: `${i * 0.45}s` }} d="M176 98 q-5 8 0 12 q5 -4 0 -12Z" fill="#3f8fe0" />
      ))}
      <g>
        <path d="M148 104 H204 L198 142 H154Z" fill="#e5a93a" />
        <rect x="144" y="100" width="64" height="7" rx="3" fill="#cf921f" />
        <ellipse className="sc-ripple" cx="176" cy="116" rx="12" ry="3" fill="none" stroke="#bfe0ff" strokeWidth="2" />
        <path d="M156 112 H198 L196 124 H158Z" fill="#6fb2f0" opacity=".9" />
      </g>
    </>
  ),
  () => (
    <>
      <rect width={W} height={H} fill="#dcf0fb" />
      <circle cx="40" cy="36" r="14" fill="#ffe08a" />
      <Cloud x={220} y={32} />
      <rect y="132" width={W} height="38" fill="#b6d4e4" />
      <ellipse cx="190" cy="148" rx="46" ry="8" fill="#6fa8ea" />
      <rect x="0" y="70" width="320" height="16" fill="#6b7a99" />
      <rect x="0" y="70" width="320" height="4" fill="#8794b3" />
      <rect x="150" y="64" width="18" height="28" rx="3" fill="#4b5873" />
      <path className="sc-pulse" d="M164 88 Q184 94 192 146" fill="none" stroke="#6fb2f0" strokeWidth="5" strokeLinecap="round" opacity=".75" />
      <path className="sc-pulse" style={{ animationDelay: ".4s" }} d="M156 88 Q150 108 128 146" fill="none" stroke="#6fb2f0" strokeWidth="5" strokeLinecap="round" opacity=".75" />
      <g fill="#3f8fe0">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <circle key={i} className="sc-spray" style={{ animationDelay: `${i * 0.16}s` }} cx={162 + i * 4} cy="90" r={3.6 - (i % 3) * 0.6} />
        ))}
      </g>
    </>
  ),
  () => (
    <>
      <defs>
        <clipPath id="wt-clip">
          <rect x="120" y="46" width="80" height="54" rx="10" />
        </clipPath>
      </defs>
      <rect width={W} height={H} fill="#d4ecfb" />
      <Cloud x={64} y={34} />
      <Cloud x={262} y={46} s={0.8} />
      <Grass y={140} color="#a8dcb0" dark="#86c48f" />
      <g stroke="#6b7a99" strokeWidth="5" strokeLinecap="round">
        <path d="M130 100 L118 146 M190 100 L202 146 M160 100 V146" />
        <path d="M124 124 H196" strokeWidth="3" />
      </g>
      <rect x="120" y="46" width="80" height="54" rx="10" fill="#e8f3fa" stroke="#6b7a99" strokeWidth="4" />
      <g clipPath="url(#wt-clip)">
        <g className="sc-wave" fill="#4a9be8">
          <path d="M100 70 q10 -7 20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 V100 H100Z" />
        </g>
      </g>
      <path className="sc-bounce" d="M160 54 q-8 12 0 18 q8 -6 0 -18Z" fill="#fff" opacity=".9" />
    </>
  ),
];

const other = [
  () => (
    <>
      <rect width={W} height={H} fill="#e7ebf8" />
      <Skyline color="#d3d9ee" y={140} />
      <rect y="140" width={W} height="30" fill="#c5cce4" />
      <g className="sc-bounce">
        <path d="M100 40 H220 Q236 40 236 56 V96 Q236 112 220 112 H168 L146 134 L148 112 H116 Q100 112 100 96 V56 Q100 40 116 40Z" fill="#fff" stroke="#8f9bc4" strokeWidth="3" strokeLinejoin="round" />
        <path d="M150 62 q0 -10 10 -10 q10 0 10 9 q0 6 -6 10 q-4 3 -4 8" fill="none" stroke="#5b6ccf" strokeWidth="6" strokeLinecap="round" />
        <circle cx="160" cy="93" r="3.8" fill="#5b6ccf" />
      </g>
    </>
  ),
  () => (
    <>
      <rect width={W} height={H} fill="#e5ebf8" />
      <g fill="#cfd8ee">
        {[0, 1, 2, 3, 4].map((c) => [0, 1, 2].map((r) => <rect key={`${c}${r}`} x={22 + c * 58} y={24 + r * 46} width="46" height="34" rx="6" />))}
      </g>
      <path d="M14 68 H306 M14 114 H306 M76 14 V156 M190 14 V156" stroke="#fff" strokeWidth="5" />
      <g className="sc-scan">
        <circle cx="140" cy="86" r="30" fill="#fff" fillOpacity=".55" stroke="#4b5ecf" strokeWidth="7" />
        <path d="M162 108 L192 138" stroke="#4b5ecf" strokeWidth="10" strokeLinecap="round" />
        <circle cx="140" cy="86" r="6" fill="#e5392f" />
      </g>
    </>
  ),
  () => (
    <>
      <rect width={W} height={H} fill="#ebe9fa" />
      <Cloud x={80} y={34} />
      <Cloud x={250} y={40} s={0.8} />
      <g transform="translate(92 54)">
        <path d="M0 34 H22 L70 4 V84 L22 54 H0Z" fill="#5b6ccf" />
        <rect x="-6" y="30" width="14" height="28" rx="5" fill="#3a47a8" />
        <rect x="22" y="56" width="16" height="30" rx="5" fill="#3a47a8" transform="rotate(14 30 70)" />
        <rect x="70" y="2" width="10" height="84" rx="5" fill="#8b97e8" />
      </g>
      <g fill="none" stroke="#5b6ccf" strokeWidth="4" strokeLinecap="round">
        {[0, 1, 2].map((i) => (
          <path key={i} className="sc-sound" style={{ animationDelay: `${i * 0.5}s`, transformOrigin: "184px 98px" }} d="M196 74 q22 24 0 48" />
        ))}
      </g>
    </>
  ),
];

export const SCENES = { roads, waste, drainage, streetlight, infrastructure, water, other };

export function Scene({ category, index }) {
  const list = SCENES[category] ?? [];
  const Draw = list[index % Math.max(list.length, 1)];
  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      {Draw ? <Draw /> : null}
    </svg>
  );
}
