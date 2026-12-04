export default function Loading({ label = "Loading…" }) {
  return (
    <div className="container page-body" role="status" aria-live="polite">
      <p className="aside-text">{label}</p>
    </div>
  );
}
