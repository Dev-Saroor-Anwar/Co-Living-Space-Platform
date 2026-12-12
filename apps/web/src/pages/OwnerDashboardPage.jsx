import { useEffect, useState } from "react";
import { apiRequest } from "../api";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";

export function OwnerDashboardPage() {
  const [properties, setProperties] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [amenities, setAmenities] = useState([]);
  const [propForm, setPropForm] = useState({
    name: "",
    address: "",
    city: "",
    gender_preference: "coed",
    description: "",
    house_rules: "",
    amenity_ids: []
  });
  const [roomForms, setRoomForms] = useState({});
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  async function loadAll() {
    try {
      const [propsRes, bookRes, amenRes] = await Promise.all([
        apiRequest("/properties/owner/mine"),
        apiRequest("/bookings/owner"),
        apiRequest("/properties/amenities/list")
      ]);
      setProperties(propsRes.properties || []);
      setBookings(bookRes.bookings || []);
      setAmenities(amenRes.amenities || []);
    } catch (err) {
      setError(err.message || "Failed to load owner dashboard");
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  function toggleAmenity(id) {
    setPropForm((prev) => ({
      ...prev,
      amenity_ids: prev.amenity_ids.includes(id)
        ? prev.amenity_ids.filter((a) => a !== id)
        : [...prev.amenity_ids, id]
    }));
  }

  async function createProperty(e) {
    e.preventDefault();
    setNotice("");
    setError("");
    try {
      await apiRequest("/properties", {
        method: "POST",
        body: JSON.stringify(propForm)
      });
      setPropForm({
        name: "",
        address: "",
        city: "",
        gender_preference: "coed",
        description: "",
        house_rules: "",
        amenity_ids: []
      });
      setNotice("Property created and sent for admin approval.");
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function addRoom(propertyId, e) {
    e.preventDefault();
    const form = roomForms[propertyId] || {};
    try {
      await apiRequest(`/properties/${propertyId}/rooms`, {
        method: "POST",
        body: JSON.stringify({
          title: form.title,
          room_type: form.room_type || "shared",
          rent_monthly: Number(form.rent_monthly),
          deposit_amount: Number(form.deposit_amount || 0),
          capacity: Number(form.capacity || 1),
          available_from: form.available_from || undefined
        })
      });
      setRoomForms((prev) => ({ ...prev, [propertyId]: {} }));
      setNotice("Room added to property.");
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function updateBookingStatus(bookingId, status) {
    try {
      await apiRequest(`/bookings/${bookingId}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status })
      });
      setNotice(`Booking ${status}.`);
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 space-y-8">
      <div>
        <Badge tone="purple">Owner Portal</Badge>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">
          Property and Tenant Management
        </h1>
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

      <Card className="p-6">
        <h2 className="text-lg font-bold text-slate-950">Add New Property</h2>
        <form onSubmit={createProperty} className="mt-4 grid gap-3 sm:grid-cols-2">
          <input
            type="text"
            required
            placeholder="Property Name"
            value={propForm.name}
            onChange={(e) => setPropForm({ ...propForm, name: e.target.value })}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
          />
          <input
            type="text"
            required
            placeholder="City"
            value={propForm.city}
            onChange={(e) => setPropForm({ ...propForm, city: e.target.value })}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
          />
          <input
            type="text"
            required
            placeholder="Street Address"
            value={propForm.address}
            onChange={(e) => setPropForm({ ...propForm, address: e.target.value })}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
          />
          <select
            value={propForm.gender_preference}
            onChange={(e) => setPropForm({ ...propForm, gender_preference: e.target.value })}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
          >
            <option value="coed">Co-ed</option>
            <option value="female">Female only</option>
            <option value="male">Male only</option>
          </select>
          <textarea
            rows={2}
            placeholder="Description"
            value={propForm.description}
            onChange={(e) => setPropForm({ ...propForm, description: e.target.value })}
            className="sm:col-span-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
          />
          <input
            type="text"
            placeholder="House rules"
            value={propForm.house_rules}
            onChange={(e) => setPropForm({ ...propForm, house_rules: e.target.value })}
            className="sm:col-span-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
          />
          <div className="sm:col-span-2 flex flex-wrap gap-2">
            {amenities.map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() => toggleAmenity(a.id)}
                className={`rounded-full px-3 py-1 text-xs font-medium border cursor-pointer ${
                  propForm.amenity_ids.includes(a.id)
                    ? "bg-slate-950 text-white border-slate-950"
                    : "bg-slate-50 text-slate-600 border-slate-200"
                }`}
              >
                {a.name}
              </button>
            ))}
          </div>
          <div className="sm:col-span-2">
            <Button type="submit" size="sm">Publish Property</Button>
          </div>
        </form>
      </Card>

      <div className="space-y-4">
        <h2 className="text-xl font-bold text-slate-950">My Properties & Rooms</h2>
        {properties.map((prop) => {
          const rf = roomForms[prop.id] || {};
          return (
            <Card key={prop.id} className="p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-lg font-bold text-slate-950">{prop.name}</h3>
                  <p className="text-xs text-slate-500">
                    {prop.address}, {prop.city}
                  </p>
                </div>
                <Badge
                  tone={prop.approval_status === "approved" ? "emerald" : "blue"}
                  className="capitalize"
                >
                  {prop.approval_status}
                </Badge>
              </div>

              <div className="grid gap-2 sm:grid-cols-2">
                {(prop.rooms || []).map((room) => (
                  <div
                    key={room.id}
                    className="rounded-2xl border border-slate-100 bg-slate-50 p-3.5 text-xs"
                  >
                    <p className="font-semibold text-slate-900">{room.title}</p>
                    <p className="text-slate-500 capitalize">
                      {room.room_type} | ${room.rent_monthly}/mo | Deposit ${room.deposit_amount}
                    </p>
                    <p className="mt-1 text-slate-600">
                      Occupied: {room.occupied_count}/{room.capacity}
                    </p>
                  </div>
                ))}
              </div>

              <form
                onSubmit={(e) => addRoom(prop.id, e)}
                className="grid gap-2 sm:grid-cols-6 border-t border-slate-100 pt-4"
              >
                <input
                  type="text"
                  required
                  placeholder="Room title"
                  value={rf.title || ""}
                  onChange={(e) =>
                    setRoomForms({
                      ...roomForms,
                      [prop.id]: { ...rf, title: e.target.value }
                    })
                  }
                  className="sm:col-span-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
                />
                <select
                  value={rf.room_type || "shared"}
                  onChange={(e) =>
                    setRoomForms({
                      ...roomForms,
                      [prop.id]: { ...rf, room_type: e.target.value }
                    })
                  }
                  className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs"
                >
                  <option value="shared">Shared</option>
                  <option value="private">Private</option>
                </select>
                <input
                  type="number"
                  required
                  placeholder="Rent ($)"
                  value={rf.rent_monthly || ""}
                  onChange={(e) =>
                    setRoomForms({
                      ...roomForms,
                      [prop.id]: { ...rf, rent_monthly: e.target.value }
                    })
                  }
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
                />
                <input
                  type="number"
                  required
                  min={1}
                  placeholder="Capacity"
                  value={rf.capacity || ""}
                  onChange={(e) =>
                    setRoomForms({
                      ...roomForms,
                      [prop.id]: { ...rf, capacity: e.target.value }
                    })
                  }
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
                />
                <Button type="submit" variant="secondary" size="sm">
                  Add room
                </Button>
              </form>
            </Card>
          );
        })}
      </div>

      <Card className="p-6 space-y-4">
        <h2 className="text-lg font-bold text-slate-950">
          Booking Requests and Current Tenants
        </h2>
        {bookings.length === 0 ? (
          <p className="text-xs text-slate-500">No booking requests yet.</p>
        ) : (
          <div className="space-y-3">
            {bookings.map((b) => (
              <div
                key={b.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-100 bg-slate-50 p-4"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-slate-950">
                      {b.tenant_name}
                    </span>
                    <Badge tone="neutral" className="capitalize">
                      {b.status}
                    </Badge>
                    <Badge tone="blue" className="capitalize">
                      {b.tenant_verification}
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs text-slate-600">
                    {b.property_name} - {b.room_title} | Move-in:{" "}
                    {new Date(b.move_in_date).toLocaleDateString()}
                  </p>
                  {b.message && (
                    <p className="mt-1 text-xs text-slate-500">{b.message}</p>
                  )}
                </div>

                {b.status === "pending" && (
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      onClick={() => updateBookingStatus(b.id, "approved")}
                    >
                      Approve
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => updateBookingStatus(b.id, "rejected")}
                    >
                      Reject
                    </Button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
