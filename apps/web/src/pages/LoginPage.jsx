import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";

// Quick-fill buttons for the seeded tenant and owner demo accounts. There is
// deliberately no admin button: admins sign in by typing their credentials.
// They only appear in local development (npm run dev). A production build hides them unless
// VITE_SHOW_DEMO_ACCOUNTS=true is set, e.g. for a reviewer demo.
const SHOW_DEMO_ACCOUNTS =
  import.meta.env.DEV || import.meta.env.VITE_SHOW_DEMO_ACCOUNTS === "true";

export function LoginPage() {
  const { login, resendVerification } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState(location.state?.email || "");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const redirectTo = location.state?.from;
  // Set after a password reset.
  const notice = location.state?.notice;

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      const user = await login(email, password);
      if (redirectTo) {
        navigate(redirectTo, { replace: true });
      } else if (user.role === "admin") {
        navigate("/admin");
      } else if (user.role === "owner") {
        navigate("/owner");
      } else {
        navigate("/spaces");
      }
    } catch (err) {
      if (err.code === "EMAIL_NOT_VERIFIED") {
        // Send a fresh code on the way to the verify page. A cooldown error just
        // means a recent code is still valid, so it's safe to ignore here.
        let message = "Your email isn't verified yet. We sent you a new code.";
        try {
          await resendVerification(err.data.email);
        } catch (resendErr) {
          message = resendErr.code === "RESEND_COOLDOWN"
            ? "Your email isn't verified yet. Enter the code we sent you recently."
            : resendErr.message;
        }
        navigate(`/verify-email?email=${encodeURIComponent(err.data.email)}`, {
          state: { message, from: redirectTo }
        });
        return;
      }
      setError(err.message || "Unable to sign in");
    } finally {
      setSubmitting(false);
    }
  }

  function fillDemo(demoEmail) {
    setEmail(demoEmail);
    setPassword("Password@123");
  }

  return (
    <div className="mx-auto max-w-md px-4 py-12 sm:px-6">
      <Card className="p-7 sm:p-8">
        <Badge tone="purple">Welcome Back</Badge>
        <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-950">
          Sign in to CoLiving
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Access your shared room bookings, roommate matches, or property dashboard.
        </p>

        {notice && !error && (
          <div role="status" className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
            {notice}
          </div>
        )}
        {error && (
          <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="login-email-address" className="block text-xs font-medium text-slate-700">
              Email address
            </label>
            <input
                id="login-email-address"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none focus:border-slate-900 focus:bg-white"
            />
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label htmlFor="login-password" className="block text-xs font-medium text-slate-700">
                Password
              </label>
              <Link
                to="/forgot-password"
                state={{ email, from: redirectTo }}
                className="-my-2.5 py-2.5 text-xs font-semibold text-slate-950 hover:underline"
              >
                Forgot password?
              </Link>
            </div>
            <input
                id="login-password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none focus:border-slate-900 focus:bg-white"
            />
          </div>

          <Button type="submit" disabled={submitting} className="w-full" size="lg">
            {submitting ? "Signing in..." : "Sign in"}
          </Button>
        </form>

        {SHOW_DEMO_ACCOUNTS && (
        <div className="mt-6 border-t border-slate-100 pt-5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Demo Accounts (Seed Data)
          </p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => fillDemo("ananya@coliving.local")}
              className="min-h-9 rounded-full border border-slate-200 bg-slate-50 px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              Tenant
            </button>
            <button
              type="button"
              onClick={() => fillDemo("arjun.owner@coliving.local")}
              className="min-h-9 rounded-full border border-slate-200 bg-slate-50 px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              Owner
            </button>
          </div>
        </div>
        )}

        <p className="mt-6 text-center text-xs text-slate-600">
          New here?{" "}
          <Link to="/register" className="font-semibold text-slate-950 hover:underline">
            Create an account
          </Link>
        </p>
      </Card>
    </div>
  );
}
