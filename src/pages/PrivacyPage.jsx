import PageHeader from "@/components/ui/PageHeader";
import usePageTitle from "@/hooks/usePageTitle";

export default function PrivacyPage() {
  usePageTitle("Privacy policy");
  return (
    <>
      <PageHeader
        eyebrow="Privacy"
        title="Privacy policy"
        description="How CivicBD handles your information."
      />

      <div className="container page-body">
        <div className="card card--padded prose prose--narrow">
          <h2>What is stored</h2>
          <p>
            If you create an account, your email address, your name and a securely hashed password are stored by
            Supabase, the authentication and database service this site uses. Passwords are never stored in readable
            form. Your account type (resident or administrator) is stored with your profile, and you cannot change it
            yourself.
          </p>
          <p>
            When you submit a report, its title, description, category, location (and coordinates if you add them),
            notes and optional photo are stored in your account. For now only you can see your reports. Later, reports
            may be reviewed by administrators and, after review, shown publicly; this policy will be updated before
            that happens. Please do not include faces, number plates or other personal details in photos or text.
          </p>
          <p>The public report lists, the map and the admin screens still show sample data.</p>

          <h2>Cookies and tracking</h2>
          <p>
            When you are logged in, your browser keeps a session token in its local storage so you stay signed in. The
            site does not use analytics or advertising trackers.
          </p>

          <h2>If this changes</h2>
          <p>
            Before reports are shown to other people or used in new ways, this policy will be updated to explain what is
            shown, who can see it and how to ask for it to be removed.
          </p>

          <h2>Questions</h2>
          <p>This site is not run by a government body. Questions about it can be sent to the site maintainers.</p>
        </div>
      </div>
    </>
  );
}
