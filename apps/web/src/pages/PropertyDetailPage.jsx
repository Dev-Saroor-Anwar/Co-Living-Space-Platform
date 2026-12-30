import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Calendar, CheckCircle2, MapPin, ShieldCheck, Users } from "lucide-react";
import { apiRequest } from "../api";
import { useAuth } from "../context/AuthContext";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { formatDate, todayISO } from "../utils/date";

export function PropertyDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedRoomId, setSelectedRoomId] = useState(null);
  const [moveInDate, setMoveInDate] = useState("");
  const [message, setMessage] = useState("");
  const [bookingStatus, setBookingStatus] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setLoading(true);
    apiRequest(`/properties/${id}`)
      .then((res) => {
        setData(res);
        const firstOpen = (res.rooms || []).find(
          (r) => r.is_available && r.occupied_count < r.capacity
        );
        if (firstOpen) setSelectedRoomId(firstOpen.id);
      })
      .catch((err) => setError(err.message || "Failed to load property"))
      .finally(() => setLoading(false));
  }, [id, user?.id]);

  async function handleBook(e) {
    e.preventDefault();
    setBookingStatus("");
    setError("");
    setSubmitting(true);

    try {
      await apiRequest("/bookings", {
        method: "POST",
        body: JSON.stringify({
          room_id: selectedRoomId,
          move_in_date: moveInDate,
          message
        })
      });
      setBookingStatus("Booking request sent. You'll get a notification and an email when the owner responds.");
      setMessage("");
    } catch (err) {
      setError(err.message || "Could not submit booking request");
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="mx-auto min-h-screen max-w-6xl px-4 py-12 text-center text-sm text-slate-600" role="status">
        Loading property details...
      </div>
    );
  }

  if (!data?.property) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-12">
        <Card className="p-8 text-center">
          <p className="text-sm text-rose-600">{error || "Property not found"}</p>
          <Link to="/spaces" className="mt-4 inline-block">
            <Button variant="secondary" size="sm">Back to spaces</Button>
          </Link>
        </Card>
      </div>
    );
  }

  const {
    property,
    rooms,
    amenities,
    current_residents: residents,
    viewer_has_preferences: viewerHasPreferences
  } = data;

  const selectedRoom = rooms.find((r) => r.id === selectedRoomId);
  const earliestMoveIn =
    selectedRoom?.available_from > todayISO() ? selectedRoom.available_from : todayISO();

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 space-y-6">
      <Link
        to="/spaces"
        className="inline-flex min-h-9 items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-950"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to all spaces
      </Link>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8 space-y-6">
          <Card className="p-6 sm:p-8">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="purple" className="capitalize">
                {property.gender_preference}
              </Badge>
              {property.owner_verification === "verified" && (
                <Badge tone="emerald">
                  <ShieldCheck className="mr-1 h-3 w-3" />
                  Verified Host
                </Badge>
              )}
            </div>

            {property.approval_status !== "approved" && (
              <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">
                Preview only. This listing is {property.approval_status}, so tenants can't see it.
              </p>
            )}

            <h1 className="mt-3 text-3xl font-bold tracking-tight text-slate-950">
              {property.name}
            </h1>
            <p className="mt-1.5 flex items-center gap-1.5 text-sm text-slate-600">
              <MapPin className="h-4 w-4" />
              {property.address}, {property.city}
            </p>
            <p className="mt-4 text-sm leading-relaxed text-slate-600">
              {property.description}
            </p>

            {property.house_rules && (
              <div className="mt-5 rounded-2xl border border-slate-100 bg-slate-50 p-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-700">
                  House Rules
                </p>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  {property.house_rules}
                </p>
              </div>
            )}

            <div className="mt-6">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-700">
                Amenities
              </p>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {amenities.map((a) => (
                  <span
                    key={a.id}
                    className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-700"
                  >
                    {a.name}
                  </span>
                ))}
              </div>
            </div>
          </Card>

          <Card className="p-6 sm:p-8">
            <h2 className="text-lg font-bold text-slate-950">Available Rooms</h2>
            <div className="mt-4 space-y-3">
              {rooms.map((room) => {
                const openBeds = Math.max(0, room.capacity - room.occupied_count);
                const selected = selectedRoomId === room.id;

                return (
                  <div
                    key={room.id}
                    onClick={() => openBeds > 0 && room.is_available && setSelectedRoomId(room.id)}
                    className={`rounded-2xl border p-4 transition-all cursor-pointer ${
                      selected
                        ? "border-slate-950 bg-slate-50"
                        : "border-slate-200 bg-white hover:border-slate-300"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-slate-950">
                          {room.title}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-600 capitalize">
                          {room.room_type} room | {openBeds} of {room.capacity} beds open
                        </p>
                        <p className="mt-0.5 text-xs font-medium text-slate-700">
                          {!room.is_available
                            ? "Not accepting requests"
                            : room.available_from > todayISO()
                              ? `Available from ${formatDate(room.available_from)}`
                              : "Available now"}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-base font-bold text-slate-950">
                          ₹{room.rent_monthly}/mo
                        </p>
                        <p className="text-[11px] text-slate-600">
                          Deposit: ₹{room.deposit_amount}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>

          <Card className="p-6 sm:p-8">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-indigo-600" />
              <h2 className="text-lg font-bold text-slate-950">
                Current Roommates
              </h2>
            </div>
            {residents.length > 0 && user?.role === "tenant" && viewerHasPreferences === false && (
              <p className="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">
                <Link to="/profile" className="font-semibold underline">
                  Set your roommate preferences
                </Link>{" "}
                to see how well you match the people living here.
              </p>
            )}
            {residents.length > 0 && !user && (
              <p className="mt-2 text-xs text-slate-600">
                <Link to="/login" className="font-semibold text-slate-900 underline">
                  Sign in
                </Link>{" "}
                as a tenant to see your compatibility with these roommates.
              </p>
            )}
            {residents.length === 0 ? (
              <p className="mt-2 text-xs text-slate-600">
                No confirmed residents yet. Be the first to join this space.
              </p>
            ) : (
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {residents.map((res) => (
                  <div
                    key={res.id}
                    className="rounded-2xl border border-slate-100 bg-slate-50 p-3.5"
                  >
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-semibold text-slate-900">
                        {res.name}
                        {res.is_you && <span className="ml-1 text-xs font-normal text-slate-600">(you)</span>}
                      </p>
                      <Badge tone="neutral" className="capitalize">
                        {res.occupation || "resident"}
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs text-slate-600 capitalize">
                      Schedule: {(res.sleep_schedule || "flexible").replace("_", " ")} | Cleanliness: {res.cleanliness_level || 3}/5
                    </p>
                    {res.compatibility_score !== null && res.compatibility_score !== undefined && (
                      <div className="mt-2">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            res.compatibility_score >= 75
                              ? "bg-emerald-100 text-emerald-800"
                              : res.compatibility_score >= 50
                                ? "bg-amber-100 text-amber-800"
                                : "bg-slate-200 text-slate-700"
                          }`}
                        >
                          {res.compatibility_score}% match with you
                        </span>
                        {res.compatibility_highlights.length > 0 && (
                          <p className="mt-1 text-[11px] text-slate-600">
                            {res.compatibility_highlights.join(" · ")}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        <div className="lg:col-span-4">
          <Card className="p-6 sticky top-24">
            <h2 className="text-lg font-bold text-slate-950">
              Request to Book
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              Host: {property.owner_name}
            </p>

            {bookingStatus && (
              <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-medium text-emerald-800 flex items-start gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{bookingStatus}</span>
              </div>
            )}

            {error && (
              <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-700">
                {error}
              </div>
            )}

            {!user ? (
              <div className="mt-5 space-y-3">
                <p className="text-xs text-slate-600">
                  Sign in with a tenant account to send a booking request.
                </p>
                <Link to="/login" className="block">
                  <Button variant="primary" className="w-full">
                    Sign in to book
                  </Button>
                </Link>
              </div>
            ) : user.role !== "tenant" ? (
              <p className="mt-5 text-xs text-slate-600">
                Only tenant accounts can submit booking requests.
              </p>
            ) : (
              <form onSubmit={handleBook} className="mt-5 space-y-4">
                <div>
                  <label htmlFor="booking-move-in-date" className="block text-xs font-medium text-slate-700">
                    Preferred move-in date
                  </label>
                  <div className="relative mt-1.5">
                    <Calendar aria-hidden="true" className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
                    <input
                      id="booking-move-in-date"
                      type="date"
                      required
                      min={earliestMoveIn}
                      value={moveInDate}
                      onChange={(e) => setMoveInDate(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 py-2 text-sm outline-none focus:border-slate-900 focus:bg-white"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="propertydetail-short-intro-for-the-host" className="block text-xs font-medium text-slate-700">
                    Short intro for the host
                  </label>
                  <textarea
                id="propertydetail-short-intro-for-the-host"
                    rows={3}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Share your move-in timeline and lifestyle..."
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-slate-900 focus:bg-white"
                  />
                </div>

                <Button
                  type="submit"
                  disabled={!selectedRoomId || submitting}
                  className="w-full"
                >
                  {submitting ? "Sending request..." : "Send booking request"}
                </Button>
              </form>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
