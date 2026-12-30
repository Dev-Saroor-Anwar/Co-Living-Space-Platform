import { useEffect, useState } from "react";
import { ShieldCheck } from "lucide-react";
import { apiRequest } from "../api";
import { useAuth } from "../context/AuthContext";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";

export function ProfilePage() {
  const { user, refreshUser } = useAuth();
  const [profile, setProfile] = useState({
    name: "",
    phone: "",
    gender: "",
    occupation: "student",
    bio: ""
  });
  const [prefs, setPrefs] = useState({
    budget_min: 5000,
    budget_max: 20000,
    preferred_city: "",
    preferred_room_type: "any",
    gender_preference: "any",
    sleep_schedule: "flexible",
    cleanliness_level: 3,
    smoking: false,
    pets: false,
    work_from_home: false,
    guests_policy: "occasional"
  });
  const [idFile, setIdFile] = useState(null);
  const [idUploadedAt, setIdUploadedAt] = useState(null);
  const [complaints, setComplaints] = useState([]);
  const [complaintForm, setComplaintForm] = useState({ subject: "", description: "" });
  const [passwords, setPasswords] = useState({ current: "", next: "" });
  const [passwordResult, setPasswordResult] = useState(null);
  const [changingPassword, setChangingPassword] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    apiRequest("/profiles/me")
      .then((data) => {
        if (data.user) {
          setProfile({
            name: data.user.name || "",
            phone: data.user.phone || "",
            gender: data.user.gender || "",
            occupation: data.user.occupation || "student",
            bio: data.user.bio || ""
          });
          setIdUploadedAt(data.user.id_uploaded_at || null);
        }
        if (data.preferences) {
          setPrefs(data.preferences);
        }
      })
      .catch(() => {});

    apiRequest("/complaints/me")
      .then((data) => setComplaints(data.complaints || []))
      .catch(() => {});
  }, []);

  async function saveProfile(e) {
    e.preventDefault();
    setNotice("");
    setError("");
    try {
      await apiRequest("/profiles/me", {
        method: "PUT",
        body: JSON.stringify({ ...profile, gender: profile.gender || undefined })
      });
      await refreshUser();
      setNotice("Profile details updated.");
    } catch (err) {
      setError(err.message);
    }
  }

  async function savePreferences(e) {
    e.preventDefault();
    setNotice("");
    setError("");
    try {
      await apiRequest("/profiles/preferences", {
        method: "PUT",
        body: JSON.stringify({
          ...prefs,
          budget_min: Number(prefs.budget_min),
          budget_max: Number(prefs.budget_max),
          cleanliness_level: Number(prefs.cleanliness_level)
        })
      });
      setNotice("Roommate preferences saved.");
    } catch (err) {
      setError(err.message);
    }
  }

  async function submitVerification(e) {
    e.preventDefault();
    const form = e.currentTarget;
    setNotice("");
    setError("");
    if (idFile.size > 5 * 1024 * 1024) {
      setError("That file is over 5 MB. Upload a smaller one.");
      return;
    }
    try {
      await apiRequest("/profiles/verify", {
        method: "POST",
        headers: { "Content-Type": idFile.type },
        body: idFile
      });
      await refreshUser();
      form.reset();
      setIdFile(null);
      setIdUploadedAt(new Date().toISOString());
      setNotice("ID uploaded for admin review.");
    } catch (err) {
      setError(err.message);
    }
  }

  // Its result shows inside the card, because the page's own notice is out of
  // sight from there.
  async function changePassword(e) {
    e.preventDefault();
    setPasswordResult(null);
    setChangingPassword(true);
    try {
      const data = await apiRequest("/auth/change-password", {
        method: "POST",
        body: JSON.stringify({ current_password: passwords.current, new_password: passwords.next })
      });
      setPasswords({ current: "", next: "" });
      setPasswordResult({ ok: true, message: data.message });
    } catch (err) {
      setPasswordResult({ ok: false, message: err.message });
    } finally {
      setChangingPassword(false);
    }
  }

  async function submitComplaint(e) {
    e.preventDefault();
    setNotice("");
    setError("");
    try {
      const data = await apiRequest("/complaints", {
        method: "POST",
        body: JSON.stringify(complaintForm)
      });
      setComplaints((prev) => [data.complaint, ...prev]);
      setComplaintForm({ subject: "", description: "" });
      setNotice("Support ticket submitted.");
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Badge tone="purple">Account Settings</Badge>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">
            My Profile and Preferences
          </h1>
        </div>
        <Badge tone={user?.verification_status === "verified" ? "emerald" : "blue"}>
          <ShieldCheck className="mr-1 h-3.5 w-3.5" />
          Status: {user?.verification_status}
        </Badge>
      </div>

      {notice && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
          {notice}
        </div>
      )}
      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
          {error}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-6">
          <h2 className="text-lg font-bold text-slate-950">Personal Details</h2>
          <form onSubmit={saveProfile} className="mt-4 space-y-3.5">
            <div>
              <label htmlFor="profile-name" className="block text-xs font-medium text-slate-700">Name</label>
              <input
                id="profile-name"
                type="text"
                required
                value={profile.name}
                onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-slate-900 focus:bg-white"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="profile-phone" className="block text-xs font-medium text-slate-700">Phone</label>
                <input
                id="profile-phone"
                  type="text"
                  value={profile.phone}
                  onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-slate-900 focus:bg-white"
                />
              </div>
              <div>
                <label htmlFor="profile-occupation" className="block text-xs font-medium text-slate-700">Occupation</label>
                <select
                id="profile-occupation"
                  value={profile.occupation}
                  onChange={(e) => setProfile({ ...profile, occupation: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-slate-900 focus:bg-white"
                >
                  <option value="student">Student</option>
                  <option value="professional">Working Professional</option>
                </select>
              </div>
            </div>
            <div>
              <label htmlFor="profile-gender" className="block text-xs font-medium text-slate-700">Gender</label>
              <select
                id="profile-gender"
                required
                value={profile.gender}
                onChange={(e) => setProfile({ ...profile, gender: e.target.value })}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-slate-900 focus:bg-white"
              >
                <option value="" disabled>Choose one</option>
                <option value="female">Female</option>
                <option value="male">Male</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div>
              <label htmlFor="profile-short-bio" className="block text-xs font-medium text-slate-700">Short Bio</label>
              <textarea
                id="profile-short-bio"
                rows={3}
                value={profile.bio}
                onChange={(e) => setProfile({ ...profile, bio: e.target.value })}
                placeholder="Tell roommates or hosts about your routine..."
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-slate-900 focus:bg-white"
              />
            </div>
            <Button type="submit" size="sm">Save profile</Button>
          </form>
        </Card>

        <Card className="p-6 space-y-6">
          <div>
            <h2 className="text-lg font-bold text-slate-950">Profile Verification</h2>
            <p className="mt-1 text-xs text-slate-600">
              Upload a government or student ID (JPG, PNG or PDF, up to 5 MB). It is stored
              encrypted, and only admins can open it.
            </p>
            {idUploadedAt && (
              <p className="mt-2 text-xs text-slate-700">
                Last uploaded on {new Date(idUploadedAt).toLocaleDateString()}. A new upload replaces it
                and needs a new review.
              </p>
            )}
            <form onSubmit={submitVerification} className="mt-4 space-y-3">
              <input
                type="file"
                required
                aria-label="ID document"
                accept="image/jpeg,image/png,application/pdf"
                onChange={(e) => setIdFile(e.target.files[0] || null)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-slate-900 focus:bg-white"
              />
              <Button type="submit" variant="secondary" size="sm">
                Submit for verification
              </Button>
            </form>
          </div>

          <div className="border-t border-slate-100 pt-5">
            <h2 className="text-lg font-bold text-slate-950">Report an Issue</h2>
            <form onSubmit={submitComplaint} className="mt-3 space-y-2.5">
              <input
                type="text"
                required
                value={complaintForm.subject}
                onChange={(e) =>
                  setComplaintForm({ ...complaintForm, subject: e.target.value })
                }
                placeholder="Subject"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-slate-900 focus:bg-white"
              />
              <textarea
                rows={2}
                required
                value={complaintForm.description}
                onChange={(e) =>
                  setComplaintForm({ ...complaintForm, description: e.target.value })
                }
                placeholder="Describe the dispute or maintenance issue..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-slate-900 focus:bg-white"
              />
              <Button type="submit" variant="secondary" size="sm">
                Submit ticket
              </Button>
            </form>
            {complaints.length > 0 && (
              <div className="mt-4 space-y-2">
                {complaints.map((c) => (
                  <div
                    key={c.id}
                    className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-xs"
                  >
                    <span className="font-medium text-slate-800">{c.subject}</span>
                    <Badge tone="neutral" className="capitalize">{c.status}</Badge>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Card>
      </div>

      {user?.role === "tenant" && (
        <Card className="p-6">
          <h2 className="text-lg font-bold text-slate-950">Roommate Preferences</h2>
          <p className="mt-1 text-xs text-slate-600">
            Used to calculate compatibility scores with other tenants.
          </p>
          <form onSubmit={savePreferences} className="mt-5 grid gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="profile-preferred-city" className="block text-xs font-medium text-slate-700">Preferred City</label>
              <input
                id="profile-preferred-city"
                type="text"
                value={prefs.preferred_city || ""}
                onChange={(e) => setPrefs({ ...prefs, preferred_city: e.target.value })}
                placeholder="Bengaluru"
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="profile-min-budget" className="block text-xs font-medium text-slate-700">Min Budget (₹)</label>
              <input
                id="profile-min-budget"
                type="number"
                value={prefs.budget_min}
                onChange={(e) => setPrefs({ ...prefs, budget_min: e.target.value })}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="profile-max-budget" className="block text-xs font-medium text-slate-700">Max Budget (₹)</label>
              <input
                id="profile-max-budget"
                type="number"
                value={prefs.budget_max}
                onChange={(e) => setPrefs({ ...prefs, budget_max: e.target.value })}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label htmlFor="profile-room-type" className="block text-xs font-medium text-slate-700">Room Type</label>
              <select
                id="profile-room-type"
                value={prefs.preferred_room_type}
                onChange={(e) => setPrefs({ ...prefs, preferred_room_type: e.target.value })}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
              >
                <option value="any">Any</option>
                <option value="shared">Shared</option>
                <option value="private">Private</option>
              </select>
            </div>
            <div>
              <label htmlFor="profile-sleep-schedule" className="block text-xs font-medium text-slate-700">Sleep Schedule</label>
              <select
                id="profile-sleep-schedule"
                value={prefs.sleep_schedule}
                onChange={(e) => setPrefs({ ...prefs, sleep_schedule: e.target.value })}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
              >
                <option value="early_bird">Early Bird</option>
                <option value="night_owl">Night Owl</option>
                <option value="flexible">Flexible</option>
              </select>
            </div>
            <div>
              <label htmlFor="profile-cleanliness-1-to-5" className="block text-xs font-medium text-slate-700">Cleanliness (1 to 5)</label>
              <input
                id="profile-cleanliness-1-to-5"
                type="number"
                min={1}
                max={5}
                value={prefs.cleanliness_level}
                onChange={(e) => setPrefs({ ...prefs, cleanliness_level: e.target.value })}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label htmlFor="profile-guests" className="block text-xs font-medium text-slate-700">Guests at Home</label>
              <select
                id="profile-guests"
                value={prefs.guests_policy}
                onChange={(e) => setPrefs({ ...prefs, guests_policy: e.target.value })}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
              >
                <option value="rarely">Rarely</option>
                <option value="occasional">Occasionally</option>
                <option value="often">Often</option>
              </select>
            </div>
            <div>
              <label htmlFor="profile-roommate-gender" className="block text-xs font-medium text-slate-700">Preferred Roommate Gender</label>
              <select
                id="profile-roommate-gender"
                value={prefs.gender_preference}
                onChange={(e) => setPrefs({ ...prefs, gender_preference: e.target.value })}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
              >
                <option value="any">Any</option>
                <option value="female">Female</option>
                <option value="male">Male</option>
              </select>
            </div>

            <div className="sm:col-span-3 flex flex-wrap gap-5 pt-1 text-xs font-medium text-slate-700">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={Boolean(prefs.smoking)}
                  onChange={(e) => setPrefs({ ...prefs, smoking: e.target.checked })}
                />
                Smoking friendly
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={Boolean(prefs.pets)}
                  onChange={(e) => setPrefs({ ...prefs, pets: e.target.checked })}
                />
                Pets allowed
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={Boolean(prefs.work_from_home)}
                  onChange={(e) => setPrefs({ ...prefs, work_from_home: e.target.checked })}
                />
                Work from home
              </label>
            </div>

            <div className="sm:col-span-3">
              <Button type="submit" size="sm">Save roommate preferences</Button>
            </div>
          </form>
        </Card>
      )}

      <Card className="p-6">
        <h2 className="text-lg font-bold text-slate-950">Change Password</h2>
        <form onSubmit={changePassword} className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="profile-current-password" className="block text-xs font-medium text-slate-700">Current password</label>
            <input
              id="profile-current-password"
              type="password"
              autoComplete="current-password"
              required
              value={passwords.current}
              onChange={(e) => setPasswords({ ...passwords, current: e.target.value })}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-slate-900 focus:bg-white"
            />
          </div>
          <div>
            <label htmlFor="profile-new-password" className="block text-xs font-medium text-slate-700">New password (min 6 characters)</label>
            <input
              id="profile-new-password"
              type="password"
              autoComplete="new-password"
              required
              minLength={6}
              value={passwords.next}
              onChange={(e) => setPasswords({ ...passwords, next: e.target.value })}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-slate-900 focus:bg-white"
            />
          </div>
          {passwordResult && (
            <div
              role={passwordResult.ok ? "status" : "alert"}
              className={`sm:col-span-2 rounded-2xl border px-4 py-3 text-xs font-medium ${
                passwordResult.ok
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                  : "border-rose-200 bg-rose-50 text-rose-700"
              }`}
            >
              {passwordResult.message}
            </div>
          )}
          <div className="sm:col-span-2">
            <Button type="submit" size="sm" disabled={changingPassword}>
              {changingPassword ? "Changing..." : "Change password"}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
