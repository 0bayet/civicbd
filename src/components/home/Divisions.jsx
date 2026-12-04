import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, MousePointerClick, FileText, CircleCheck, Tag } from "lucide-react";
import { DIVISIONS } from "@/data/divisions";
import { DISTRICTS, DIVISION_COLORS, DIVISION_OUTLINES, MAP_SIZE } from "@/data/divisionMap";
import usePublicIssues from "@/hooks/usePublicIssues";
import { getHealth, getDivisionHealth, reportsInDivision, reportsInDistrict } from "@/lib/divisionHealth";

const { width: MAP_W, height: MAP_H } = MAP_SIZE;

function countLabel(count) {
  if (count === 0) return "No reports yet";
  return `${count} ${count === 1 ? "report" : "reports"}`;
}

function HealthStats({ health }) {
  const TopIcon = health.topCategory ? health.topCategory.icon : Tag;
  return (
    <>
      <dl className="division-health">
        <div className="division-health__stat">
          <dt>
            <FileText size={15} aria-hidden="true" />
            Total reports
          </dt>
          <dd>{health.total.toLocaleString("en-US")}</dd>
        </div>
        <div className="division-health__stat">
          <dt>
            <CircleCheck size={15} aria-hidden="true" />
            Resolution rate
          </dt>
          <dd>{health.rate === null ? "—" : `${health.rate}%`}</dd>
        </div>
        <div className="division-health__stat division-health__stat--wide">
          <dt>
            <TopIcon size={15} aria-hidden="true" />
            Top issue category
          </dt>
          <dd className="division-health__cat">{health.topCategory ? `${health.topCategory.label} (${health.topCategory.count})` : "No reports yet"}</dd>
        </div>
      </dl>
      <div
        className="division-health__bar"
        role="progressbar"
        aria-label="Resolution rate"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={health.rate ?? 0}
      >
        <span style={{ width: `${health.rate ?? 0}%` }} />
      </div>
    </>
  );
}

function labelSize(name, [width]) {
  const fit = (width * 0.92) / (name.length * 0.56);
  return Math.min(11.5, Math.max(7.5, fit));
}

const LABEL_NUDGE = {
  nilphamari: [-9, 0],
  lalmonirhat: [9, -3],
  madaripur: [-14, 8],
  shariatpur: [10, -4],
  chandpur: [12, -2],
  khulna: [-10, -6],
  bagerhat: [-8, 8],
  pirojpur: [20, 9],
  narsingdi: [-14, 3],
  brahamanbaria: [10, 4],
  nawabganj: [14, 0],
  munshiganj: [4, 4],
};

export default function Divisions() {
  const [activeDistrictId, setActiveDistrictId] = useState(null);
  const [keyDivisionId, setKeyDivisionId] = useState(null);
  const { issues } = usePublicIssues();

  const divisions = DIVISIONS.map((division) => ({
    ...division,
    count: reportsInDivision(issues, division.id).length,
  }));
  const byId = Object.fromEntries(divisions.map((division) => [division.id, division]));

  const activeDistrict = DISTRICTS.find((district) => district.id === activeDistrictId);
  const activeDivisionId = activeDistrict ? activeDistrict.division : keyDivisionId;
  const activeDivision = activeDivisionId ? byId[activeDivisionId] : null;

  const health = activeDivision ? getDivisionHealth(issues, activeDivision.id) : getHealth(issues);

  const tipLeft = activeDistrict ? Math.min(Math.max((activeDistrict.anchor[0] / MAP_W) * 100, 16), 84) : 0;
  const tipTop = activeDistrict ? (activeDistrict.anchor[1] / MAP_H) * 100 : 0;

  const linkFor = (division) => `/issues?division=${division.id}`;
  const districtLink = (district) => `/issues?district=${district.id}`;
  const districtCount = (district) => reportsInDistrict(issues, district.id).length;

  function handleDistrictClick(event, districtId) {
    const canHover = window.matchMedia && window.matchMedia("(hover: hover)").matches;
    if (!canHover && activeDistrictId !== districtId) {
      event.preventDefault();
      setActiveDistrictId(districtId);
    }
  }

  return (
    <section className="section" aria-labelledby="divisions-title">
      <div className="container">
        <div className="section__head">
          <div>
            <h2 id="divisions-title">Find reports in your division</h2>
            <p>Hover or tap a district to see how its division is doing, then click to open that district&rsquo;s reports.</p>
          </div>
        </div>

        <div className="division-map card">
          <div className="division-map__scroll">
            <div className="division-map__frame" style={{ aspectRatio: `${MAP_W} / ${MAP_H}` }}>
              <svg
                viewBox={`0 0 ${MAP_W} ${MAP_H}`}
                className={activeDivisionId ? "division-map__svg has-active" : "division-map__svg"}
                role="group"
                aria-label="Map of Bangladesh with its 64 districts"
                onMouseLeave={() => setActiveDistrictId(null)}
              >
                <g>
                  {DISTRICTS.map((district) => {
                    const division = byId[district.division];
                    const classes = ["division-map__district"];
                    if (activeDivisionId === district.division) classes.push("is-active");
                    if (activeDistrictId === district.id) classes.push("is-current");
                    return (
                      <Link
                        key={district.id}
                        to={districtLink(district)}
                        tabIndex={-1}
                        aria-label={`${district.name} district, ${division.name} division, ${countLabel(districtCount(district))}`}
                        className={classes.join(" ")}
                        onMouseEnter={() => setActiveDistrictId(district.id)}
                        onClick={(event) => handleDistrictClick(event, district.id)}
                      >
                        <path d={district.d} fill={DIVISION_COLORS[district.division]} />
                      </Link>
                    );
                  })}
                </g>

                <g className="division-map__outlines" aria-hidden="true">
                  {Object.entries(DIVISION_OUTLINES).map(([id, d]) => (
                    <path key={id} d={d} className={activeDivisionId === id ? "is-active" : undefined} />
                  ))}
                </g>

                <g className="division-map__labels" aria-hidden="true">
                  {DISTRICTS.map((district) => {
                    const [dx, dy] = LABEL_NUDGE[district.id] || [0, 0];
                    return (
                    <text
                      key={district.id}
                      x={district.anchor[0] + dx}
                      y={district.anchor[1] + dy}
                      fontSize={labelSize(district.name, district.size)}
                      className={activeDistrictId === district.id ? "is-current" : undefined}
                    >
                      {district.name}
                    </text>
                    );
                  })}
                </g>
              </svg>

              {activeDistrict && (
                <div
                  className="division-map__tip"
                  style={{ left: `${tipLeft}%`, top: `${tipTop}%` }}
                  aria-hidden="true"
                >
                  <strong>{activeDistrict.name}</strong>
                  <span>
                    {countLabel(districtCount(activeDistrict))} · {byId[activeDistrict.division].name} division
                  </span>
                </div>
              )}
            </div>
          </div>

          <div className="division-map__side" aria-live="polite">
            {activeDivision ? (
              <div className="division-info">
                <span className="division-info__swatch" style={{ background: DIVISION_COLORS[activeDivision.id] }} />
                <p className="division-info__eyebrow">
                  {activeDistrict ? `${activeDivision.name} division` : "Division"}
                </p>
                <h3>{activeDistrict ? `${activeDistrict.name} district` : `${activeDivision.name} division`}</h3>
                <p className="division-info__count">
                  {activeDistrict ? `${countLabel(districtCount(activeDistrict))} in this district` : "Division health"}
                </p>
                {activeDistrict && <p className="division-info__sub">{activeDivision.name} division health</p>}
                <HealthStats health={health} />
                <Link to={activeDistrict ? districtLink(activeDistrict) : linkFor(activeDivision)} className="btn btn--primary">
                  Open {activeDistrict ? activeDistrict.name : activeDivision.name} reports
                  <ArrowRight size={18} aria-hidden="true" />
                </Link>
                {activeDistrict && (
                  <Link to={linkFor(activeDivision)} className="division-info__more">
                    See all {activeDivision.name} division reports ({activeDivision.count})
                  </Link>
                )}
              </div>
            ) : (
              <div className="division-info">
                <span className="division-info__icon">
                  <MousePointerClick size={22} aria-hidden="true" />
                </span>
                <h3>Pick your district</h3>
                <p className="division-info__count">
                  Hover over the map to see how a division is doing, then click to open that district's reports.
                  On a phone, tap once to select and tap again to open.
                </p>
                <p className="division-info__sub">All Bangladesh</p>
                <HealthStats health={health} />
              </div>
            )}

            <ul className="division-key" aria-label="Divisions">
              {divisions.map((division) => (
                <li key={division.id}>
                  <Link
                    to={linkFor(division)}
                    className={activeDivisionId === division.id ? "is-active" : undefined}
                    onMouseEnter={() => setKeyDivisionId(division.id)}
                    onMouseLeave={() => setKeyDivisionId(null)}
                    onFocus={() => setKeyDivisionId(division.id)}
                    onBlur={() => setKeyDivisionId(null)}
                  >
                    <span className="division-key__dot" style={{ background: DIVISION_COLORS[division.id] }} />
                    {division.name}
                    <small>{division.count}</small>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
