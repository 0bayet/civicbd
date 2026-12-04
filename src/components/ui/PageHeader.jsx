import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";

export default function PageHeader({ eyebrow, title, description, children }) {
  return (
    <header className="page-header">
      <div className="container">
        {eyebrow && (
          <nav className="breadcrumb" aria-label="Breadcrumb">
            <Link to="/">Home</Link>
            <ChevronRight size={14} aria-hidden="true" />
            <span aria-current="page">{eyebrow}</span>
          </nav>
        )}
        <h1>{title}</h1>
        {description && <p className="page-header__lead">{description}</p>}
        {children}
      </div>
    </header>
  );
}
