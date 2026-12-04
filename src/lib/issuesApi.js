import { DEMO_ISSUES } from "@/data/demoIssues";

export function loadDemoIssues({ fail = false } = {}) {
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      if (fail) {
        reject(new Error("Request failed"));
        return;
      }
      resolve(DEMO_ISSUES);
    }, 500);
  });
}
