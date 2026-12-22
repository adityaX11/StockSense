import { useState } from "react";
import { Eye, EyeOff, Lock, Loader2, ShieldCheck } from "lucide-react";
import { Alert, Button, Input, Label, Modal } from "@/components/ui/primitives";
import { apiFetch } from "@/lib/api-client";
import { cn, formatCurrency } from "@/lib/utils";
import { useAppStore } from "@/store/useAppStore";

/**
 * Displays sensitive revenue amounts masked as "₹••••••" by default.
 * Clicking or tapping prompts the user for their account password,
 * verifies it server-side (bcrypt), and reveals the amount temporarily
 * (auto-hides after 2 minutes or whenever the user taps Hide / refreshes).
 */
export default function ProtectedRevenue({
  value,
  currency = "INR",
  className = "",
  maskText = "₹••••••",
  label = "Total Revenue",
}) {
  const { revenueUnlocked, unlockRevenue, lockRevenue } = useAppStore();
  const [modalOpen, setModalOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  function handleOpen(e) {
    e.preventDefault();
    e.stopPropagation();
    setError("");
    setPassword("");
    setModalOpen(true);
  }

  function handleHide(e) {
    e.preventDefault();
    e.stopPropagation();
    lockRevenue();
  }

  async function handleVerify(e) {
    e.preventDefault();
    if (!password) {
      setError("Please enter your password.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      await apiFetch("/api/auth/verify-password", {
        method: "POST",
        body: JSON.stringify({ password }),
      });
      unlockRevenue(2 * 60 * 1000); // auto-hide again after 2 minutes
      setModalOpen(false);
      setPassword("");
    } catch (err) {
      setError(err.message || "Incorrect password.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      {revenueUnlocked ? (
        <span className={cn("inline-flex items-center gap-1.5 flex-wrap", className)}>
          <span>{formatCurrency(value, currency)}</span>
          <button
            type="button"
            onClick={handleHide}
            title="Hide revenue"
            aria-label="Hide revenue"
            className="inline-flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground transition-colors shrink-0"
          >
            <EyeOff className="h-3.5 w-3.5" />
          </button>
        </span>
      ) : (
        <button
          type="button"
          onClick={handleOpen}
          title="Tap and enter password to reveal"
          aria-label={`Reveal ${label}`}
          className={cn(
            "group inline-flex items-center gap-1.5 rounded-lg px-1 -mx-1 py-0.5 text-left transition-colors hover:bg-muted/80 focus:outline-none focus:ring-2 focus:ring-ring",
            className
          )}
        >
          <span className="tracking-wider select-none">{maskText}</span>
          <span className="inline-flex items-center gap-0.5 rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 group-hover:border-primary/40 group-hover:bg-primary/5 group-hover:text-primary transition-colors">
            <Lock className="h-2.5 w-2.5" />
            <Eye className="h-2.5 w-2.5" />
          </span>
        </button>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={`Unlock ${label}`}
        description="Enter your account password to view protected financial figures."
        maxWidth="max-w-sm"
      >
        <form onSubmit={handleVerify} className="space-y-4">
          {error && <Alert variant="error">{error}</Alert>}

          <div className="space-y-1.5">
            <Label htmlFor="rev-password">Account Password</Label>
            <div className="relative">
              <Input
                id="rev-password"
                type={showPassword ? "text" : "password"}
                autoFocus
                required
                placeholder="Enter your password"
                className="pr-10"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
            Verified securely on the server. Auto-hides after 2 minutes.
          </p>

          <div className="flex justify-end gap-2 pt-1">
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={loading}>
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              Reveal Revenue
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
