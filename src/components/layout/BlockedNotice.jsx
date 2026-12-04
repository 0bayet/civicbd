import { useAuth } from "@/context/AuthContext";

export default function BlockedNotice() {
  const { profile } = useAuth();
  if (!profile?.is_blocked) return null;
  return (
    <div className="blocked-notice" role="status">
      <div className="container">
        <p>
          <strong>Your account is restricted.</strong> You can read your reports, but you cannot send new reports, photos, comments or support
          {profile.blocked_reason ? `. Reason: ${profile.blocked_reason}` : "."}
        </p>
      </div>
    </div>
  );
}
