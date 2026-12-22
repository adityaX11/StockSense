import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Warehouse, Loader2 } from "lucide-react";
import { Button, Card, Input, Label, Alert } from "@/components/ui/primitives";
import { apiFetch, setStoredToken } from "@/lib/api-client";
import { useAppStore } from "@/store/useAppStore";

export default function LoginPage() {
  const navigate = useNavigate();
  const setUser = useAppStore((s) => s.setUser);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const data = await apiFetch("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      if (data.token) setStoredToken(data.token);
      setUser(data.user);
      navigate("/dashboard/home");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-slate-50 via-blue-50/30 to-slate-100 p-4">
      <Card className="w-full max-w-md p-7 shadow-lg">
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-white shadow-sm">
            <Warehouse className="h-6 w-6" />
          </div>
          <h1 className="text-xl font-bold tracking-tight">Sign in to StockSense</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Access your inventory workspace & AI assistant
          </p>
        </div>

        {error && (
          <Alert variant="error" className="mb-4">
            {error}
          </Alert>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="email">Work Email</Label>
            <Input
              id="email"
              type="email"
              required
              placeholder="admin@company.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              type="password"
              required
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          <Button type="submit" className="w-full h-10" disabled={loading}>
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            Sign In
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-muted-foreground">
          New to StockSense?{" "}
          <Link to="/register" className="font-medium text-primary hover:underline">
            Create a business account
          </Link>
        </p>
      </Card>
    </div>
  );
}
