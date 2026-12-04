import { Lightbulb, FileText, MapPin, Image as ImageIcon, ListChecks } from "lucide-react";
import PageHeader from "@/components/ui/PageHeader";
import Alert from "@/components/ui/Alert";
import ReportForm from "@/components/forms/ReportForm";
import { useAuth } from "@/context/AuthContext";
import usePageTitle from "@/hooks/usePageTitle";

const TIPS = [
  { icon: FileText, text: "A specific title, such as “pothole outside Dhanmondi Lake gate”, not “road bad”." },
  { icon: MapPin, text: "A location others can find, with a nearby landmark." },
  { icon: ImageIcon, text: "One clear photo taken in daylight, if it is safe to take one." },
  { icon: ListChecks, text: "What the problem means for people using the area." },
];

export default function ReportPage() {
  usePageTitle("Report an issue");
  const { profile } = useAuth();
  const blocked = Boolean(profile?.is_blocked);
  return (
    <>
      <PageHeader
        eyebrow="Report an issue"
        title="Tell the community what you found"
        description="Describe the problem, where it is and what it affects."
      />

      <div className="container page-body">
        <div className="report-layout">
          {blocked ? (
            <Alert variant="error" role="alert" title="Your account is restricted">
              You cannot send new reports right now.{profile.blocked_reason ? ` Reason: ${profile.blocked_reason}` : ""}
            </Alert>
          ) : (
            <ReportForm />
          )}

          <aside className="report-aside">
            <section className="card card--padded" aria-labelledby="tips-title">
              <h2 className="aside-title" id="tips-title">
                <Lightbulb size={20} aria-hidden="true" />
                What makes a useful report
              </h2>
              <ul className="tip-list">
                {TIPS.map(({ icon: Icon, text }) => (
                  <li key={text}>
                    <Icon size={18} aria-hidden="true" />
                    <span>{text}</span>
                  </li>
                ))}
              </ul>
            </section>

            <Alert variant="info" title="What happens to your report">
              It is saved to your CivicBD account and only you can see it for now. Administrators review reports later.
              CivicBD is not a government service, so this is not an official complaint.
            </Alert>

            <Alert variant="error" title="Danger to life or property?">
              Call 999 first. Do not use this form for emergencies.
            </Alert>

          </aside>
        </div>
      </div>
    </>
  );
}
