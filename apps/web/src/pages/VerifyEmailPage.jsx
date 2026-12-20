import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";

const RESEND_COOLDOWN_SECONDS = 60;

export function VerifyEmailPage() {
  const { verifyEmail, resendVerification } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const [email, setEmail] = useState(searchParams.get("email") || "");
  const [code, setCode] = useState("");
  const [notice, setNotice] = useState(location.state?.message || "");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  // Arriving from sign-up or login means a code was just sent, so start the
  // resend countdown, unless sign-up reported the email failed to send.
  const [cooldown, setCooldown] = useState(
    location.state && location.state.emailSent !== false ? RESEND_COOLDOWN_SECONDS : 0
  );
  // If sign-up couldn't send the email, show that as an error, not a success notice.
  useEffect(() => {
    if (location.state?.emailSent === false) {
      setNotice("");
      setError(location.state.message);
    }
  }, [location.state]);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = setTimeout(() => setCooldown((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  async function handleVerify(e) {
    e.preventDefault();
    setError("");
    setNotice("");
    setSubmitting(true);
    try {
      const user = await verifyEmail(email, code);
      const from = location.state?.from;
      if (from) navigate(from, { replace: true });
      else if (user.role === "owner") navigate("/owner", { replace: true });
      else navigate("/profile", { replace: true });
    } catch (err) {
      setError(err.message || "Verification failed");
      if (err.code === "ALREADY_VERIFIED") {
        setTimeout(() => navigate("/login"), 1500);
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResend() {
    setError("");
    setNotice("");
    setResending(true);
    try {
      await resendVerification(email);
      setCode("");
      setNotice(`A new code was sent to ${email}. Codes expire after 10 minutes.`);
      setCooldown(RESEND_COOLDOWN_SECONDS);
    } catch (err) {
      setError(err.message || "Could not resend the code");
      if (err.data?.retry_after) setCooldown(err.data.retry_after);
    } finally {
      setResending(false);
    }
  }

  const hasEmailFromLink = Boolean(searchParams.get("email"));

  return (
    <div className="mx-auto max-w-md px-4 py-12 sm:px-6">
      <Card className="p-7 sm:p-8">
        <Badge tone="blue">One last step</Badge>
        <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-950">
          Verify your email
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          {hasEmailFromLink ? (
            <>
              Enter the 6-digit code we sent to{" "}
              <span className="font-semibold text-slate-900">{email}</span>. Check your spam
              folder if you don't see it.
            </>
          ) : (
            "Enter your email and the 6-digit code we sent you."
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

        <form onSubmit={handleVerify} className="mt-6 space-y-4">
          {!hasEmailFromLink && (
            <div>
              <label htmlFor="verify-email" className="block text-xs font-medium text-slate-700">
                Email address
              </label>
              <input
                id="verify-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none focus:border-slate-900 focus:bg-white"
              />
            </div>
          )}

          <div>
            <label htmlFor="verify-code" className="block text-xs font-medium text-slate-700">
              Verification code
            </label>
            <input
              id="verify-code"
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

          <Button
            type="submit"
            disabled={submitting || code.length !== 6 || !email}
            className="w-full"
            size="lg"
          >
            {submitting ? "Verifying..." : "Verify and sign in"}
          </Button>
        </form>

        <div className="mt-5 flex items-center justify-between text-xs text-slate-600">
          <span>Didn't get a code?</span>
          <button
            type="button"
            onClick={handleResend}
            disabled={!email || resending || cooldown > 0}
            className="font-semibold text-slate-950 hover:underline disabled:cursor-not-allowed disabled:text-slate-500 disabled:no-underline cursor-pointer"
          >
            {resending ? "Sending..." : cooldown > 0 ? `Resend in ${cooldown}s` : "Resend code"}
          </button>
        </div>

        <p className="mt-6 text-center text-xs text-slate-600">
          Wrong email?{" "}
          <Link to="/register" className="font-semibold text-slate-950 hover:underline">
            Sign up again
          </Link>
        </p>
      </Card>
    </div>
  );
}
