import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../api";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { formatDate } from "../utils/date";

const statusTone = {
  pending: "blue",
  approved: "emerald",
  rejected: "neutral",
  cancelled: "neutral",
  completed: "purple"
};

const statusLabel = {
  pending: "Pending",
  approved: "Approved",
  rejected: "Rejected",
  cancelled: "Cancelled",
  completed: "Moved out"
};

export function BookingsPage() {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function loadBookings() {
    setLoading(true);
    try {
      const data = await apiRequest("/bookings/me");
      setBookings(data.bookings || []);
    } catch (err) {
      setError(err.message || "Failed to load bookings");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadBookings();
  }, []);

  async function handleCancel(id) {
    try {
      await apiRequest(`/bookings/${id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: "cancelled" })
      });
      loadBookings();
    } catch (err) {
      setError(err.message || "Could not cancel booking");
    }
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <Badge tone="purple">Booking History</Badge>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">
            My Booking Requests
          </h1>
        </div>
        <Link to="/spaces">
          <Button variant="secondary" size="sm">Browse more rooms</Button>
        </Link>
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="py-12 text-center text-sm text-slate-500">
          Loading your bookings...
        </div>
      ) : bookings.length === 0 ? (
        <Card className="p-8 text-center">
          <p className="text-sm text-slate-600">You have no booking requests yet.</p>
          <Link to="/spaces" className="mt-4 inline-block">
            <Button variant="primary" size="sm">Explore spaces</Button>
          </Link>
        </Card>
      ) : (
        <div className="space-y-3">
          {bookings.map((b) => (
            <Card key={b.id} className="p-5 flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <Badge tone={statusTone[b.status] || "neutral"}>
                    {statusLabel[b.status] || b.status}
                  </Badge>
                  <span className="text-xs text-slate-400">
                    Move-in: {formatDate(b.move_in_date)}
                    {b.moved_out_on && <> · Moved out: {formatDate(b.moved_out_on)}</>}
                  </span>
                </div>
                <h2 className="mt-2 text-base font-bold text-slate-950">
                  {b.property_name} - {b.room_title}
                </h2>
                <p className="text-xs text-slate-500">
                  {b.property_address}, {b.property_city} | ${b.rent_monthly}/mo
                </p>
                {b.owner_notes && (
                  <p className="mt-2 text-xs text-slate-600">
                    Host note: {b.owner_notes}
                  </p>
                )}
              </div>

              {(b.status === "pending" || b.status === "approved") && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => handleCancel(b.id)}
                >
                  Cancel request
                </Button>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
