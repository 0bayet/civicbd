import { useEffect, useState } from "react";
import { isSupabaseConfigured } from "@/lib/supabaseClient";
import { fetchExtraPhotoUrls } from "@/lib/reports";

export default function ExtraPhotos({ reportId, title }) {
  const [urls, setUrls] = useState([]);

  useEffect(() => {
    if (!isSupabaseConfigured || !reportId) return undefined;
    let alive = true;
    fetchExtraPhotoUrls(reportId)
      .then((list) => alive && setUrls(list))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [reportId]);

  if (urls.length === 0) return null;
  return (
    <div className="extra-photos">
      {urls.map((url, index) => (
        <a key={url} href={url} target="_blank" rel="noopener noreferrer">
          <img src={url} alt={`More photos for ${title}, photo ${index + 2}`} loading="lazy" />
        </a>
      ))}
    </div>
  );
}
