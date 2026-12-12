import { useState } from "react";
import { Send } from "lucide-react";
import { postMessage } from "@/lib/community";
import { DIVISIONS } from "@/data/divisions";
import { COMMUNITY_CATEGORIES, MESSAGE_MAX, friendlyCommunityError, validateMessage } from "@/lib/communityHelpers";
import Alert from "../ui/Alert";
import Button from "../ui/Button";

export default function MessageComposer({ defaultDivision = "", defaultCategory = "", parentId = null, label, placeholder, rows = 3, autoFocus = false, onPosted }) {
  const [text, setText] = useState("");
  const [division, setDivision] = useState(defaultDivision);
  const [category, setCategory] = useState(defaultCategory);
  const [error, setError] = useState("");
  const [posting, setPosting] = useState(false);
  const fieldId = `composer-${parentId ?? "main"}`;

  async function submit(event) {
    event.preventDefault();
    if (posting) return;
    const problem = validateMessage(text);
    setError(problem);
    if (problem) return;
    setPosting(true);
    try {
      const { message, error: failure } = await postMessage({ division, category, body: text, parentId });
      if (failure) {
        setError(friendlyCommunityError(failure, "post"));
        return;
      }
      setText("");
      onPosted?.(message);
    } catch {
      setError(friendlyCommunityError({ name: "AuthRetryableFetchError" }, "post"));
    } finally {
      setPosting(false);
    }
  }

  return (
    <form className="composer" onSubmit={submit} noValidate>
      <label className="field__label" htmlFor={fieldId}>
        {label}
      </label>
      <textarea
        id={fieldId}
        className="textarea"
        rows={rows}
        maxLength={MESSAGE_MAX + 50}
        autoFocus={autoFocus}
        placeholder={placeholder}
        value={text}
        aria-invalid={error ? "true" : undefined}
        aria-describedby={error ? `${fieldId}-error` : undefined}
        onChange={(event) => {
          setText(event.target.value);
          if (error) setError("");
        }}
      />
      {!parentId && (
        <div className="composer__tags">
          <label className="composer__tag">
            <span>Division tag</span>
            <select className="select" value={division} onChange={(event) => setDivision(event.target.value)}>
              <option value="">No division</option>
              {DIVISIONS.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          <label className="composer__tag">
            <span>Issue tag</span>
            <select className="select" value={category} onChange={(event) => setCategory(event.target.value)}>
              <option value="">No issue tag</option>
              {COMMUNITY_CATEGORIES.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}
      <div className="composer__bar">
        <span className={`composer__count${text.length > MESSAGE_MAX ? " composer__count--over" : ""}`} aria-live="off">
          {text.length}/{MESSAGE_MAX}
        </span>
        <Button type="submit" icon={Send} size="sm" disabled={posting} aria-busy={posting}>
          {posting ? "Sending…" : "Send"}
        </Button>
      </div>
      {error && (
        <Alert variant="error" role="alert">
          <span id={`${fieldId}-error`}>{error}</span>
        </Alert>
      )}
    </form>
  );
}
