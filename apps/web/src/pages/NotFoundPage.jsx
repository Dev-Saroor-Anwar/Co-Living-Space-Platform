import { Link } from "react-router-dom";
import { Badge } from "../components/ui/Badge";
import { Card } from "../components/ui/Card";

export function NotFoundPage() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-16">
      <Card className="p-8 text-center space-y-4">
        <Badge tone="neutral">404</Badge>
        <h1 className="text-2xl font-bold text-slate-950">Page not found</h1>
        <p className="text-sm text-slate-600">
          This page doesn't exist or has moved. Check the address, or start again from the home page.
        </p>
        <div className="pt-2">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-full bg-slate-950 px-5 py-2.5 text-sm font-medium text-white hover:bg-slate-800"
          >
            Back to Home
          </Link>
        </div>
      </Card>
    </div>
  );
}
