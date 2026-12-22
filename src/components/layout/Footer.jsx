import { useState } from "react";
import { Link } from "react-router-dom";
import {
  CirclePlus,
  Facebook,
  Github,
  Home,
  LayoutDashboard,
  Linkedin,
  LogIn,
  Mail,
  MapPinned, BarChart3,
  Search,
  ShieldCheck,
  UserPlus,
  Users,
  Youtube,
} from "lucide-react";
import { validateEmail } from "@/lib/validators";
import { DIVISION_OUTLINES, MAP_SIZE } from "@/data/divisionMap";

const COLUMNS = [
  {
    title: "Quick Links",
    links: [
      { href: "/", label: "Home", icon: Home },
      { href: "/report", label: "Report an issue", icon: CirclePlus },
      { href: "/issues", label: "Track status", icon: Search },
      { href: "/map", label: "Live map", icon: MapPinned },
      { href: "/stats", label: "Statistics", icon: BarChart3 },
      { href: "/dashboard", label: "My dashboard", icon: LayoutDashboard },
    ],
  },
  {
    title: "About CivicBD",
    links: [
      { href: "/about", label: "About the project", icon: Users },
      { href: "/privacy", label: "Privacy policy", icon: ShieldCheck },
      { href: "/login", label: "Log in", icon: LogIn },
      { href: "/register", label: "Register", icon: UserPlus },
    ],
  },
];

function XIcon({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}

const SOCIALS = [
  { label: "Facebook", href: "https://facebook.com", icon: Facebook },
  { label: "YouTube", href: "https://youtube.com", icon: Youtube },
  { label: "X", href: "https://x.com", icon: XIcon },
  { label: "LinkedIn", href: "https://linkedin.com", icon: Linkedin },
  { label: "GitHub", href: "https://github.com", icon: Github },
];

function Skyline() {
  return (
    <svg className="site-footer__skyline" viewBox="0 0 1440 150" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false">
      <g fill="currentColor">
        <rect x="40" y="96" width="34" height="54" />
        <rect x="82" y="72" width="28" height="78" />
        <rect x="118" y="104" width="40" height="46" />
        <rect x="170" y="86" width="26" height="64" />
        <path d="M590 150 L640 70 L660 70 L680 40 L700 70 L720 70 L770 150 Z" />
        <path d="M670 40 L680 8 L690 40 Z" />
        <rect x="1040" y="92" width="30" height="58" />
        <rect x="1078" y="62" width="34" height="88" />
        <rect x="1120" y="100" width="26" height="50" />
        <rect x="1210" y="78" width="38" height="72" />
        <rect x="1256" y="108" width="30" height="42" />
        <rect x="1330" y="68" width="30" height="82" />
        <rect x="1368" y="96" width="44" height="54" />
        {[240, 330, 520, 850, 960, 1170].map((x, i) => (
          <g key={x} transform={`translate(${x} ${i % 2 ? 6 : 0})`}>
            <path d="M0 150 C2 120 -2 100 4 78 L8 78 C4 100 8 122 8 150 Z" />
            <ellipse cx="-14" cy="76" rx="18" ry="5" transform="rotate(-24 -14 76)" />
            <ellipse cx="26" cy="76" rx="18" ry="5" transform="rotate(24 26 76)" />
            <ellipse cx="-6" cy="68" rx="16" ry="5" transform="rotate(-62 -6 68)" />
            <ellipse cx="18" cy="68" rx="16" ry="5" transform="rotate(62 18 68)" />
            <ellipse cx="6" cy="64" rx="5" ry="15" />
          </g>
        ))}
        <rect x="0" y="140" width="1440" height="10" />
      </g>
    </svg>
  );
}

function BangladeshMark() {
  return (
    <svg className="site-footer__flagmap" viewBox={`0 0 ${MAP_SIZE.width} ${MAP_SIZE.height}`} aria-hidden="true" focusable="false">
      {Object.entries(DIVISION_OUTLINES).map(([id, d]) => (
        <path key={id} d={d} fill="currentColor" />
      ))}
    </svg>
  );
}

function Newsletter() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  function handleSubmit(event) {
    event.preventDefault();
    const message = validateEmail(email);
    setError(message);
    setDone(!message);
    if (!message) setEmail("");
  }

  return (
    <form className="footer-news" onSubmit={handleSubmit} noValidate>
      <label htmlFor="footer-email" className="visually-hidden">
        Email address
      </label>
      <div className={error ? "footer-news__field has-error" : "footer-news__field"}>
        <Mail size={18} aria-hidden="true" />
        <input
          id="footer-email"
          type="email"
          name="email"
          autoComplete="email"
          placeholder="Your email address"
          value={email}
          onChange={(event) => {
            setEmail(event.target.value);
            setError("");
            setDone(false);
          }}
          aria-invalid={error ? "true" : undefined}
          aria-describedby="footer-email-note"
        />
        <button type="submit">Subscribe</button>
      </div>
      <p id="footer-email-note" className={error ? "footer-news__note is-error" : "footer-news__note"} role="status">
        {error || (done ? "Thanks! We will keep you posted." : "No spam. Unsubscribe any time.")}
      </p>
    </form>
  );
}

export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="site-footer__main">
        <Skyline />
      <div className="container site-footer__grid">
        <div className="site-footer__about">
          <Link to="/" className="site-footer__brand" aria-label="CivicBD, home">
            <img src="/logo-mark.png" alt="" width={56} height={56} />
            <span className="site-footer__wordmark">
              <span className="site-footer__name">
                Civic<span>BD</span>
              </span>
              <span className="site-footer__tagline">See It. Report It. Solve It.</span>
            </span>
          </Link>
          <p className="site-footer__bn" lang="bn">
            আপনার এলাকার সমস্যা জানান, একসাথে সমাধানের পথে এগোই।
          </p>
          <p className="site-footer__lead">
            Report potholes, waste, drainage, streetlight and water problems, and follow each report until it is
            resolved.
          </p>
        </div>

        {COLUMNS.map((column) => (
          <nav key={column.title} aria-labelledby={`footer-${column.title.replace(/\s/g, "-")}`}>
            <h2 className="site-footer__heading" id={`footer-${column.title.replace(/\s/g, "-")}`}>
              {column.title}
            </h2>
            <ul className="site-footer__links">
              {column.links.map(({ href, label, icon: Icon }) => (
                <li key={label}>
                  <Link to={href}>
                    <Icon size={18} aria-hidden="true" />
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}

        <div className="site-footer__connect">
          <h2 className="site-footer__heading">Stay Connected</h2>
          <p className="site-footer__lead">Get the latest updates and help us build a better city.</p>
          <Newsletter />
          <div className="site-footer__follow">
            <h3>Follow us</h3>
            <ul className="site-footer__socials">
              {SOCIALS.map(({ label, href, icon: Icon }) => (
                <li key={label}>
                  <a href={href} target="_blank" rel="noopener noreferrer" aria-label={label}>
                    <Icon size={18} />
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      </div>

      <div className="site-footer__bottom">
        <div className="container site-footer__bottom-row">
          <p className="site-footer__legal">
            In an emergency, call <strong>999</strong>. This platform is for non-urgent community problems.
            <br />
            © {new Date().getFullYear()} <strong>CivicBD</strong>. An independent community platform, not affiliated
            with any government body.
          </p>
          <div className="site-footer__bottom-links">
            <Link to="/privacy">Privacy policy</Link>
            <Link to="/about">About</Link>
            <span className="site-footer__made">
              <BangladeshMark />
              Made for a better Bangladesh
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}
