import { useEffect, useState } from "react";
import { ThumbsUp, Link2, Check, LogIn } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { fetchMyVotes, setSupport } from "@/lib/publicIssues";
import Button from "../ui/Button";

export default function IssueActions({ issue }) {
  const { user } = useAuth();
  const saved = issue.source === "db";
  const [supported, setSupported] = useState(false);
  const [count, setCount] = useState(issue.supporters);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setCount(issue.supporters);
    setSupported(false);
    if (!saved || !user) return undefined;
    let active = true;
    fetchMyVotes().then((votes) => active && setSupported(votes.has(issue.id)));
    return () => {
      active = false;
    };
  }, [issue.id, saved, user]);

  async function toggle() {
    if (!saved) {
      setSupported((value) => !value);
      return;
    }
    if (busy) return;
    const next = !supported;
    setBusy(true);
    setProblem("");
    const { error } = await setSupport(issue.id, next);
    if (error) {
      setProblem("Your support could not be saved. Please try again.");
    } else {
      setSupported(next);
      setCount((value) => Math.max(0, value + (next ? 1 : -1)));
    }
    setBusy(false);
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  const shown = saved ? count : issue.supporters + (supported ? 1 : 0);

  return (
    <section className="card card--padded issue-actions" aria-labelledby="actions-title">
      <h2 className="card__title" id="actions-title">
        Take action
      </h2>
      <p className="issue-actions__count" role="status" aria-live="polite">
        <strong>{shown}</strong> {shown === 1 ? "person supports" : "people support"} this report
      </p>
      {saved && !user ? (
        <Button block href="/login" icon={LogIn}>
          Log in to support this report
        </Button>
      ) : (
        <Button
          block
          variant={supported ? "secondary" : "primary"}
          icon={supported ? Check : ThumbsUp}
          aria-pressed={supported}
          disabled={busy}
          onClick={toggle}
        >
          {supported ? "Supported" : "Support this report"}
        </Button>
      )}
      {problem && (
        <p className="field__error" role="alert">
          {problem}
        </p>
      )}
      <Button block variant="secondary" icon={copied ? Check : Link2} onClick={copyLink}>
        {copied ? "Link copied" : "Copy link"}
      </Button>
    </section>
  );
}
