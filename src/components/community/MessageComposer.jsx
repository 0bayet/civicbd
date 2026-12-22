import { useEffect, useRef, useState } from "react";
import { Send, ImagePlus, Link2, X } from "lucide-react";
import { postMessage, lookupPublicReport } from "@/lib/community";
import { DIVISIONS } from "@/data/divisions";
import {
  COMMUNITY_CATEGORIES,
  MESSAGE_MAX,
  friendlyCommunityError,
  validateMedia,
  validateMessage,
} from "@/lib/communityHelpers";
import { formatRef } from "@/lib/reportHelpers";
import Alert from "../ui/Alert";
import Button from "../ui/Button";

export default function MessageComposer({
  defaultDivision = "",
  defaultCategory = "",
  parentId = null,
  userId = "",
  label,
  placeholder,
  rows = 3,
  autoFocus = false,
  full = false,
  onPosted,
}) {
  const [text, setText] = useState("");
  const [division, setDivision] = useState(defaultDivision);
  const [category, setCategory] = useState(defaultCategory);
  const [media, setMedia] = useState(null);
  const [preview, setPreview] = useState("");
  const [report, setReport] = useState(null);
  const [refText, setRefText] = useState("");
  const [refError, setRefError] = useState("");
  const [looking, setLooking] = useState(false);
  const [error, setError] = useState("");
  const [posting, setPosting] = useState(false);
  const fileInput = useRef(null);
  const fieldId = `composer-${parentId ?? "main"}`;

  useEffect(() => {
    if (!media) {
      setPreview("");
      return undefined;
    }
    const url = URL.createObjectURL(media);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [media]);

  function pickFile(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const problem = validateMedia(file);
    if (problem) {
      setError(problem);
      return;
    }
    setError("");
    setMedia(file);
  }

  async function attachReport() {
    setRefError("");
    if (!refText.trim()) return;
    setLooking(true);
    try {
      const { report: found } = await lookupPublicReport(refText);
      if (!found) setRefError("No public report found with that reference. It looks like CBD-00012.");
      else {
        setReport(found);
        setRefText("");
      }
    } catch {
      setRefError("The report could not be looked up. Check your connection.");
    } finally {
      setLooking(false);
    }
  }

  async function submit(event) {
    event.preventDefault();
    if (posting) return;
    const problem = validateMessage(text);
    setError(problem);
    if (problem) return;
    setPosting(true);
    try {
      const { message, error: failure } = await postMessage({
        division,
        category,
        body: text,
        parentId,
        image: media,
        reportId: report?.id ?? "",
        userId,
      });
      if (failure) {
        setError(friendlyCommunityError(failure, "post"));
        return;
      }
      setText("");
      setMedia(null);
      setReport(null);
      onPosted?.(message);
    } catch {
      setError(friendlyCommunityError({ name: "AuthRetryableFetchError" }, "post"));
    } finally {
      setPosting(false);
    }
  }

  const isVideo = media?.type?.startsWith("video/");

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
        <>
          {media && preview && (
            <div className="composer__media">
              {isVideo ? <video src={preview} controls preload="metadata" /> : <img src={preview} alt="Selected photo preview" />}
              <button type="button" className="composer__remove" onClick={() => setMedia(null)} aria-label="Remove this file">
                <X size={16} aria-hidden="true" />
              </button>
            </div>
          )}
          {report && (
            <div className="composer__report">
              <Link2 size={16} aria-hidden="true" />
              <span translate="no">
                {formatRef(report.ref_no)} · {report.title}
              </span>
              <button type="button" className="composer__remove composer__remove--inline" onClick={() => setReport(null)} aria-label="Remove attached report">
                <X size={14} aria-hidden="true" />
              </button>
            </div>
          )}
          <div className="composer__tools">
            <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/webm" hidden onChange={pickFile} />
            <Button type="button" variant="secondary" size="sm" icon={ImagePlus} onClick={() => fileInput.current?.click()}>
              {media ? "Change photo or video" : "Add photo or video"}
            </Button>
          </div>
          {!report && (
            <div className="composer__ref">
              <label className="composer__tag">
                <span>Attach a public report (optional)</span>
                <input
                  className="input"
                  type="text"
                  placeholder="CBD-00012"
                  value={refText}
                  translate="no"
                  onChange={(event) => setRefText(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      attachReport();
                    }
                  }}
                />
              </label>
              <Button type="button" variant="ghost" size="sm" onClick={attachReport} disabled={looking || !refText.trim()}>
                {looking ? "Looking…" : "Attach"}
              </Button>
            </div>
          )}
          {refError && <p className="field__error">{refError}</p>}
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
        </>
      )}
      <div className="composer__bar">
        <span className={`composer__count${text.length > MESSAGE_MAX ? " composer__count--over" : ""}`} aria-live="off">
          {text.length}/{MESSAGE_MAX}
        </span>
        <Button type="submit" icon={Send} size="sm" disabled={posting} aria-busy={posting}>
          {posting ? "Posting…" : full || !parentId ? "Post" : "Send"}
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
