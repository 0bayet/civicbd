import { useAuth } from "@/context/AuthContext";
import PageHeader from "@/components/ui/PageHeader";
import ProfileForm from "@/components/forms/ProfileForm";
import { formatDate } from "@/lib/format";
import usePageTitle from "@/hooks/usePageTitle";

export default function ProfilePage() {
  usePageTitle("My profile");
  const { profile } = useAuth();
  return (
    <>
      <PageHeader eyebrow="Profile" title="My profile" description="Your account details." />
      <div className="container page-body">
        <section className="card card--padded auth__panel" aria-labelledby="profile-title">
          <h2 className="aside-title" id="profile-title">Account details</h2>
          <ProfileForm />
          {profile?.created_at && <p className="aside-text">Member since {formatDate(profile.created_at.slice(0, 10))}</p>}
        </section>
      </div>
    </>
  );
}
