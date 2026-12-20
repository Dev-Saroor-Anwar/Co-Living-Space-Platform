import { Link } from "react-router-dom";
import { Building2, Globe, Mail, ShieldCheck } from "lucide-react";

const footerColumns = [
  {
    title: "Platform",
    links: [
      { label: "Browse Shared Rooms", to: "/spaces" },
      { label: "Roommate Matching", to: "/roommates" },
      { label: "Verified Listings", to: "/spaces" },
      { label: "Housing Guidelines", to: "/spaces" }
    ]
  },
  {
    title: "Residents & Owners",
    links: [
      { label: "Tenant Profiles", to: "/register" },
      { label: "Owner Dashboard", to: "/owner" },
      { label: "Booking Requests", to: "/spaces" },
      { label: "Safety Verification", to: "/admin" }
    ]
  },
  {
    title: "Company",
    links: [
      { label: "About CoLiving", to: "/" },
      { label: "Student Resources", to: "/spaces" },
      { label: "Support & Disputes", to: "/admin" },
      { label: "Contact Us", to: "/login" }
    ]
  }
];

export function Footer() {
  return (
    <footer className="border-t border-slate-200/80 bg-[#f5f6fa]">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="grid gap-10 md:grid-cols-12">
          <div className="md:col-span-4">
            <Link to="/" className="flex items-center gap-2.5">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-slate-950 text-white">
                <Building2 className="h-4 w-4" />
              </span>
              <span className="text-base font-bold tracking-tight text-slate-950">
                coliving
              </span>
            </Link>
            <p className="mt-3 max-w-xs text-sm leading-relaxed text-slate-600">
              From verified room discovery to compatible roommate matching and
              simple move-in management.
            </p>
            <div className="mt-5 flex items-center gap-2.5">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600">
                <Globe className="h-3.5 w-3.5" />
              </span>
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600">
                <ShieldCheck className="h-3.5 w-3.5" />
              </span>
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600">
                <Mail className="h-3.5 w-3.5" />
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 md:col-span-8">
            {footerColumns.map((col) => (
              <div key={col.title}>
                <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-900">
                  {col.title}
                </h2>
                <ul className="mt-2.5 space-y-0.5">
                  {col.links.map((item) => (
                    <li key={item.label}>
                      <Link
                        to={item.to}
                        className="inline-block py-1.5 text-sm text-slate-600 transition-colors hover:text-slate-900"
                      >
                        {item.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-slate-200/80 pt-6 text-xs text-slate-600 sm:flex-row sm:items-center">
          <div className="flex gap-5">
            <span>Terms of Use</span>
            <span>Privacy Policy</span>
          </div>
          <p>© {new Date().getFullYear()} CoLiving Space Platform. All rights reserved.</p>
        </div>
      </div>
    </footer>
  );
}
