import { useState } from "react";
import { Share2 } from "lucide-react";
import { drawShareCard, canvasToBlob } from "@/lib/shareCard";
import { daysBetween } from "@/lib/statsHelpers";
import { getCategory } from "@/data/categories";
import { getStatus } from "@/data/statuses";
import Button from "../ui/Button";

export default function ShareButton({ issue }) {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function share() {
    if (busy) return;
    setBusy(true);
    setMessage("");
    const url = `${window.location.origin}/issues/${issue.id}`;
    const days = issue.status === "resolved" ? daysBetween(issue.createdAt, issue.resolvedAt) : null;
    try {
      const canvas = document.createElement("canvas");
      drawShareCard(canvas, {
        title: issue.title,
        ref: issue.ref,
        status: issue.status,
        statusLabel: getStatus(issue.status).label,
        days: days === null ? null : Math.max(1, Math.round(days)),
        categoryLabel: getCategory(issue.category)?.label ?? "",
        location: issue.location,
        supporters: issue.supporters,
        url,
      });
      const blob = await canvasToBlob(canvas);
      const file = new File([blob], `civicbd-${issue.ref ?? "report"}.png`, { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: issue.title, text: `${issue.title} on CivicBD`, url });
        return;
      }
      if (navigator.share) {
        await navigator.share({ title: issue.title, text: `${issue.title} on CivicBD`, url });
        return;
      }
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = file.name;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 4000);
      try {
        await navigator.clipboard.writeText(url);
        setMessage("The picture was saved and the link was copied.");
      } catch {
        setMessage("The picture was saved.");
      }
    } catch (failure) {
      if (failure?.name !== "AbortError") setMessage("The share picture could not be made. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <Button variant="secondary" icon={Share2} block onClick={share} disabled={busy} aria-busy={busy}>
        {busy ? "Making picture…" : "Share this report"}
      </Button>
      {message && (
        <p className="field__hint" role="status">
          {message}
        </p>
      )}
    </div>
  );
}
