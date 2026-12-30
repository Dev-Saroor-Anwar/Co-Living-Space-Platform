import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { apiRequest } from "../api";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";

const RESEND_COOLDOWN_SECONDS = 60;
const INPUT_CLASS =
  "mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none focus:border-slate-900 focus:bg-white";

// Two steps on one page: ask for a code by email, then enter it with a new
// password. The page never says whether the email is registered.
export function ForgotPasswordPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [step, setStep] = useState("email");
  const [email, setEmail] = useState(location.state?.email || "");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const [saving, setSaving] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = setTimeout(() => setCooldown((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  async function sendCode(e) {
    e?.preventDefault();
    setError("");
    setNotice("");
    setSending(true);
    try {
      const data = await apiRequest("/auth/forgot-password", {
        method: "POST",
        body: JSON.stringify({ email })
      });
      setCode("");
      setNotice(`${data.message} It expires after 10 minutes.`);
      setCooldown(RESEND_COOLDOWN_SECONDS);
      setStep("reset");
    } catch (err) {
      setError(err.message || "Could not send the code");
      if (err.data?.retry_after) setCooldown(err.data.retry_after);
    } finally {
      setSending(false);
    }
  }

  async function resetPassword(e) {
    e.preventDefault();
    setError("");
    setNotice("");
    setSaving(true);
    try {
      const data = await apiRequest("/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({ email, code, password })
      });
      navigate("/login", {
        replace: true,
        state: { notice: data.message, email, from: location.state?.from }
      });
    } catch (err) {
      setError(err.message || "Could not reset the password");
    } finally {
      setSaving(false);
    }
  }

  function changeEmail() {
    setStep("email");
    setCode("");
    setNotice("");
    setError("");
    setCooldown(0);
  }

  return (
    <div className="mx-auto max-w-md px-4 py-12 sm:px-6">
      <Card className="p-7 sm:p-8">
        <Badge tone="purple">Account Help</Badge>
        <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-950">
          Reset your password
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          {step === "email" ? (
            "Enter your account's email address and we'll send you a 6-digit code."
          ) : (
            <>
              Enter the 6-digit code for{" "}
              <span className="font-semibold text-slate-900">{email}</span> and choose a new
              password. Check your spam folder if you don't see the email.
            </>
          )}
        </p>

        <div aria-live="polite">
          {notice && (
            <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
              {notice}
            </div>
          )}
          {error && (
            <div role="alert" className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
              {error}
            </div>
          )}
        </div>

        {step === "email" ? (
          <form onSubmit={sendCode} className="mt-6 space-y-4">
            <div>
              <label htmlFor="forgot-email" className="block text-xs font-medium text-slate-700">
                Email address
              </label>
              <input
                id="forgot-email"
                type="email"
                autoComplete="email"
                autoFocus
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className={INPUT_CLASS}
              />
            </div>
            <Button type="submit" disabled={sending} className="w-full" size="lg">
              {sending ? "Sending..." : "Send code"}
            </Button>
          </form>
        ) : (
          <>
            <form onSubmit={resetPassword} className="mt-6 space-y-4">
              <div>
                <label htmlFor="reset-code" className="block text-xs font-medium text-slate-700">
                  Reset code
                </label>
                <input
                  id="reset-code"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  autoFocus
                  required
                  pattern="\d{6}"
                  maxLength={6}
                  title="Enter the 6-digit code"
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  placeholder="123456"
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-center text-2xl font-bold tracking-[0.5em] outline-none focus:border-slate-900 focus:bg-white"
                />
              </div>
              <div>
                <label htmlFor="reset-password" className="block text-xs font-medium text-slate-700">
                  New password (min 6 characters)
                </label>
                <input
                  id="reset-password"
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Create a new password"
                  className={INPUT_CLASS}
                />
              </div>
              <Button type="submit" disabled={saving} className="w-full" size="lg">
                {saving ? "Saving..." : "Set new password"}
              </Button>
            </form>

            <div className="mt-5 flex items-center justify-between text-xs text-slate-600">
              <button
                type="button"
                onClick={changeEmail}
                className="min-h-9 font-semibold text-slate-950 hover:underline cursor-pointer"
              >
                Use a different email
              </button>
              <button
                type="button"
                onClick={() => sendCode()}
                disabled={sending || cooldown > 0}
                className="min-h-9 font-semibold text-slate-950 hover:underline disabled:cursor-not-allowed disabled:text-slate-500 disabled:no-underline cursor-pointer"
              >
                {sending ? "Sending..." : cooldown > 0 ? `Resend in ${cooldown}s` : "Resend code"}
              </button>
            </div>
          </>
        )}

        <p className="mt-6 text-center text-xs text-slate-600">
          Remembered it?{" "}
          <Link to="/login" className="font-semibold text-slate-950 hover:underline">
            Back to sign in
          </Link>
        </p>
      </Card>
    </div>
  );
}
