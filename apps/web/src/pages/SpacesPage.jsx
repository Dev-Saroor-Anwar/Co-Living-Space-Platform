import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { MapPin, Search, ShieldCheck } from "lucide-react";
import { apiRequest } from "../api";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";

export function SpacesPage() {
  const [properties, setProperties] = useState([]);
  const [amenities, setAmenities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filters, setFilters] = useState({
    q: "",
    city: "",
    minBudget: "",
    maxBudget: "",
    roomType: "all",
    gender: "all",
    amenity: ""
  });

  async function loadProperties(currentFilters = filters) {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams();
      if (currentFilters.q.trim()) params.set("q", currentFilters.q.trim());
      if (currentFilters.city.trim()) params.set("city", currentFilters.city.trim());
      if (currentFilters.minBudget) params.set("minBudget", currentFilters.minBudget);
      if (currentFilters.maxBudget) params.set("maxBudget", currentFilters.maxBudget);
      if (currentFilters.roomType !== "all") params.set("roomType", currentFilters.roomType);
      if (currentFilters.gender !== "all") params.set("gender", currentFilters.gender);
      if (currentFilters.amenity) params.set("amenity", currentFilters.amenity);

      const query = params.toString();
      const data = await apiRequest(query ? `/properties?${query}` : "/properties");
      setProperties(data.properties || []);
    } catch (err) {
      setError(err.message || "Failed to load properties");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    apiRequest("/properties/amenities/list")
      .then((data) => setAmenities(data.amenities || []))
      .catch(() => {});
    loadProperties();
  }, []);

  function updateFilter(key, value) {
    setFilters((prev) => ({ ...prev, [key]: value }));
  }

  function handleSearch(e) {
    e.preventDefault();
    if (
      filters.minBudget &&
      filters.maxBudget &&
      Number(filters.minBudget) > Number(filters.maxBudget)
    ) {
      setError("Min budget cannot be higher than max budget.");
      return;
    }
    loadProperties(filters);
  }

  function resetFilters() {
    const clean = {
      q: "",
      city: "",
      minBudget: "",
      maxBudget: "",
      roomType: "all",
      gender: "all",
      amenity: ""
    };
    setFilters(clean);
    loadProperties(clean);
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 space-y-6">
      <div>
        <Badge tone="purple">Verified Discovery</Badge>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">
          Explore Shared Spaces
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Filter approved co-living rooms and apartments by budget, location,
          room type, gender preference, and amenities.
        </p>
      </div>

      <Card className="p-5">
        <form onSubmit={handleSearch} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="lg:col-span-2 relative">
            <Search className="absolute left-3.5 top-3 h-4 w-4 text-slate-500" />
            <input
              type="text"
              value={filters.q}
              onChange={(e) => updateFilter("q", e.target.value)}
              aria-label="Search by name, area or city"
              placeholder="Search name, area, or city"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 py-2.5 text-sm outline-none focus:border-slate-900 focus:bg-white"
            />
          </div>

          <input
            type="number"
            min="0"
            aria-label="Minimum monthly budget"
            value={filters.minBudget}
            onChange={(e) => updateFilter("minBudget", e.target.value)}
            placeholder="Min budget ($)"
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none focus:border-slate-900 focus:bg-white"
          />

          <input
            type="number"
            min="0"
            aria-label="Maximum monthly budget"
            value={filters.maxBudget}
            onChange={(e) => updateFilter("maxBudget", e.target.value)}
            placeholder="Max budget ($)"
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none focus:border-slate-900 focus:bg-white"
          />

          <select
            aria-label="Room type"
            value={filters.roomType}
            onChange={(e) => updateFilter("roomType", e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none focus:border-slate-900 focus:bg-white"
          >
            <option value="all">Any room type</option>
            <option value="shared">Shared room</option>
            <option value="private">Private room</option>
          </select>

          <select
            aria-label="Gender preference"
            value={filters.gender}
            onChange={(e) => updateFilter("gender", e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none focus:border-slate-900 focus:bg-white"
          >
            <option value="all">Any gender</option>
            <option value="coed">Co-ed</option>
            <option value="female">Female only</option>
            <option value="male">Male only</option>
          </select>

          <select
            aria-label="Amenity"
            value={filters.amenity}
            onChange={(e) => updateFilter("amenity", e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none focus:border-slate-900 focus:bg-white"
          >
            <option value="">All amenities</option>
            {amenities.map((a) => (
              <option key={a.id} value={a.name}>
                {a.name}
              </option>
            ))}
          </select>

          <div className="sm:col-span-2 lg:col-span-4 flex items-center justify-end gap-2 pt-1">
            <Button type="button" variant="ghost" size="sm" onClick={resetFilters}>
              Reset
            </Button>
            <Button type="submit" variant="primary" size="sm">
              Apply filters
            </Button>
          </div>
        </form>
      </Card>

      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="min-h-screen py-12 text-center text-sm text-slate-600" role="status">
          Loading spaces...
        </div>
      ) : properties.length === 0 ? (
        <Card className="p-10 text-center">
          <p className="text-base font-semibold text-slate-900">
            No matching spaces found
          </p>
          <p className="mt-1 text-sm text-slate-600">
            Try adjusting your budget, room type, or amenity filters.
          </p>
        </Card>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {properties.map((prop) => (
            <Card key={prop.id} className="p-6 flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <Badge tone="neutral" className="capitalize">
                    {prop.gender_preference}
                  </Badge>
                  {prop.owner_verification === "verified" && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700">
                      <ShieldCheck className="h-3.5 w-3.5" />
                      Verified host
                    </span>
                  )}
                </div>

                <h2 className="mt-3 text-lg font-bold text-slate-950">
                  {prop.name}
                </h2>
                <p className="mt-1 flex items-center gap-1 text-xs text-slate-600">
                  <MapPin className="h-3.5 w-3.5 shrink-0" />
                  {prop.address}, {prop.city}
                </p>

                <p className="mt-3 text-xs leading-relaxed text-slate-600 line-clamp-2">
                  {prop.description}
                </p>

                <div className="mt-4 flex flex-wrap gap-1.5">
                  {(prop.amenities || []).slice(0, 4).map((item) => (
                    <span
                      key={item}
                      className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600"
                    >
                      {item}
                    </span>
                  ))}
                </div>
              </div>

              <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4">
                <div>
                  <p className="text-[11px] text-slate-500">Starting from</p>
                  <p className="text-base font-bold text-slate-950">
                    ${prop.starting_rent}
                    <span className="text-xs font-normal text-slate-600">/mo</span>
                  </p>
                </div>
                <Link to={`/spaces/${prop.id}`}>
                  <Button variant="primary" size="sm">
                    View rooms
                  </Button>
                </Link>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
