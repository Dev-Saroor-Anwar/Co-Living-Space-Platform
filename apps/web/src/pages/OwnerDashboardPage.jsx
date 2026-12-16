import { useEffect, useState } from "react";
import { apiRequest } from "../api";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { formatDate, todayISO } from "../utils/date";

const inputClass = "rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm";
const smallInputClass = "w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs";
const fieldLabelClass = "block text-[11px] font-medium text-slate-500";

const emptyPropForm = {
  name: "",
  address: "",
  city: "",
  gender_preference: "coed",
  description: "",
  house_rules: "",
  amenity_ids: []
};

function toggleId(list, id) {
  return list.includes(id) ? list.filter((a) => a !== id) : [...list, id];
}

function AmenityPicker({ amenities, selected, onToggle }) {
  return (
    <div className="flex flex-wrap gap-2">
      {amenities.map((a) => (
        <button
          key={a.id}
          type="button"
          aria-pressed={selected.includes(a.id)}
          onClick={() => onToggle(a.id)}
          className={`rounded-full px-3 py-1 text-xs font-medium border cursor-pointer ${
            selected.includes(a.id)
              ? "bg-slate-950 text-white border-slate-950"
              : "bg-slate-50 text-slate-600 border-slate-200"
          }`}
        >
          {a.name}
        </button>
      ))}
    </div>
  );
}

function PropertyFields({ form, setForm, amenities }) {
  return (
    <>
      <input
        type="text"
        required
        placeholder="Property Name"
        aria-label="Property name"
        value={form.name}
        onChange={(e) => setForm({ ...form, name: e.target.value })}
        className={inputClass}
      />
      <input
        type="text"
        required
        placeholder="City"
        aria-label="City"
        value={form.city}
        onChange={(e) => setForm({ ...form, city: e.target.value })}
        className={inputClass}
      />
      <input
        type="text"
        required
        placeholder="Street Address"
        aria-label="Street address"
        value={form.address}
        onChange={(e) => setForm({ ...form, address: e.target.value })}
        className={inputClass}
      />
      <select
        aria-label="Gender preference"
        value={form.gender_preference}
        onChange={(e) => setForm({ ...form, gender_preference: e.target.value })}
        className={inputClass}
      >
        <option value="coed">Co-ed</option>
        <option value="female">Female only</option>
        <option value="male">Male only</option>
      </select>
      <textarea
        rows={2}
        placeholder="Description"
        aria-label="Description"
        value={form.description}
        onChange={(e) => setForm({ ...form, description: e.target.value })}
        className={`sm:col-span-2 ${inputClass}`}
      />
      <input
        type="text"
        placeholder="House rules"
        aria-label="House rules"
        value={form.house_rules}
        onChange={(e) => setForm({ ...form, house_rules: e.target.value })}
        className={`sm:col-span-2 ${inputClass}`}
      />
      <div className="sm:col-span-2">
        <AmenityPicker
          amenities={amenities}
          selected={form.amenity_ids}
          onToggle={(id) => setForm({ ...form, amenity_ids: toggleId(form.amenity_ids, id) })}
        />
      </div>
    </>
  );
}

// Fields shared by the "add room" and "edit room" forms.
function RoomFields({ form, setForm, minCapacity = 1 }) {
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });
  return (
    <>
      <label className="sm:col-span-2">
        <span className={fieldLabelClass}>Room title</span>
        <input type="text" required value={form.title || ""} onChange={set("title")} className={smallInputClass} />
      </label>
      <label>
        <span className={fieldLabelClass}>Type</span>
        <select value={form.room_type || "shared"} onChange={set("room_type")} className={smallInputClass}>
          <option value="shared">Shared</option>
          <option value="private">Private</option>
        </select>
      </label>
      <label>
        <span className={fieldLabelClass}>Rent ($/month)</span>
        <input type="number" required min={1} value={form.rent_monthly ?? ""} onChange={set("rent_monthly")} className={smallInputClass} />
      </label>
      <label>
        <span className={fieldLabelClass}>Deposit ($)</span>
        <input type="number" min={0} value={form.deposit_amount ?? ""} onChange={set("deposit_amount")} className={smallInputClass} />
      </label>
      <label>
        <span className={fieldLabelClass}>Capacity (beds)</span>
        <input type="number" required min={minCapacity} value={form.capacity ?? ""} onChange={set("capacity")} className={smallInputClass} />
      </label>
      <label className="sm:col-span-2">
        <span className={fieldLabelClass}>Available from</span>
        <input type="date" value={form.available_from || ""} onChange={set("available_from")} className={smallInputClass} />
      </label>
    </>
  );
}

function roomPayload(form) {
  return {
    title: form.title,
    room_type: form.room_type || "shared",
    rent_monthly: Number(form.rent_monthly),
    deposit_amount: Number(form.deposit_amount || 0),
    capacity: Number(form.capacity || 1),
    available_from: form.available_from || undefined
  };
}

export function OwnerDashboardPage() {
  const [properties, setProperties] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [amenities, setAmenities] = useState([]);
  const [propForm, setPropForm] = useState(emptyPropForm);
  const [roomForms, setRoomForms] = useState({});
  const [editingPropId, setEditingPropId] = useState(null);
  const [propEdit, setPropEdit] = useState(emptyPropForm);
  const [editingRoomId, setEditingRoomId] = useState(null);
  const [roomEdit, setRoomEdit] = useState({});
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

  // Runs an API action with consistent notice/error handling. Returns true on success.
  async function run(action, successMessage) {
    setNotice("");
    setError("");
    try {
      await action();
      setNotice(successMessage);
      await loadAll();
      return true;
    } catch (err) {
      setError(err.message || "Something went wrong");
      return false;
    }
  }

  async function createProperty(e) {
    e.preventDefault();
    const ok = await run(
      () => apiRequest("/properties", { method: "POST", body: JSON.stringify(propForm) }),
      "Property created and sent for admin approval."
    );
    if (ok) setPropForm(emptyPropForm);
  }

  function startEditProperty(prop) {
    setEditingRoomId(null);
    setEditingPropId(prop.id);
    setPropEdit({
      name: prop.name || "",
      address: prop.address || "",
      city: prop.city || "",
      gender_preference: prop.gender_preference || "coed",
      description: prop.description || "",
      house_rules: prop.house_rules || "",
      amenity_ids: prop.amenity_ids || []
    });
  }

  async function saveProperty(propertyId, e) {
    e.preventDefault();
    const ok = await run(
      () => apiRequest(`/properties/${propertyId}`, { method: "PUT", body: JSON.stringify(propEdit) }),
      "Property details updated."
    );
    if (ok) setEditingPropId(null);
  }

  async function addRoom(propertyId, e) {
    e.preventDefault();
    const form = roomForms[propertyId] || {};
    const ok = await run(
      () =>
        apiRequest(`/properties/${propertyId}/rooms`, {
          method: "POST",
          body: JSON.stringify(roomPayload(form))
        }),
      "Room added to property."
    );
    if (ok) setRoomForms((prev) => ({ ...prev, [propertyId]: {} }));
  }

  function startEditRoom(room) {
    setEditingPropId(null);
    setEditingRoomId(room.id);
    setRoomEdit({
      title: room.title,
      room_type: room.room_type,
      rent_monthly: room.rent_monthly,
      deposit_amount: room.deposit_amount,
      capacity: room.capacity,
      occupied_count: room.occupied_count,
      available_from: room.available_from ? String(room.available_from).slice(0, 10) : "",
      is_available: room.is_available
    });
  }

  async function saveRoom(roomId, e) {
    e.preventDefault();
    const ok = await run(
      () =>
        apiRequest(`/properties/rooms/${roomId}`, {
          method: "PUT",
          body: JSON.stringify({ ...roomPayload(roomEdit), is_available: roomEdit.is_available })
        }),
      "Room updated."
    );
    if (ok) setEditingRoomId(null);
  }

  function updateBookingStatus(bookingId, status) {
    run(
      () =>
        apiRequest(`/bookings/${bookingId}/status`, {
          method: "PATCH",
          body: JSON.stringify({ status })
        }),
      `Booking ${status}.`
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 space-y-8">
      <div>
        <Badge tone="purple">Owner Portal</Badge>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">
          Property and Tenant Management
        </h1>
      </div>

      <div aria-live="polite">
        {notice && (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
            {notice}
          </div>
        )}
        {error && (
          <div role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
            {error}
          </div>
        )}
      </div>

      <Card className="p-6">
        <h2 className="text-lg font-bold text-slate-950">Add New Property</h2>
        <form onSubmit={createProperty} className="mt-4 grid gap-3 sm:grid-cols-2">
          <PropertyFields form={propForm} setForm={setPropForm} amenities={amenities} />
          <div className="sm:col-span-2">
            <Button type="submit" size="sm">Publish Property</Button>
          </div>
        </form>
      </Card>

      <div className="space-y-4">
        <h2 className="text-xl font-bold text-slate-950">My Properties & Rooms</h2>
        {properties.length === 0 && (
          <p className="text-xs text-slate-500">
            You have no properties yet. Add one above to start listing rooms.
          </p>
        )}
        {properties.map((prop) => {
          const rf = roomForms[prop.id] || {};
          const isEditingProp = editingPropId === prop.id;
          return (
            <Card key={prop.id} className="p-6 space-y-4">
              {isEditingProp ? (
                <form onSubmit={(e) => saveProperty(prop.id, e)} className="grid gap-3 sm:grid-cols-2">
                  <h3 className="sm:col-span-2 text-sm font-bold text-slate-950">
                    Edit property details
                  </h3>
                  <PropertyFields form={propEdit} setForm={setPropEdit} amenities={amenities} />
                  <div className="sm:col-span-2 flex gap-2">
                    <Button type="submit" size="sm">Save changes</Button>
                    <Button type="button" variant="ghost" size="sm" onClick={() => setEditingPropId(null)}>
                      Cancel
                    </Button>
                  </div>
                </form>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-lg font-bold text-slate-950">{prop.name}</h3>
                    <p className="text-xs text-slate-500">
                      {prop.address}, {prop.city}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge
                      tone={prop.approval_status === "approved" ? "emerald" : "blue"}
                      className="capitalize"
                    >
                      {prop.approval_status}
                    </Badge>
                    <Button variant="secondary" size="sm" onClick={() => startEditProperty(prop)}>
                      Edit property
                    </Button>
                  </div>
                </div>
              )}

              <div className="grid gap-2 sm:grid-cols-2">
                {(prop.rooms || []).map((room) =>
                  editingRoomId === room.id ? (
                    <form
                      key={room.id}
                      onSubmit={(e) => saveRoom(room.id, e)}
                      className="sm:col-span-2 grid gap-2 sm:grid-cols-4 rounded-2xl border border-slate-300 bg-slate-50 p-3.5"
                    >
                      <p className="sm:col-span-4 text-xs font-bold text-slate-950">Edit room</p>
                      <RoomFields
                        form={roomEdit}
                        setForm={setRoomEdit}
                        minCapacity={Math.max(1, roomEdit.occupied_count || 0)}
                      />
                      <label className="sm:col-span-4 flex items-center gap-2 text-xs text-slate-700">
                        <input
                          type="checkbox"
                          checked={!!roomEdit.is_available}
                          onChange={(e) => setRoomEdit({ ...roomEdit, is_available: e.target.checked })}
                        />
                        Accepting booking requests
                        {roomEdit.occupied_count > 0 && (
                          <span className="text-slate-400">
                            ({roomEdit.occupied_count} current tenant(s), so capacity can't go below that)
                          </span>
                        )}
                      </label>
                      <div className="sm:col-span-4 flex gap-2">
                        <Button type="submit" size="sm">Save room</Button>
                        <Button type="button" variant="ghost" size="sm" onClick={() => setEditingRoomId(null)}>
                          Cancel
                        </Button>
                      </div>
                    </form>
                  ) : (
                    <div
                      key={room.id}
                      className="rounded-2xl border border-slate-100 bg-slate-50 p-3.5 text-xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="font-semibold text-slate-900">{room.title}</p>
                        <button
                          type="button"
                          onClick={() => startEditRoom(room)}
                          className="text-xs font-semibold text-slate-700 underline underline-offset-2 hover:text-slate-950 cursor-pointer"
                        >
                          Edit
                        </button>
                      </div>
                      <p className="text-slate-500 capitalize">
                        {room.room_type} | ${room.rent_monthly}/mo | Deposit ${room.deposit_amount}
                      </p>
                      <p className="mt-1 text-slate-600">
                        Occupied: {room.occupied_count}/{room.capacity} | Available from{" "}
                        {formatDate(room.available_from)}
                      </p>
                      {!room.is_available && (
                        <p className="mt-1 font-medium text-amber-700">Not accepting bookings</p>
                      )}
                    </div>
                  )
                )}
              </div>

              <form
                onSubmit={(e) => addRoom(prop.id, e)}
                className="grid gap-2 sm:grid-cols-4 border-t border-slate-100 pt-4"
              >
                <p className="sm:col-span-4 text-xs font-bold text-slate-950">Add a room</p>
                <RoomFields
                  form={{ available_from: todayISO(), ...rf }}
                  setForm={(next) => setRoomForms({ ...roomForms, [prop.id]: next })}
                />
                <div className="sm:col-span-2 flex items-end">
                  <Button type="submit" variant="secondary" size="sm">
                    Add room
                  </Button>
                </div>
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
                    {b.property_name} - {b.room_title} | Move-in: {formatDate(b.move_in_date)}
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
