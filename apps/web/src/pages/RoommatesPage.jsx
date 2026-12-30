import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ShieldCheck, Sparkles } from "lucide-react";
import { apiRequest } from "../api";
import { useAuth } from "../context/AuthContext";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";

export function RoommatesPage() {
  const { user } = useAuth();
  const [roommates, setRoommates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [city, setCity] = useState("");
  const [roomType, setRoomType] = useState("any");
  const [gender, setGender] = useState("any");

  async function loadRoommates() {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (city.trim()) params.set("city", city.trim());
      if (roomType !== "any") params.set("roomType", roomType);
      if (gender !== "any") params.set("gender", gender);
      const query = params.toString();
      const data = await apiRequest(
        query ? `/profiles/roommates?${query}` : "/profiles/roommates"
      );
      setRoommates(data.roommates || []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadRoommates();
  }, []);

  function handleFilter(e) {
    e.preventDefault();
    loadRoommates();
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Badge tone="purple">Compatibility Matching</Badge>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">
            Find Compatible Roommates
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Scores are calculated from preferred city, budget overlap, sleep
            schedule, cleanliness, and house habits.
          </p>
        </div>

        {user?.role === "tenant" && (
          <Link to="/profile">
            <Button variant="secondary" size="sm">
              <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
              Update my preferences
            </Button>
          </Link>
        )}
      </div>

      <Card className="p-5">
        <form onSubmit={handleFilter} className="grid gap-3 sm:grid-cols-4">
          <input
            type="text"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            aria-label="Preferred city"
            placeholder="Preferred city (e.g. Bengaluru)"
            className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none focus:border-slate-900 focus:bg-white"
          />
          <select
            aria-label="Room type"
            value={roomType}
            onChange={(e) => setRoomType(e.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none focus:border-slate-900 focus:bg-white"
          >
            <option value="any">Any room type</option>
            <option value="shared">Shared room</option>
            <option value="private">Private room</option>
          </select>
          <select
            aria-label="Gender"
            value={gender}
            onChange={(e) => setGender(e.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none focus:border-slate-900 focus:bg-white"
          >
            <option value="any">Any gender</option>
            <option value="female">Female</option>
            <option value="male">Male</option>
          </select>
          <Button type="submit" variant="primary">
            Filter matches
          </Button>
        </form>
      </Card>

      {loading ? (
        <div className="min-h-screen py-12 text-center text-sm text-slate-600" role="status">
          Calculating compatibility scores...
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {roommates.map((person) => (
            <Card key={person.id} className="p-6 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-700">
                    {person.compatibility_score}% Match
                  </span>
                  {person.verification_status === "verified" && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700">
                      <ShieldCheck className="h-3.5 w-3.5" />
                      Verified
                    </span>
                  )}
                </div>

                <h2 className="mt-3 text-lg font-bold text-slate-950">
                  {person.name}
                </h2>
                <p className="text-xs text-slate-600 capitalize">
                  {person.occupation || "resident"} | {person.preferred_city || "Flexible city"}
                </p>

                <p className="mt-3 text-xs leading-relaxed text-slate-600">
                  {person.bio || "No bio added yet."}
                </p>

                <div className="mt-4 flex flex-wrap gap-1.5">
                  {(person.compatibility_highlights || []).map((tag) => (
                    <span
                      key={tag}
                      className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>

              <div className="mt-5 border-t border-slate-100 pt-3 text-xs text-slate-600 flex items-center justify-between">
                <span>
                  Budget: ₹{person.budget_min ?? 5000} to ₹{person.budget_max ?? 20000}
                </span>
                <span className="capitalize">
                  {(person.sleep_schedule || "flexible").replace("_", " ")}
                </span>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
