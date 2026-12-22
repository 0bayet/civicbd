import { useRef } from "react";
import { ImagePlus, X } from "lucide-react";
import { MAX_EXTRA_PHOTOS } from "@/lib/reports";
import { validateImage } from "@/lib/validators";

export default function ExtraPhotoPicker({ files, onChange, onProblem }) {
  const input = useRef(null);

  function add(event) {
    const list = Array.from(event.target.files ?? []);
    event.target.value = "";
    const next = [...files];
    for (const file of list) {
      if (next.length >= MAX_EXTRA_PHOTOS) break;
      const problem = validateImage(file);
      if (problem) {
        onProblem(problem);
        return;
      }
      next.push(file);
    }
    onProblem("");
    onChange(next);
  }

  return (
    <div className="extra-picker">
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={add} />
      <ul className="extra-picker__list">
        {files.map((file, index) => (
          <li key={`${file.name}-${index}`}>
            <span translate="no">{file.name}</span>
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => onChange(files.filter((_, i) => i !== index))} aria-label={`Remove ${file.name}`}>
              <X size={14} aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
      {files.length < MAX_EXTRA_PHOTOS && (
        <button type="button" className="btn btn--secondary btn--sm" onClick={() => input.current?.click()}>
          <ImagePlus size={16} aria-hidden="true" /> Add more photos
        </button>
      )}
    </div>
  );
}
