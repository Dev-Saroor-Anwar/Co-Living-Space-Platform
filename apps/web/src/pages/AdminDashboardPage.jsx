import { useEffect, useState } from "react";
import { apiRequest } from "../api";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";

function KpiCard({ label, value, detail }) {
  return (
    <Card className="p-5">
      <p className="text-xs text-slate-500">{label}</p>
      <p className="mt-1 text-2xl font-bold text-slate-950">{value}</p>
      <p className="mt-1 text-[11px] text-slate-400">{detail}</p>
    </Card>
  );
}

export function AdminDashboardPage() {
  const [tab, setTab] = useState("users");
  const [kpis, setKpis] = useState(null);
  const [users, setUsers] = useState([]);
  const [properties, setProperties] = useState([]);
  const [amenities, setAmenities] = useState([]);
  const [complaints, setComplaints] = useState([]);
  const [newAmenity, setNewAmenity] = useState({ name: "", category: "essentials" });
  const [error, setError] = useState("");

  async function loadAdminData() {
    try {
      const [kpiRes, userRes, propRes, amenRes, compRes] = await Promise.all([
        apiRequest("/admin/kpis"),
        apiRequest("/admin/users"),
        apiRequest("/admin/properties"),
        apiRequest("/admin/amenities"),
        apiRequest("/admin/complaints")
      ]);
      setKpis(kpiRes.kpis);
      setUsers(userRes.users || []);
      setProperties(propRes.properties || []);
      setAmenities(amenRes.amenities || []);
      setComplaints(compRes.complaints || []);
    } catch (err) {
      setError(err.message || "Failed to load admin console");
    }
  }

  useEffect(() => {
    loadAdminData();
  }, []);

  async function verifyUser(id, verification_status) {
    await apiRequest(`/admin/users/${id}/verify`, {
      method: "PATCH",
      body: JSON.stringify({ verification_status })
    });
    loadAdminData();
  }

  async function toggleUserActive(id, is_active) {
    await apiRequest(`/admin/users/${id}/status`, {
      method: "PATCH",
      body: JSON.stringify({ is_active })
    });
    loadAdminData();
  }

  async function updatePropertyApproval(id, approval_status) {
    await apiRequest(`/admin/properties/${id}/approval`, {
      method: "PATCH",
      body: JSON.stringify({ approval_status })
    });
    loadAdminData();
  }

  async function addAmenity(e) {
    e.preventDefault();
    if (!newAmenity.name.trim()) return;
    await apiRequest("/admin/amenities", {
      method: "POST",
      body: JSON.stringify(newAmenity)
    });
    setNewAmenity({ name: "", category: "essentials" });
    loadAdminData();
  }

  async function deleteAmenity(id) {
    await apiRequest(`/admin/amenities/${id}`, { method: "DELETE" });
    loadAdminData();
  }

  async function updateComplaint(id, status) {
    await apiRequest(`/admin/complaints/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ status })
    });
    loadAdminData();
  }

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
            onClick={() => setTab(item.id)}
            className={`rounded-full px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
              tab === item.id
                ? "bg-slate-950 text-white"
                : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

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
                <p className="mt-0.5 text-xs text-slate-500">
                  {u.email} {u.id_document_url ? `| Doc: ${u.id_document_url}` : ""}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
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
                <p className="mt-0.5 text-xs text-slate-500">
                  {p.address}, {p.city} | Host: {p.owner_name} ({p.owner_email})
                </p>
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
            <select
              value={newAmenity.category}
              onChange={(e) =>
                setNewAmenity({ ...newAmenity, category: e.target.value })
              }
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
            >
              <option value="essentials">Essentials</option>
              <option value="connectivity">Connectivity</option>
              <option value="safety">Safety</option>
              <option value="lifestyle">Lifestyle</option>
            </select>
            <Button type="submit" size="sm">Add amenity</Button>
          </form>

          <div className="flex flex-wrap gap-2">
            {amenities.map((a) => (
              <div
                key={a.id}
                className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs"
              >
                <span className="font-medium text-slate-800">{a.name}</span>
                <span className="text-slate-400">({a.category})</span>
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
            <p className="text-xs text-slate-500">No complaints reported.</p>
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
                  <p className="mt-1 text-[11px] text-slate-400">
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
