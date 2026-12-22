import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import MessageComposer from "./MessageComposer";

export default function NewPostModal({ open, onClose, onPosted, userId, isAdmin, defaultDivision, defaultCategory }) {
  const dialog = useRef(null);
  const opener = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    opener.current = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function onKey(event) {
      if (event.key === "Escape") onClose();
      if (event.key !== "Tab" || !dialog.current) return;
      const items = dialog.current.querySelectorAll("button, [href], input:not([hidden]), select, textarea, video[controls]");
      const usable = Array.from(items).filter((el) => !el.disabled);
      if (usable.length === 0) return;
      const first = usable[0];
      const last = usable[usable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
      opener.current?.focus?.();
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="modal" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className="modal__panel" role="dialog" aria-modal="true" aria-labelledby="new-post-title" ref={dialog}>
        <div className="modal__head">
          <h2 id="new-post-title">New post</h2>
          <button type="button" className="modal__close" onClick={onClose} aria-label="Close">
            <X size={20} aria-hidden="true" />
          </button>
        </div>
        <MessageComposer
          userId={userId}
          defaultDivision={defaultDivision}
          defaultCategory={defaultCategory}
          label={isAdmin ? "Your post (shown as CivicBD team)" : "Your post"}
          placeholder="What is happening in your area?"
          rows={5}
          autoFocus
          full
          onPosted={(message) => {
            onPosted(message);
            onClose();
          }}
        />
      </div>
    </div>
  );
}
