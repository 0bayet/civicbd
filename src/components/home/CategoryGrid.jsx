import { Link } from "react-router-dom";
import { ArrowUpRight, LayoutGrid } from "lucide-react";
import { CATEGORIES } from "@/data/categories";
import usePublicIssues from "@/hooks/usePublicIssues";
import CategoryStage from "./CategoryStage";

export default function CategoryGrid() {
  const { issues } = usePublicIssues();
  return (
    <section className="section" aria-labelledby="categories-title">
      <div className="container">
        <div className="section__head">
          <div>
            <h2 id="categories-title">What can you report?</h2>
            <p>Pick the category that matches what you saw. Each one opens the issue directory already filtered.</p>
          </div>
        </div>

        <ul className="category-grid">
          {CATEGORIES.map(({ id, label, description, icon }, tileIndex) => {
            const count = issues.filter((issue) => issue.category === id).length;
            return (
              <li key={id}>
                <Link to={`/issues?category=${id}`} className={`category-card tone-${id}`}>
                  <CategoryStage id={id} icon={icon} offset={tileIndex * 450} />
                  <span className="category-card__title">
                    {label}
                    <ArrowUpRight size={18} aria-hidden="true" />
                  </span>
                  <span className="category-card__text">{description}</span>
                  <span className="category-card__count">
                    {count} {count === 1 ? "report" : "reports"}
                  </span>
                </Link>
              </li>
            );
          })}
          <li>
            <Link to="/issues" className="category-card category-card--all">
              <span className="category-card__icon">
                <LayoutGrid size={24} aria-hidden="true" />
              </span>
              <span className="category-card__title">
                Browse everything
                <ArrowUpRight size={18} aria-hidden="true" />
              </span>
              <span className="category-card__text">Every report, with search, filters and sorting.</span>
            </Link>
          </li>
        </ul>
      </div>
    </section>
  );
}
