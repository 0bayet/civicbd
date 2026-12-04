import { useId, useState } from "react";
import { Link } from "react-router-dom";
import { Search, LoaderCircle, SearchX, CloudOff, Check, ArrowRight, MapPin } from "lucide-react";
import { lookupReport, STATUS_STEPS } from "@/lib/trackReport";
import { usingDatabase } from "@/lib/publicIssues";
import usePublicIssues from "@/hooks/usePublicIssues";
import { getStatus } from "@/data/statuses";
import { formatDate } from "@/lib/format";
import StatusBadge from "../ui/StatusBadge";

const SAMPLE_EXAMPLES = ["CBD-1042", "CBD-1057", "CBD-1018"];

function Progress({ report }) {
  const currentIndex = STATUS_STEPS.findIndex((step) => step.id === report.status);
  return (
    <ol className="track-steps" aria-label="Report progress">
      {STATUS_STEPS.map((step, index) => {
        const state = index < currentIndex ? "done" : index === currentIndex ? "current" : "todo";
        const date = report.steps?.[step.id];
        const { icon: Icon } = getStatus(step.id);
        return (
          <li key={step.id} className={`track-step track-step--${state} track-step--${step.id}`} aria-current={state === "current" ? "step" : undefined}>
            <span className="track-step__dot">{state === "done" ? <Check size={15} strokeWidth={3} aria-hidden="true" /> : <Icon size={15} aria-hidden="true" />}</span>
            <span className="track-step__label">{step.label}</span>
            <span className="track-step__date">{date ? formatDate(date) : state === "todo" ? "Not yet" : ""}</span>
          </li>
        );
      })}
    </ol>
  );
}

export default function TrackReportBar() {
  const inputId = useId();
  const [value, setValue] = useState("");
  const [state, setState] = useState({ phase: "idle", report: null });
  const { issues } = usePublicIssues();
  const examples = usingDatabase ? issues.slice(0, 3).map((issue) => issue.ref) : SAMPLE_EXAMPLES;

  async function search(raw) {
    if (!raw.trim()) {
      setState({ phase: "empty", report: null });
      return;
    }
    setState({ phase: "loading", report: null });
    try {
      const report = await lookupReport(raw);
      setState(report ? { phase: "found", report } : { phase: "missing", report: null });
    } catch {
      setState({ phase: "error", report: null });
    }
  }

  function onSubmit(event) {
    event.preventDefault();
    search(value);
  }

  function tryExample(id) {
    setValue(id);
    search(id);
  }

  const { phase, report } = state;

  return (
    <section className="track" aria-labelledby="track-title">
      <div className="container">
        <div className="track__panel">
          <div className="track__intro">
            <h2 className="track__title" id="track-title">
              Track Your Report
            </h2>
            <p>Enter your report ID to see where it stands.</p>
          </div>

          <div className="track__main">
            <form className="track__form" onSubmit={onSubmit} noValidate>
              <label htmlFor={inputId} className="visually-hidden">
                Report ID
              </label>
              <span className="track__field">
                <Search size={18} aria-hidden="true" />
                <input
                  id={inputId}
                  type="text"
                  inputMode="text"
                  autoComplete="off"
                  spellCheck="false"
                  placeholder={usingDatabase ? "e.g. CBD-00042" : "e.g. #CBD-1042"}
                  value={value}
                  onChange={(event) => setValue(event.target.value)}
                  aria-invalid={phase === "missing" || phase === "empty" ? "true" : undefined}
                  aria-describedby={`${inputId}-result`}
                />
              </span>
              <button type="submit" className="btn btn--primary btn--md" disabled={phase === "loading"}>
                {phase === "loading" ? <LoaderCircle size={18} className="spin" aria-hidden="true" /> : null}
                Track
              </button>
            </form>

            {examples.length > 0 && (
              <p className="track__try">
                {usingDatabase ? "Latest reports:" : "Try:"}
                {examples.map((id) => (
                  <button key={id} type="button" className="track__chip" onClick={() => tryExample(id)}>
                    #{id}
                  </button>
                ))}
              </p>
            )}

            <div id={`${inputId}-result`} className="track__result" aria-live="polite">
              {phase === "empty" && <p className="track__msg track__msg--warn">Please type a report ID first, like CBD-00042.</p>}
              {phase === "loading" && <p className="track__msg">Looking up your report&hellip;</p>}
              {phase === "missing" && (
                <p className="track__msg track__msg--warn">
                  <SearchX size={16} aria-hidden="true" />
                  We couldn&rsquo;t find that ID. Your report number looks like CBD-00042 and is shown after you submit a report and in My Reports.
                </p>
              )}
              {phase === "error" && (
                <p className="track__msg track__msg--warn">
                  <CloudOff size={16} aria-hidden="true" />
                  We couldn&rsquo;t reach the server. Check your connection and try again.
                </p>
              )}
              {phase === "found" && (
                <div className="track__found">
                  <div className="track__found-head">
                    <div>
                      <p className="track__found-id">#{report.id}</p>
                      <h3 className="track__found-title">
                        {report.href ? <Link to={report.href}>{report.title}</Link> : report.title}
                      </h3>
                      <p className="track__found-meta">
                        <MapPin size={14} aria-hidden="true" />
                        {report.location}
                      </p>
                    </div>
                    <StatusBadge status={report.status} />
                  </div>
                  <Progress report={report} />
                  {report.note && <p className="track__note">{report.note}</p>}
                  {report.href && (
                    <Link to={report.href} className="link-arrow track__open">
                      Open full report
                      <ArrowRight size={16} aria-hidden="true" />
                    </Link>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
