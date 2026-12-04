import { useEffect, useState } from "react";
import { CATEGORY_PHOTOS, SLIDE_INTERVAL_MS } from "@/data/categoryImages";
import { SCENES, Scene } from "./CategoryScenes";

export default function CategoryStage({ id, icon: Icon, offset = 0 }) {
  const photos = CATEGORY_PHOTOS[id] ?? [];
  const count = photos.length >= 2 ? photos.length : photos.length + (SCENES[id]?.length ?? 0);
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (count < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;
    let timer;
    const start = setTimeout(() => {
      setIndex((i) => (i + 1) % count);
      timer = setInterval(() => {
        if (!document.hidden) setIndex((i) => (i + 1) % count);
      }, SLIDE_INTERVAL_MS);
    }, SLIDE_INTERVAL_MS - 1200 + offset);
    return () => {
      clearTimeout(start);
      clearInterval(timer);
    };
  }, [count, offset]);

  return (
    <div className="stage" aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className={`stage__slide${i === index ? " is-active" : ""}`}>
          {i < photos.length ? (
            <img src={photos[i]} alt="" width={800} height={425} loading="lazy" decoding="async" />
          ) : (
            <Scene category={id} index={i - photos.length} />
          )}
        </div>
      ))}
      <span className="stage__badge">
        <Icon size={20} />
      </span>
      {count > 1 && (
        <span className="stage__dots">
          {Array.from({ length: count }, (_, i) => (
            <i key={i} className={i === index ? "is-active" : undefined} />
          ))}
        </span>
      )}
    </div>
  );
}
