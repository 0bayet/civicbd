import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Trophy, BadgeCheck } from "lucide-react";
import { CIVIC_HEROES } from "@/data/civicHeroes";
import { fetchTopContributors, usingDatabase } from "@/lib/publicIssues";
import usePublicIssues from "@/hooks/usePublicIssues";

const TIERS = [
  { tier: "gold", badge: "Gold Guardian" },
  { tier: "silver", badge: "Silver Sentinel" },
  { tier: "bronze", badge: "Bronze Builder" },
];

function initials(name) {
  return name
    .replace(/\./g, "")
    .split(" ")
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

export default function CivicHeroes() {
  const [state, setState] = useState({ heroes: usingDatabase ? [] : CIVIC_HEROES, loading: usingDatabase, error: false });
  const { issues } = usePublicIssues();

  useEffect(() => {
    if (!usingDatabase) return undefined;
    let active = true;
    fetchTopContributors(5)
      .then((rows) => {
        if (!active) return;
        const heroes = rows.map((row, index) => ({ ...row, ...(TIERS[index] ?? { tier: "star", badge: "Rising Star" }) }));
        setState({ heroes, loading: false, error: false });
      })
      .catch(() => active && setState({ heroes: [], loading: false, error: true }));
    return () => {
      active = false;
    };
  }, [issues]);

  const { heroes, loading, error } = state;

  return (
    <section className="section heroes" aria-labelledby="heroes-title">
      <div className="container">
        <div className="section__head">
          <div>
            <h2 id="heroes-title">Top Civic Heroes</h2>
            <p>Citizens whose verified reports are making the biggest difference.</p>
          </div>
        </div>

        {heroes.length === 0 ? (
          <p className="heroes__empty">
            {loading
              ? "Loading…"
              : error
                ? "The leaderboard could not be loaded right now."
                : "No verified reports yet. Be the first civic hero: "}
            {!loading && !error && <Link to="/report">report an issue</Link>}
          </p>
        ) : (
          <ol className="heroes__row">
            {heroes.map((hero, index) => (
              <li key={hero.id} className={`hero-card hero-card--${hero.tier}`}>
                <span className="hero-card__rank" aria-label={`Rank ${index + 1}`}>
                  {index + 1}
                </span>
                <span className="hero-card__avatar" aria-hidden="true">
                  {initials(hero.name)}
                </span>
                <h3 className="hero-card__name">{hero.name}</h3>
                <p className="hero-card__area">{hero.area}</p>
                <p className="hero-card__count">
                  <BadgeCheck size={16} aria-hidden="true" />
                  <strong>{hero.verified}</strong> verified {hero.verified === 1 ? "report" : "reports"}
                </p>
                <span className="hero-card__badge">
                  <Trophy size={13} aria-hidden="true" />
                  {hero.badge}
                </span>
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  );
}
