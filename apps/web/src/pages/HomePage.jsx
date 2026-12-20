import { Link } from "react-router-dom";
import { ChevronRight, ShieldCheck, Sparkles, Users } from "lucide-react";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";

const heroCards = [
  {
    title: "Verified Spaces",
    description:
      "Every shared room and apartment listing is reviewed for accurate rent, deposit, rules, and amenities.",
    to: "/spaces"
  },
  {
    title: "Roommate Match",
    description:
      "Compare sleep schedules, cleanliness, study or work habits, and lifestyle preferences with compatibility scores.",
    to: "/roommates"
  },
  {
    title: "Simple Booking",
    description:
      "Send join requests online, track owner approvals in real time, and manage move-in dates without brokers.",
    to: "/spaces"
  }
];

const roommateNodes = [
  { name: "Ananya Verma", match: "94% match", tag: "Quiet & Early Bird" },
  { name: "Rohan Mehta", match: "89% match", tag: "Remote Engineer" },
  { name: "Sara Khan", match: "91% match", tag: "Grad Student" }
];

const sampleListings = [
  { name: "Maple Residency", area: "Koramangala", price: "$320/mo" },
  { name: "Studio 42 Loft", area: "Indiranagar", price: "$410/mo" },
  { name: "Oakwood Shared Suite", area: "HSR Layout", price: "$280/mo" }
];

export function HomePage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8 space-y-16">
      {/* Hero Container */}
      <section className="relative overflow-hidden rounded-[2rem] border border-white/80 bg-gradient-to-b from-[#dbe8ff] via-[#eef3ff] to-[#f8f9fc] p-6 pt-12 shadow-[0_20px_60px_rgba(30,41,59,0.06)] sm:p-10 sm:pt-16">
        <div className="mx-auto max-w-3xl text-center">
          <h1 className="text-4xl font-bold tracking-tight text-slate-950 sm:text-6xl leading-[1.08]">
            Find Today your{" "}
            <span className="font-serif-accent italic font-normal text-indigo-700">
              Ideal
            </span>{" "}
            Shared Space
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-sm text-slate-600 sm:text-base">
            Discover verified co-living rooms, match with compatible roommates,
            and book directly with property owners.
          </p>
        </div>

        {/* Architectural Visual Banner */}
        <div className="mx-auto mt-8 max-w-4xl overflow-hidden rounded-3xl border border-white/70 bg-white/50 shadow-sm">
          <div className="grid items-center gap-6 bg-gradient-to-r from-slate-900 via-slate-800 to-indigo-950 p-6 text-white sm:grid-cols-12 sm:p-8">
            <div className="sm:col-span-7 space-y-3">
              <Badge tone="blue" className="bg-white/15 text-white border-white/20">
                Verified Co-Living
              </Badge>
              <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
                Transparent rent, real roommates, zero broker fees.
              </h2>
              <p className="text-sm text-slate-300">
                Filter by budget, city, room type, gender preference, and
                included amenities in seconds.
              </p>
            </div>
            <div className="sm:col-span-5 grid grid-cols-2 gap-3 text-left">
              <div className="rounded-2xl bg-white/10 p-3.5 backdrop-blur-sm border border-white/10">
                <p className="text-xs text-slate-300">Avg. Match Score</p>
                <p className="mt-1 text-2xl font-bold">92%</p>
              </div>
              <div className="rounded-2xl bg-white/10 p-3.5 backdrop-blur-sm border border-white/10">
                <p className="text-xs text-slate-300">Verified Owners</p>
                <p className="mt-1 text-2xl font-bold">100%</p>
              </div>
              <div className="col-span-2 rounded-2xl bg-white/10 p-3.5 backdrop-blur-sm border border-white/10 flex items-center justify-between">
                <div>
                  <p className="text-xs text-slate-300">Active Shared Rooms</p>
                  <p className="text-sm font-semibold">Move-in ready this week</p>
                </div>
                <ShieldCheck className="h-5 w-5 text-emerald-300" />
              </div>
            </div>
          </div>
        </div>

        {/* Overlapping 3 Frosted Feature Cards */}
        <div className="mt-6 grid gap-4 md:grid-cols-3">
          {heroCards.map((card) => (
            <Link
              key={card.title}
              to={card.to}
              className="group rounded-2xl border border-white bg-white/85 p-5 backdrop-blur-md shadow-xs transition-all hover:-translate-y-0.5 hover:bg-white hover:shadow-md flex flex-col justify-between"
            >
              <div>
                <h3 className="text-base font-semibold text-slate-950">
                  {card.title}
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-slate-600">
                  {card.description}
                </p>
              </div>
              <div className="mt-5 flex items-center justify-between text-xs font-semibold text-slate-900">
                <span>Find more</span>
                <ChevronRight className="h-4 w-4 text-slate-500 transition-transform group-hover:translate-x-0.5 group-hover:text-slate-900" />
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Mid Section Header */}
      <section className="text-center space-y-3">
        <Badge tone="purple">Platform Tools</Badge>
        <h2 className="mx-auto max-w-2xl text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">
          Unified discovery, smart matching,{" "}
          <span className="font-serif-accent italic font-normal">
            effortless living
          </span>
        </h2>
        <p className="mx-auto max-w-xl text-sm text-slate-600">
          Built for students, young professionals, property owners, and admins
          to coordinate shared living from one place.
        </p>
      </section>

      {/* Bento Grid */}
      <section className="grid gap-5 md:grid-cols-12">
        {/* Left Column Stack (8 cols) */}
        <div className="md:col-span-8 grid gap-5 sm:grid-cols-2">
          {/* Light Card: Unified Dashboard */}
          <Card className="p-6 flex flex-col justify-between">
            <div>
              <h3 className="text-lg font-semibold text-slate-950">
                Unified dashboard
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                Track booking requests, room availability, occupancy, and
                tenant profiles in one clean interface.
              </p>
            </div>
            <div className="mt-6 rounded-2xl border border-slate-100 bg-slate-50 p-4 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-700">Occupancy Rate</span>
                <span className="font-semibold text-indigo-600">88%</span>
              </div>
              <div className="h-2 w-full rounded-full bg-slate-200 overflow-hidden">
                <div className="h-full w-[88%] rounded-full bg-gradient-to-r from-indigo-500 to-purple-500" />
              </div>
              <div className="grid grid-cols-2 gap-2 pt-1 text-[11px] text-slate-600">
                <div className="rounded-xl bg-white p-2.5 border border-slate-100">
                  <p>Pending Requests</p>
                  <p className="mt-0.5 text-sm font-bold text-slate-900">12</p>
                </div>
                <div className="rounded-xl bg-white p-2.5 border border-slate-100">
                  <p>Verified Profiles</p>
                  <p className="mt-0.5 text-sm font-bold text-slate-900">96%</p>
                </div>
              </div>
            </div>
          </Card>

          {/* Dark Card: Compatible Roommates */}
          <Card className="border-slate-900! bg-slate-950! p-6 text-white flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold">Compatible</h3>
                <Users className="h-4 w-4 text-indigo-400" />
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                Smart scoring pairs roommates by sleep schedule, cleanliness,
                smoking policy, and budget fit.
              </p>
            </div>
            <div className="mt-6 space-y-2.5">
              {roommateNodes.map((person) => (
                <div
                  key={person.name}
                  className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/5 px-3.5 py-2.5"
                >
                  <div>
                    <p className="text-xs font-medium text-white">{person.name}</p>
                    <p className="text-[11px] text-slate-300">{person.tag}</p>
                  </div>
                  <span className="rounded-full bg-indigo-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-300">
                    {person.match}
                  </span>
                </div>
              ))}
            </div>
          </Card>

          {/* Wide Warm Gradient Card */}
          <Card className="sm:col-span-2 border-0 bg-gradient-to-r from-[#fff1e6] via-[#fde8ef] to-[#e9e8ff] p-6 sm:p-8 flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
            <div className="max-w-sm space-y-3">
              <h3 className="text-2xl font-bold tracking-tight text-slate-950">
                From single rooms to full co-living buildings
              </h3>
              <p className="text-xs leading-relaxed text-slate-600">
                Property owners can publish room counts, set availability
                dates, and approve verified tenants with zero manual spreadsheet
                coordination.
              </p>
              <div className="pt-1">
                <Link to="/spaces">
                  <Button variant="primary" size="md">
                    Explore spaces
                  </Button>
                </Link>
              </div>
            </div>

            <div className="flex-1 space-y-2.5">
              <div className="rounded-2xl bg-white/90 p-3.5 shadow-xs border border-white">
                <div className="flex items-center justify-between text-xs font-medium text-slate-800">
                  <span>Lifestyle Match Score</span>
                  <span className="text-emerald-600 font-semibold">94 / 100</span>
                </div>
                <div className="mt-2 h-2 rounded-full bg-slate-100 overflow-hidden">
                  <div className="h-full w-[94%] rounded-full bg-emerald-500" />
                </div>
              </div>
              <div className="rounded-2xl bg-white/90 p-3.5 shadow-xs border border-white">
                <div className="flex items-center justify-between text-xs font-medium text-slate-800">
                  <span>Profile Verification</span>
                  <span className="text-indigo-600 font-semibold">ID Checked</span>
                </div>
                <div className="mt-2 h-2 rounded-full bg-slate-100 overflow-hidden">
                  <div className="h-full w-full rounded-full bg-indigo-500" />
                </div>
              </div>
            </div>
          </Card>
        </div>

        {/* Right Tall Card (4 cols) */}
        <Card className="md:col-span-4 p-6 flex flex-col justify-between bg-gradient-to-b from-white to-slate-100">
          <div className="text-center space-y-2">
            <Badge tone="neutral">Curated</Badge>
            <h3 className="text-2xl font-bold tracking-tight text-slate-950">
              Verified homes. Smarter living.
            </h3>
            <p className="text-xs leading-relaxed text-slate-600">
              Clear pricing, transparent deposits, and community rules upfront
              so you can move in with confidence.
            </p>
          </div>

          <div className="mt-6 space-y-3">
            {sampleListings.map((listing) => (
              <div
                key={listing.name}
                className="flex items-center justify-between rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-xs"
              >
                <div>
                  <p className="text-sm font-semibold text-slate-900">
                    {listing.name}
                  </p>
                  <p className="text-xs text-slate-600">{listing.area}</p>
                </div>
                <span className="rounded-full bg-slate-950 px-3 py-1 text-xs font-semibold text-white">
                  {listing.price}
                </span>
              </div>
            ))}
          </div>

          <div className="mt-6 pt-2">
            <Link to="/register" className="block">
              <Button variant="secondary" className="w-full">
                <Sparkles className="h-4 w-4 text-indigo-600" />
                Create your profile
              </Button>
            </Link>
          </div>
        </Card>
      </section>
    </div>
  );
}
