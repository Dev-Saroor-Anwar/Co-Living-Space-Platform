import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";

export function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    role: "tenant",
    phone: "",
    gender: "",
    occupation: "student"
  });
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  function updateField(key, value) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      const data = await register(form);
      navigate(`/verify-email?email=${encodeURIComponent(data.email)}`, {
        state: { emailSent: data.email_sent, message: data.message }
      });
    } catch (err) {
      setError(err.message || "Registration failed");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-lg px-4 py-12 sm:px-6">
      <Card className="p-7 sm:p-8">
        <Badge tone="blue">Get Started</Badge>
        <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-950">
          Create your CoLiving account
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Join as a tenant to find verified rooms and roommates, or as a property owner.
        </p>

        {error && (
          <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div className="grid grid-cols-2 gap-2.5">
            {["tenant", "owner"].map((roleOption) => (
              <button
                key={roleOption}
                type="button"
                onClick={() => updateField("role", roleOption)}
                className={`rounded-2xl border px-4 py-3 text-left text-xs font-semibold capitalize transition-colors cursor-pointer ${
                  form.role === roleOption
                    ? "border-slate-950 bg-slate-950 text-white"
                    : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                }`}
              >
                {roleOption === "tenant" ? "Tenant / Student" : "Property Owner"}
              </button>
            ))}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="register-full-name" className="block text-xs font-medium text-slate-700">
                Full name
              </label>
              <input
                id="register-full-name"
                type="text"
                required
                value={form.name}
                onChange={(e) => updateField("name", e.target.value)}
                placeholder="Alex Johnson"
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none focus:border-slate-900 focus:bg-white"
              />
            </div>

            <div>
              <label htmlFor="register-phone-number" className="block text-xs font-medium text-slate-700">
                Phone number
              </label>
              <input
                id="register-phone-number"
                type="tel"
                value={form.phone}
                onChange={(e) => updateField("phone", e.target.value)}
                placeholder="+91 9876543210"
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none focus:border-slate-900 focus:bg-white"
              />
            </div>
          </div>

          <div>
            <label htmlFor="register-email-address" className="block text-xs font-medium text-slate-700">
              Email address
            </label>
            <input
                id="register-email-address"
              type="email"
              required
              value={form.email}
              onChange={(e) => updateField("email", e.target.value)}
              placeholder="alex@example.com"
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none focus:border-slate-900 focus:bg-white"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="register-gender" className="block text-xs font-medium text-slate-700">
                Gender
              </label>
              <select
                id="register-gender"
                required
                value={form.gender}
                onChange={(e) => updateField("gender", e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none focus:border-slate-900 focus:bg-white"
              >
                <option value="" disabled>Choose one</option>
                <option value="female">Female</option>
                <option value="male">Male</option>
                <option value="other">Other</option>
              </select>
            </div>

            <div>
              <label htmlFor="register-occupation" className="block text-xs font-medium text-slate-700">
                Occupation
              </label>
              <select
                id="register-occupation"
                value={form.occupation}
                onChange={(e) => updateField("occupation", e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none focus:border-slate-900 focus:bg-white"
              >
                <option value="student">Student</option>
                <option value="professional">Working Professional</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="register-password-min-6-characters" className="block text-xs font-medium text-slate-700">
              Password (min 6 characters)
            </label>
            <input
                id="register-password-min-6-characters"
              type="password"
              required
              minLength={6}
              value={form.password}
              onChange={(e) => updateField("password", e.target.value)}
              placeholder="Create a password"
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none focus:border-slate-900 focus:bg-white"
            />
          </div>

          <Button type="submit" disabled={submitting} className="w-full" size="lg">
            {submitting ? "Creating account..." : "Create account"}
          </Button>
        </form>

        <p className="mt-6 text-center text-xs text-slate-600">
          Already have an account?{" "}
          <Link to="/login" className="font-semibold text-slate-950 hover:underline">
            Sign in
          </Link>
        </p>
      </Card>
    </div>
  );
}
