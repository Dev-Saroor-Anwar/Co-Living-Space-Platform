import { useCallback, useEffect, useRef, useState } from "react";
import { apiRequest, downloadFile } from "../api";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { formatDate } from "../utils/date";

function KpiCard({ label, value, detail }) {
  return (
    <Card className="p-5">
      <p className="text-xs text-slate-600">{label}</p>
      <p className="mt-1 text-2xl font-bold text-slate-950">{value}</p>
      <p className="mt-1 text-[11px] text-slate-500">{detail}</p>
    </Card>
  );
}

const demandTones = {
  high: "bg-rose-100 text-rose-800 border-rose-200",
  medium: "bg-amber-100 text-amber-800 border-amber-200",
  low: "bg-slate-100 text-slate-700 border-slate-200"
};

function DemandInsights({ demand }) {
  if (!demand) return null;
  const { cities, room_types: roomTypes } = demand;

  return (
    <Card className="p-5">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
        <h2 className="text-base font-semibold text-slate-950">Occupancy and demand by city</h2>
        <p className="text-[11px] text-slate-500">
          Demand compares booking requests in the last 30 days with open beds
        </p>
      </div>

      {cities.length === 0 ? (
        <p className="mt-4 text-sm text-slate-600">No listings or booking requests yet.</p>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-600">
                <th className="py-2 pr-3 font-medium">City</th>
                <th className="py-2 pr-3 text-right font-medium">Listings</th>
                <th className="py-2 pr-3 text-right font-medium">Open beds</th>
                <th className="py-2 pr-3 text-right font-medium">Occupancy</th>
                <th className="py-2 pr-3 text-right font-medium">Requests (30 days)</th>
                <th className="py-2 pr-3 text-right font-medium">Pending</th>
                <th className="py-2 pr-3 text-right font-medium">Tenants interested</th>
                <th className="py-2 font-medium">Demand</th>
              </tr>
            </thead>
            <tbody>
              {cities.map((c) => (
                <tr key={c.city} className="border-b border-slate-100 last:border-0">
                  <td className="py-2.5 pr-3 font-medium text-slate-900">{c.city}</td>
                  <td className="py-2.5 pr-3 text-right tabular-nums">{c.listings}</td>
                  <td className="py-2.5 pr-3 text-right tabular-nums">
                    {c.open_beds} <span className="text-slate-500">/ {c.total_beds}</span>
                  </td>
                  <td className="py-2.5 pr-3 text-right tabular-nums">{c.occupancy_rate}%</td>
                  <td className="py-2.5 pr-3 text-right tabular-nums">
                    {c.requests_30d}{" "}
                    <span className="text-slate-500">({c.requests_total} total)</span>
                  </td>
                  <td className="py-2.5 pr-3 text-right tabular-nums">{c.pending}</td>
                  <td className="py-2.5 pr-3 text-right tabular-nums">{c.interested_tenants}</td>
                  <td className="py-2.5">
                    <span
                      className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold capitalize ${demandTones[c.demand_level]}`}
                    >
                      {c.demand_level}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {roomTypes.length > 0 && (
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          {roomTypes.map((t) => (
            <div key={t.room_type} className="rounded-2xl bg-slate-50 px-4 py-3">
              <p className="text-xs capitalize text-slate-600">{t.room_type} rooms</p>
              <p className="mt-0.5 text-sm text-slate-700">
                <span className="font-semibold text-slate-950">{t.occupancy_rate}%</span> occupied
                {" · "}
                {t.occupied_beds} of {t.total_beds} beds
                {" · "}
                {t.requests_total} booking requests
              </p>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

export function AdminDashboardPage() {
  const [tab, setTab] = useState("users");
  const [kpis, setKpis] = useState(null);
  const [demand, setDemand] = useState(null);
  const [users, setUsers] = useState([]);
  const [properties, setProperties] = useState([]);
  const [amenities, setAmenities] = useState([]);
  const [complaints, setComplaints] = useState([]);
  const [newAmenity, setNewAmenity] = useState({ name: "", category: "essentials" });
  const [rename, setRename] = useState({ from: "", to: "" });
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");

  const latestLoad = useRef(0);

  const loadAdminData = useCallback(async () => {
    // Loads can overlap (focus, tab switch, after an action); only the newest one counts.
    const loadId = ++latestLoad.current;
    try {
      const [kpiRes, demandRes, userRes, propRes, amenRes, compRes] = await Promise.all([
        apiRequest("/admin/kpis"),
        apiRequest("/admin/demand"),
        apiRequest("/admin/users"),
        apiRequest("/admin/properties"),
        apiRequest("/admin/amenities"),
        apiRequest("/admin/complaints")
      ]);
      if (loadId !== latestLoad.current) return;
      setKpis(kpiRes.kpis);
      setDemand(demandRes);
      setUsers(userRes.users || []);
      setProperties(propRes.properties || []);
      setAmenities(amenRes.amenities || []);
      setComplaints(compRes.complaints || []);
      setError("");
    } catch (err) {
      if (loadId !== latestLoad.current) return;
      setError(err.message || "Failed to load admin console");
    }
  }, []);

  // Refresh on opening the page and when the browser window regains focus.
  useEffect(() => {
    loadAdminData();
    window.addEventListener("focus", loadAdminData);
    return () => window.removeEventListener("focus", loadAdminData);
  }, [loadAdminData]);

  function openTab(id) {
    setTab(id);
    setActionError("");
    loadAdminData();
  }

  // Runs an admin action, then reloads. A failure is shown and keeps the page as it was.
  async function run(path, method, body) {
    setActionError("");
    try {
      await apiRequest(`/admin${path}`, { method, body: body && JSON.stringify(body) });
      loadAdminData();
      return true;
    } catch (err) {
      setActionError(err.message || "Something went wrong");
      return false;
    }
  }

  const verifyUser = (id, verification_status) =>
    run(`/users/${id}/verify`, "PATCH", { verification_status });
  const toggleUserActive = (id, is_active) => run(`/users/${id}/status`, "PATCH", { is_active });
  const updatePropertyApproval = (id, approval_status) =>
    run(`/properties/${id}/approval`, "PATCH", { approval_status });
  const deleteAmenity = (id) => run(`/amenities/${id}`, "DELETE");
  const updateComplaint = (id, status) => run(`/complaints/${id}`, "PATCH", { status });

  async function openDocument(user) {
    setActionError("");
    try {
      await downloadFile(`/admin/users/${user.id}/document`, `id-user-${user.id}`);
    } catch (err) {
      setActionError(err.message);
    }
  }

  async function addAmenity(e) {
    e.preventDefault();
    if (await run("/amenities", "POST", newAmenity)) {
      setNewAmenity({ name: "", category: newAmenity.category });
    }
  }

  async function renameCategory(e) {
    e.preventDefault();
    if (await run("/amenity-categories", "PATCH", rename)) setRename({ from: "", to: "" });
  }

  const categories = [...new Set(amenities.map((a) => a.category))].sort();

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 space-y-6">
      <div>
        <Badge tone="purple">Admin Console</Badge>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">
          Platform Governance and KPIs
        </h1>
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
          {error}
        </div>
      )}

      {kpis && (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <KpiCard
              label="Registered Users"
              value={kpis.total_users}
              detail={`${kpis.verified_users} verified`}
            />
            <KpiCard
              label="Monthly Active Users"
              value={kpis.monthly_active_users}
              detail="Signed in or used the app in the last 30 days"
            />
            <KpiCard
              label="Profile Completion"
              value={`${kpis.profile_completion_rate}%`}
              detail={`${kpis.completed_profiles} of ${kpis.profile_users} tenants and owners have phone, gender, occupation and bio`}
            />
            <KpiCard
              label="Successful Roommate Matches"
              value={kpis.successful_matches}
              detail="Pairs of tenants with approved bookings in the same property"
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <KpiCard
              label="Approved Properties"
              value={`${kpis.approved_properties} / ${kpis.total_properties}`}
              detail={`${kpis.pending_properties} pending review`}
            />
            <KpiCard
              label="Occupancy Rate"
              value={`${kpis.occupancy_rate}%`}
              detail="Occupied beds across all rooms"
            />
            <KpiCard
              label="Booking Conversion"
              value={`${kpis.booking_conversion_rate}%`}
              detail={`Approved out of ${kpis.total_bookings} booking requests`}
            />
          </div>
        </div>
      )}

      <DemandInsights demand={demand} />

      <div className="flex flex-wrap gap-2">
        {[
          { id: "users", label: "Users & Verification" },
          { id: "properties", label: "Property Approvals" },
          { id: "amenities", label: "Amenities" },
          { id: "complaints", label: "Complaints & Disputes" }
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => openTab(item.id)}
            className={`min-h-9 rounded-full px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
              tab === item.id
                ? "bg-slate-950 text-white"
                : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {actionError && (
        <div role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
          {actionError}
        </div>
      )}

      {tab === "users" && (
        <Card className="p-6 space-y-3">
          {users.map((u) => (
            <div
              key={u.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-100 bg-slate-50 p-4"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-slate-950">{u.name}</span>
                  <Badge tone="neutral" className="capitalize">{u.role}</Badge>
                  <Badge
                    tone={u.verification_status === "verified" ? "emerald" : "blue"}
                    className="capitalize"
                  >
                    {u.verification_status}
                  </Badge>
                </div>
                <p className="mt-0.5 text-xs text-slate-600">
                  {u.email} {u.id_document_url ? `| Doc: ${u.id_document_url}` : ""}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {u.has_id_document && (
                  <Button variant="secondary" size="sm" onClick={() => openDocument(u)}>
                    Download ID
                  </Button>
                )}
                {u.verification_status !== "verified" && (
                  <Button size="sm" onClick={() => verifyUser(u.id, "verified")}>
                    Verify
                  </Button>
                )}
                {u.verification_status === "pending" && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => verifyUser(u.id, "rejected")}
                  >
                    Reject ID
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => toggleUserActive(u.id, !u.is_active)}
                >
                  {u.is_active ? "Deactivate" : "Activate"}
                </Button>
              </div>
            </div>
          ))}
        </Card>
      )}

      {tab === "properties" && (
        <Card className="p-6 space-y-3">
          {properties.map((p) => (
            <div
              key={p.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-100 bg-slate-50 p-4"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-slate-950">{p.name}</span>
                  <Badge
                    tone={p.approval_status === "approved" ? "emerald" : "blue"}
                    className="capitalize"
                  >
                    {p.approval_status}
                  </Badge>
                </div>
                <p className="mt-0.5 text-xs text-slate-600">
                  {p.address}, {p.city} | Host: {p.owner_name} ({p.owner_email}),{" "}
                  {p.owner_verification === "verified" ? "ID verified" : "ID not verified"}
                </p>
                <details className="mt-1 text-xs text-slate-600">
                  <summary className="cursor-pointer py-2 font-semibold text-slate-800">
                    Listing details ({p.rooms.length} room{p.rooms.length === 1 ? "" : "s"})
                  </summary>
                  <div className="space-y-1">
                    <p>{p.description || "No description."}</p>
                    <p>For: {{ coed: "Co-ed", female: "Female only", male: "Male only" }[p.gender_preference]}</p>
                    <p>House rules: {p.house_rules || "None given"}</p>
                    <p>Amenities: {p.amenities.join(", ") || "None given"}</p>
                    <ul className="list-disc pl-4">
                      {p.rooms.map((r) => (
                        <li key={r.id}>
                          {r.title}: {r.room_type}, ₹{r.rent_monthly}/mo, deposit ₹{r.deposit_amount},{" "}
                          {r.capacity} bed{r.capacity === 1 ? "" : "s"}, from {formatDate(r.available_from)}
                        </li>
                      ))}
                    </ul>
                  </div>
                </details>
              </div>
              <div className="flex gap-2">
                {p.approval_status !== "approved" && (
                  <Button
                    size="sm"
                    onClick={() => updatePropertyApproval(p.id, "approved")}
                  >
                    Approve
                  </Button>
                )}
                {p.approval_status !== "rejected" && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => updatePropertyApproval(p.id, "rejected")}
                  >
                    Reject
                  </Button>
                )}
              </div>
            </div>
          ))}
        </Card>
      )}

      {tab === "amenities" && (
        <Card className="p-6 space-y-4">
          <form onSubmit={addAmenity} className="flex flex-wrap gap-2">
            <input
              type="text"
              required
              placeholder="Amenity name"
              value={newAmenity.name}
              onChange={(e) => setNewAmenity({ ...newAmenity, name: e.target.value })}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
            />
            <input
              type="text"
              required
              maxLength={40}
              list="amenity-categories"
              aria-label="Category"
              placeholder="Category (pick or type a new one)"
              value={newAmenity.category}
              onChange={(e) => setNewAmenity({ ...newAmenity, category: e.target.value })}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
            />
            <datalist id="amenity-categories">
              {categories.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
            <Button type="submit" size="sm">Add amenity</Button>
          </form>

          <form onSubmit={renameCategory} className="flex flex-wrap gap-2">
            <select
              required
              aria-label="Category to rename"
              value={rename.from}
              onChange={(e) => setRename({ ...rename, from: e.target.value })}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm capitalize"
            >
              <option value="">Category to rename</option>
              {categories.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <input
              type="text"
              required
              maxLength={40}
              aria-label="New category name"
              placeholder="New category name"
              value={rename.to}
              onChange={(e) => setRename({ ...rename, to: e.target.value })}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
            />
            <Button type="submit" variant="secondary" size="sm">Rename category</Button>
          </form>

          <div className="flex flex-wrap gap-2">
            {amenities.map((a) => (
              <div
                key={a.id}
                className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs"
              >
                <span className="font-medium text-slate-800">{a.name}</span>
                <span className="text-slate-500">({a.category})</span>
                <button
                  type="button"
                  onClick={() => deleteAmenity(a.id)}
                  className="text-rose-600 hover:underline cursor-pointer"
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
        </Card>
      )}

      {tab === "complaints" && (
        <Card className="p-6 space-y-3">
          {complaints.length === 0 ? (
            <p className="text-xs text-slate-600">No complaints reported.</p>
          ) : (
            complaints.map((c) => (
              <div
                key={c.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-100 bg-slate-50 p-4"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-slate-950">{c.subject}</span>
                    <Badge tone="neutral" className="capitalize">{c.status}</Badge>
                  </div>
                  <p className="mt-1 text-xs text-slate-600">{c.description}</p>
                  <p className="mt-1 text-[11px] text-slate-500">
                    Reported by {c.reporter_name} ({c.reporter_email})
                  </p>
                </div>
                <div className="flex gap-2">
                  {c.status !== "in_review" && (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => updateComplaint(c.id, "in_review")}
                    >
                      In review
                    </Button>
                  )}
                  {c.status !== "resolved" && (
                    <Button
                      size="sm"
                      onClick={() => updateComplaint(c.id, "resolved")}
                    >
                      Resolve
                    </Button>
                  )}
                </div>
              </div>
            ))
          )}
        </Card>
      )}
    </div>
  );
}
