export function friendlyAuthError(error, context = "login") {
  if (!error) return "";
  const message = String(error.message || "").toLowerCase();
  const code = error.code || "";

  if (error.name === "AuthRetryableFetchError" || message.includes("failed to fetch") || message.includes("network")) {
    return "We could not reach the server. Check your internet connection and try again.";
  }
  if (code === "email_not_confirmed" || message.includes("email not confirmed")) {
    return "Your email address is not confirmed yet. Open the confirmation email we sent you, then log in.";
  }
  if (code === "invalid_credentials" || message.includes("invalid login credentials")) {
    return "The email or password is not correct.";
  }
  if (code === "user_already_exists" || message.includes("already registered")) {
    return "An account with this email already exists. Try logging in or resetting your password.";
  }
  if (code === "weak_password" || message.includes("password should")) {
    return "That password is too weak. Use at least 8 characters with letters and numbers.";
  }
  if (code === "over_request_rate_limit" || code === "over_email_send_rate_limit" || error.status === 429) {
    return "Too many attempts. Please wait a few minutes and try again.";
  }
  if (code === "same_password") return "Choose a password different from your current one.";
  if (context === "reset" && (message.includes("session") || code === "session_not_found")) {
    return "This reset link has expired or was already used. Request a new one.";
  }
  return "Something went wrong. Please try again.";
}
