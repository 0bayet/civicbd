import { Link } from "react-router-dom";

export default function Logo() {
  return (
    <Link to="/" className="logo" aria-label="CivicBD, home">
      <img src="/logo-horizontal.png" alt="CivicBD" width={1179} height={377} className="logo__img" />
    </Link>
  );
}
