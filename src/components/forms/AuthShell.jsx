import { Link } from "react-router-dom";
import { ShieldCheck, ListChecks, Bell } from "lucide-react";
import AuthScene from "./AuthScene";

const POINTS = [
  { icon: ListChecks, text: "Follow each report from pending review to resolved." },
  { icon: ShieldCheck, text: "Confirm problems other residents have found." },
  { icon: Bell, text: "Get updates when a report you care about changes." },
];

export default function AuthShell({ title, description, mode = "", children }) {
  return (
    <div className="container auth">
      <div className="auth__card">
        <aside className="auth__aside" aria-label="About accounts">
          <p className="auth__brand">CivicBD</p>
          <h2>Your neighbourhood, on record</h2>
          <p className="auth__lead">Accounts let you report problems, support other reports and follow what happens next.</p>
          <AuthScene className="scene--aside" />
          <ul className="auth__points">
            {POINTS.map(({ icon: Icon, text }) => (
              <li key={text}>
                <Icon size={20} aria-hidden="true" />
                <span>{text}</span>
              </li>
            ))}
          </ul>
        </aside>

        <section className="auth__panel">
          <AuthScene className="scene--mobile" />
          {mode && (
            <nav className="auth__tabs" aria-label="Account">
              <Link to="/login" className="auth__tab" aria-current={mode === "login" ? "page" : undefined}>
                Log in
              </Link>
              <Link to="/register" className="auth__tab" aria-current={mode === "register" ? "page" : undefined}>
                Sign up
              </Link>
            </nav>
          )}
          <h1 className="auth__title">{title}</h1>
          <p className="card__subtitle">{description}</p>
          {children}
        </section>
      </div>
    </div>
  );
}
