import { useEffect } from "react";

const DEFAULT_TITLE = "CivicBD | See It. Report It. Solve It.";

export default function usePageTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} | CivicBD` : DEFAULT_TITLE;
  }, [title]);
}
