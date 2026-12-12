import { Link, Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { Card } from "./ui/Card";
import { Badge } from "./ui/Badge";
import { Button } from "./ui/Button";

export function ProtectedRoute({ children, roles }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-16 text-center text-sm text-slate-500">
        Checking session...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (roles && !roles.includes(user.role)) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16">
        <Card className="p-8 text-center space-y-4">
          <Badge tone="neutral">Access Restricted</Badge>
          <h1 className="text-2xl font-bold text-slate-950">
            You do not have permission to view this page
          </h1>
          <p className="text-sm text-slate-600">
            This area requires {roles.join(" or ")} access. You are currently
            signed in as {user.role}.
          </p>
          <div className="pt-2">
            <Link to="/">
              <Button variant="primary">Back to Home</Button>
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  return children;
}
