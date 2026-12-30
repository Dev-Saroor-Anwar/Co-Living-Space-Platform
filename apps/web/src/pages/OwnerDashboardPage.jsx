import { useEffect, useState } from "react";
import { apiRequest } from "../api";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { formatDate, todayISO } from "../utils/date";

const inputClass = "rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm";
const smallInputClass = "w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs";
const fieldLabelClass = "block text-[11px] font-medium text-slate-600";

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
          className={`min-h-9 rounded-full px-3.5 py-1.5 text-xs font-medium border cursor-pointer ${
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
        <span className={fieldLabelClass}>Rent (₹/month)</span>
        <input type="number" required min={1} value={form.rent_monthly ?? ""} onChange={set("rent_monthly")} className={smallInputClass} />
      </label>
      <label>
        <span className={fieldLabelClass}>Deposit (₹)</span>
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

const bookingStatusLabel = {
  pending: "Pending",
  approved: "Living here",
  completed: "Moved out",
  rejected: "Rejected",
  cancelled: "Cancelled"
};

const verificationLabel = {
  verified: "ID verified",
  pending: "ID check pending",
  unverified: "ID not verified",
  rejected: "ID rejected"
};

const PAST_PREVIEW = 5;

function BookingSummary({ b }) {
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-bold text-slate-950">{b.tenant_name}</span>
        <Badge tone={b.status === "approved" ? "emerald" : "neutral"}>
          {bookingStatusLabel[b.status] || b.status}
        </Badge>
        <Badge tone={b.tenant_verification === "verified" ? "blue" : "neutral"}>
          {verificationLabel[b.tenant_verification] || b.tenant_verification}
        </Badge>
      </div>
      <p className="mt-1 text-xs text-slate-600">
        {b.property_name} - {b.room_title} | Move-in: {formatDate(b.move_in_date)}
        {b.moved_out_on && <> | Moved out: {formatDate(b.moved_out_on)}</>}
      </p>
      {b.message && <p className="mt-1 text-xs text-slate-600">{b.message}</p>}
      {b.owner_notes && <p className="mt-1 text-xs text-slate-600">Your note: {b.owner_notes}</p>}
    </div>
  );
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
  const [moveOut, setMoveOut] = useState(null);
  const [addPropOpen, setAddPropOpen] = useState(false);
  const [addRoomFor, setAddRoomFor] = useState(null);
  const [showAllPast, setShowAllPast] = useState(false);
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
      const result = await action();
      setNotice(typeof successMessage === "function" ? successMessage(result) : successMessage);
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
    if (ok) {
      setPropForm(emptyPropForm);
      setAddPropOpen(false);
    }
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
      (res) =>
        res.sent_for_review
          ? "Changes saved and sent for admin approval. The listing is hidden from tenants until then."
          : "Property details updated."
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
    if (ok) {
      setRoomForms((prev) => ({ ...prev, [propertyId]: {} }));
      setAddRoomFor(null);
    }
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

  async function confirmMoveOut(b, e) {
    e.preventDefault();
    const ok = await run(
      () =>
        apiRequest(`/bookings/${b.id}/move-out`, {
          method: "PATCH",
          body: JSON.stringify({ moved_out_on: moveOut.date })
        }),
      `${b.tenant_name} marked as moved out. Their bed is free again.`
    );
    if (ok) setMoveOut(null);
  }

  const pendingBookings = bookings.filter((b) => b.status === "pending");
  const currentTenants = bookings.filter((b) => b.status === "approved");
  const pastBookings = bookings.filter((b) => !["pending", "approved"].includes(b.status));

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

      <Card className="p-6 space-y-4">
        <div>
          <h2 className="text-lg font-bold text-slate-950">Booking requests</h2>
          <p className="text-xs text-slate-600">Approve or reject tenants who want to move in.</p>
        </div>
        {pendingBookings.length === 0 ? (
          <p className="text-xs text-slate-600">No requests waiting for a decision.</p>
        ) : (
          <div className="space-y-3">
            {pendingBookings.map((b) => (
              <div
                key={b.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-100 bg-slate-50 p-4"
              >
                <BookingSummary b={b} />
                <div className="flex gap-2">
                  <Button size="sm" onClick={() => updateBookingStatus(b.id, "approved")}>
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
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card className="p-6 space-y-4">
        <div>
          <h2 className="text-lg font-bold text-slate-950">Current tenants</h2>
          <p className="text-xs text-slate-600">
            When a tenant leaves, mark them as moved out to free their bed.
          </p>
        </div>
        {currentTenants.length === 0 ? (
          <p className="text-xs text-slate-600">No one is living in your properties right now.</p>
        ) : (
          <div className="space-y-3">
            {currentTenants.map((b) => (
              <div
                key={b.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-100 bg-slate-50 p-4"
              >
                <BookingSummary b={b} />
                {moveOut?.id === b.id ? (
                  <form
                    onSubmit={(e) => confirmMoveOut(b, e)}
                    className="flex flex-wrap items-end gap-2"
                  >
                    <label className="text-xs text-slate-600">
                      Moved out on
                      <input
                        type="date"
                        required
                        value={moveOut.date}
                        min={b.move_in_date}
                        max={todayISO()}
                        onChange={(e) => setMoveOut({ ...moveOut, date: e.target.value })}
                        className="mt-1 block rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm outline-none focus:border-slate-900"
                      />
                    </label>
                    <Button type="submit" size="sm">
                      Confirm move-out
                    </Button>
                    <Button type="button" variant="ghost" size="sm" onClick={() => setMoveOut(null)}>
                      Keep tenant
                    </Button>
                  </form>
                ) : b.move_in_date > todayISO() ? (
                  <p className="text-xs text-slate-600">
                    Moves in on {formatDate(b.move_in_date)}
                  </p>
                ) : (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setMoveOut({ id: b.id, date: todayISO() })}
                  >
                    Mark moved out
                  </Button>
                )}
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card className="p-6 space-y-4">
        <div>
          <h2 className="text-lg font-bold text-slate-950">Past tenants and closed requests</h2>
          <p className="text-xs text-slate-600">Completed stays, rejected and cancelled requests.</p>
        </div>
        {pastBookings.length === 0 ? (
          <p className="text-xs text-slate-600">Nothing here yet.</p>
        ) : (
          <div className="space-y-3">
            {(showAllPast ? pastBookings : pastBookings.slice(0, PAST_PREVIEW)).map((b) => (
              <div
                key={b.id}
                className="rounded-2xl border border-slate-100 bg-white p-4"
              >
                <BookingSummary b={b} />
              </div>
            ))}
            {pastBookings.length > PAST_PREVIEW && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                aria-expanded={showAllPast}
                onClick={() => setShowAllPast((v) => !v)}
              >
                {showAllPast ? "Show fewer" : `Show all ${pastBookings.length}`}
              </Button>
            )}
          </div>
        )}
      </Card>

      <Card className="p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-slate-950">Add New Property</h2>
          {properties.length > 0 && (
            <Button
              type="button"
              variant={addPropOpen ? "ghost" : "secondary"}
              size="sm"
              aria-expanded={addPropOpen}
              onClick={() => setAddPropOpen((v) => !v)}
            >
              {addPropOpen ? "Close form" : "+ Add property"}
            </Button>
          )}
        </div>
        {(addPropOpen || properties.length === 0) && (
          <form onSubmit={createProperty} className="mt-4 grid gap-3 sm:grid-cols-2">
            <PropertyFields form={propForm} setForm={setPropForm} amenities={amenities} />
            <div className="sm:col-span-2">
              <Button type="submit" size="sm">Publish Property</Button>
            </div>
          </form>
        )}
      </Card>

      <div className="space-y-4">
        <h2 className="text-xl font-bold text-slate-950">My Properties & Rooms</h2>
        {properties.length === 0 && (
          <p className="text-xs text-slate-600">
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
                  {prop.approval_status !== "pending" && (
                    <p className="sm:col-span-2 text-xs text-slate-600">
                      {prop.approval_status === "rejected"
                        ? "Saving sends this listing for admin review again."
                        : "Changing the name, address, city, description or gender preference sends the listing for admin review again and hides it until it's approved."}
                    </p>
                  )}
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
                    <p className="text-xs text-slate-600">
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
                          <span className="text-slate-500">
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
                          className="-my-2 min-h-9 px-2 text-xs font-semibold text-slate-700 underline underline-offset-2 hover:text-slate-950 cursor-pointer"
                        >
                          Edit
                        </button>
                      </div>
                      <p className="text-slate-600 capitalize">
                        {room.room_type} | ₹{room.rent_monthly}/mo | Deposit ₹{room.deposit_amount}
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

              {addRoomFor === prop.id ? (
                <form
                  onSubmit={(e) => addRoom(prop.id, e)}
                  className="grid gap-2 sm:grid-cols-4 border-t border-slate-100 pt-4"
                >
                  <p className="sm:col-span-4 text-xs font-bold text-slate-950">Add a room</p>
                  <RoomFields
                    form={{ available_from: todayISO(), ...rf }}
                    setForm={(next) => setRoomForms({ ...roomForms, [prop.id]: next })}
                  />
                  <div className="sm:col-span-4 flex flex-wrap items-end gap-2">
                    <Button type="submit" variant="secondary" size="sm">
                      Add room
                    </Button>
                    <Button type="button" variant="ghost" size="sm" onClick={() => setAddRoomFor(null)}>
                      Cancel
                    </Button>
                  </div>
                </form>
              ) : (
                <div className="border-t border-slate-100 pt-4">
                  <Button type="button" variant="secondary" size="sm" onClick={() => setAddRoomFor(prop.id)}>
                    + Add a room
                  </Button>
                </div>
              )}
            </Card>
          );
        })}
      </div>

    </div>
  );
}
