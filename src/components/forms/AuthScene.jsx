export default function AuthScene({ className = "" }) {
  return (
    <div className={`scene ${className}`} aria-hidden="true">
      <svg viewBox="0 0 480 260" role="presentation" focusable="false">
        <rect className="scene-sky" x="0" y="0" width="480" height="260" />
        <g className="scene-sun">
          <circle cx="425" cy="46" r="20" fill="#f2b632" />
          <g className="scene-rays" stroke="#f2b632" strokeWidth="3" strokeLinecap="round">
            <path d="M425 12v-8M425 80v8M391 46h-8M459 46h8M401 22l-6-6M449 70l6 6M449 22l6-6M401 70l-6 6" />
          </g>
        </g>
        <g className="scene-cloud scene-cloud--a" fill="#ffffff">
          <ellipse cx="90" cy="48" rx="26" ry="11" />
          <ellipse cx="108" cy="42" rx="18" ry="11" />
          <ellipse cx="72" cy="43" rx="14" ry="9" />
        </g>
        <g className="scene-cloud scene-cloud--b" fill="#ffffff">
          <ellipse cx="270" cy="30" rx="22" ry="9" />
          <ellipse cx="286" cy="25" rx="14" ry="9" />
        </g>

        <rect className="scene-grass" x="0" y="196" width="480" height="64" />
        <rect className="scene-road" x="170" y="196" width="150" height="26" />
        <path d="M178 209h18M212 209h18M246 209h18M280 209h18" stroke="#f2b632" strokeWidth="2.5" strokeLinecap="round" />
        <rect className="scene-soil" x="0" y="222" width="480" height="38" />

        <g className="scene-plant">
          <ellipse cx="86" cy="198" rx="30" ry="7" fill="#6b4a2b" />
          <g className="scene-tree">
            <rect x="83" y="150" width="6" height="48" rx="2" fill="#7a5230" />
            <g className="scene-crown">
              <circle cx="86" cy="140" r="20" fill="#2f9e5f" />
              <circle cx="72" cy="150" r="13" fill="#38b06a" />
              <circle cx="100" cy="150" r="13" fill="#38b06a" />
            </g>
          </g>
          <g className="scene-person">
            <circle cx="36" cy="150" r="8" fill="#e8b48a" />
            <path d="M28 146a8 8 0 0 1 16 0z" fill="#f2b632" />
            <rect x="29" y="158" width="14" height="26" rx="5" fill="#2358d6" />
            <rect x="30" y="184" width="5" height="14" fill="#12213f" />
            <rect x="38" y="184" width="5" height="14" fill="#12213f" />
            <g className="scene-can">
              <path d="M42 166h14l3-8h5" stroke="#12213f" strokeWidth="3" fill="none" strokeLinecap="round" />
              <rect x="50" y="162" width="16" height="12" rx="2" fill="#7e8aa8" />
            </g>
          </g>
          <g className="scene-drops" fill="#6aa8ff">
            <circle className="scene-drop scene-drop--1" cx="72" cy="168" r="2.2" />
            <circle className="scene-drop scene-drop--2" cx="76" cy="168" r="2.2" />
            <circle className="scene-drop scene-drop--3" cx="80" cy="168" r="2.2" />
          </g>
        </g>

        <g className="scene-road-work">
          <ellipse className="scene-pothole" cx="245" cy="214" rx="20" ry="5" fill="#1b2333" />
          <ellipse className="scene-patch" cx="245" cy="212" rx="22" ry="6" fill="#4b556b" />
          <g className="scene-worker">
            <circle cx="205" cy="160" r="8" fill="#e8b48a" />
            <path d="M197 156a8 8 0 0 1 16 0z" fill="#f2b632" />
            <rect x="198" y="168" width="14" height="26" rx="5" fill="#e4572e" />
            <rect x="199" y="194" width="5" height="12" fill="#12213f" />
            <rect x="207" y="194" width="5" height="12" fill="#12213f" />
            <g className="scene-shovel">
              <rect x="213" y="156" width="3" height="46" fill="#7a5230" />
              <path d="M209 202h11l-2 9h-7z" fill="#7e8aa8" />
            </g>
          </g>
          <g className="scene-roller">
            <rect x="262" y="188" width="30" height="12" rx="3" fill="#f2b632" />
            <rect x="268" y="176" width="14" height="12" rx="2" fill="#e4572e" />
            <circle cx="268" cy="205" r="8" fill="#55627f" />
            <circle cx="288" cy="205" r="8" fill="#55627f" />
          </g>
          <path d="M310 196l-6 0 3-18 3 18zM304 196h12" fill="#e4572e" stroke="#e4572e" strokeWidth="2" />
        </g>

        <g className="scene-pipe-work">
          <rect x="330" y="234" width="150" height="14" fill="#7e8aa8" />
          <rect x="330" y="236" width="150" height="3" fill="#a9b3cc" />
          <rect x="338" y="231" width="6" height="20" fill="#55627f" />
          <rect x="466" y="231" width="6" height="20" fill="#55627f" />
          <g className="scene-leak" fill="#6aa8ff">
            <circle className="scene-spurt scene-spurt--1" cx="400" cy="232" r="2.6" />
            <circle className="scene-spurt scene-spurt--2" cx="404" cy="232" r="2.6" />
            <circle className="scene-spurt scene-spurt--3" cx="396" cy="232" r="2.6" />
            <ellipse className="scene-puddle" cx="400" cy="222" rx="18" ry="3" />
          </g>
          <g className="scene-clamp">
            <rect x="390" y="229" width="22" height="22" rx="3" fill="#2358d6" />
            <circle cx="395" cy="240" r="2" fill="#ffffff" />
            <circle cx="407" cy="240" r="2" fill="#ffffff" />
          </g>
          <g className="scene-fixer">
            <circle cx="440" cy="176" r="8" fill="#e8b48a" />
            <path d="M432 172a8 8 0 0 1 16 0z" fill="#f2b632" />
            <rect x="433" y="184" width="14" height="26" rx="5" fill="#2f9e5f" />
            <rect x="434" y="210" width="5" height="22" fill="#12213f" />
            <rect x="442" y="210" width="5" height="22" fill="#12213f" />
            <g className="scene-wrench">
              <path d="M432 194l-24 22" stroke="#55627f" strokeWidth="4" strokeLinecap="round" />
              <circle cx="406" cy="218" r="5" fill="none" stroke="#55627f" strokeWidth="3" />
            </g>
          </g>
        </g>
      </svg>
      <p className="scene__caption">Plant. Repair. Fix. Together.</p>
    </div>
  );
}
