import { useEffect, useState } from "react";
import { Save, Loader2 } from "lucide-react";
import {
  Button, Card, CardContent, CardHeader, CardTitle, CardDescription, Input, Label, Alert,
} from "@/components/ui/primitives";
import { apiFetch } from "@/lib/api-client";
import { useAppStore } from "@/store/useAppStore";

export default function SettingsPage() {
  const user = useAppStore((s) => s.user);
  const [name, setName] = useState(user?.name || "");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [business, setBusiness] = useState(null);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    if (user?.name) setName(user.name);
    apiFetch("/api/business")
      .then((d) => setBusiness(d.business))
      .catch(() => {});
  }, [user]);

  async function saveProfile(e) {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      await apiFetch("/api/profile", {
        method: "PATCH",
        body: JSON.stringify({
          name,
          ...(newPassword ? { currentPassword, newPassword } : {}),
        }),
      });
      setCurrentPassword("");
      setNewPassword("");
      setFeedback({ type: "success", message: "Profile updated." });
    } catch (err) {
      setFeedback({ type: "error", message: err.message });
    } finally {
      setSaving(false);
    }
  }

  async function saveBusiness(e) {
    e.preventDefault();
    if (!business) return;
    setSaving(true);
    setFeedback(null);
    try {
      await apiFetch("/api/business", {
        method: "PATCH",
        body: JSON.stringify({
          name: business.name,
          industry: business.industry,
          settings: business.settings,
        }),
      });
      setFeedback({ type: "success", message: "Business & RAG settings saved." });
    } catch (err) {
      setFeedback({ type: "error", message: err.message });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6 animate-fade-in max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Profile & Settings</h1>
        <p className="text-sm text-muted-foreground">Manage your account credentials, business defaults, and RAG tuning</p>
      </div>

      {feedback && <Alert variant={feedback.type}>{feedback.message}</Alert>}

      <Card>
        <CardHeader><CardTitle>User Profile</CardTitle><CardDescription>{user?.email} · Role: {user?.role}</CardDescription></CardHeader>
        <CardContent>
          <form onSubmit={saveProfile} className="space-y-3.5">
            <div className="space-y-1"><Label>Full Name</Label><Input value={name} onChange={(e) => setName(e.target.value)} /></div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1"><Label>Current Password</Label><Input type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} /></div>
              <div className="space-y-1"><Label>New Password</Label><Input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="Leave blank to keep" /></div>
            </div>
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              <Save className="h-4 w-4" />Save Profile
            </Button>
          </form>
        </CardContent>
      </Card>

      {business && user?.role === "ADMIN" && (
        <Card>
          <CardHeader><CardTitle>Business & RAG Pipeline Configuration</CardTitle><CardDescription>Applies to new documents uploaded to this business</CardDescription></CardHeader>
          <CardContent>
            <form onSubmit={saveBusiness} className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1"><Label>Business Name</Label><Input value={business.name} onChange={(e) => setBusiness({ ...business, name: e.target.value })} /></div>
              <div className="space-y-1"><Label>Industry</Label><Input value={business.industry || ""} onChange={(e) => setBusiness({ ...business, industry: e.target.value })} /></div>
              <div className="space-y-1">
                <Label>Chunk Size (chars)</Label>
                <Input
                  type="number"
                  value={business.settings?.ragConfig?.chunkSize ?? 1000}
                  onChange={(e) => setBusiness({ ...business, settings: { ...business.settings, ragConfig: { ...business.settings?.ragConfig, chunkSize: Number(e.target.value) } } })}
                />
              </div>
              <div className="space-y-1">
                <Label>Chunk Overlap (chars)</Label>
                <Input
                  type="number"
                  value={business.settings?.ragConfig?.chunkOverlap ?? 150}
                  onChange={(e) => setBusiness({ ...business, settings: { ...business.settings, ragConfig: { ...business.settings?.ragConfig, chunkOverlap: Number(e.target.value) } } })}
                />
              </div>
              <div className="space-y-1">
                <Label>Top-K Chunks</Label>
                <Input
                  type="number"
                  value={business.settings?.ragConfig?.topK ?? 5}
                  onChange={(e) => setBusiness({ ...business, settings: { ...business.settings, ragConfig: { ...business.settings?.ragConfig, topK: Number(e.target.value) } } })}
                />
              </div>
              <div className="space-y-1">
                <Label>Relevance Threshold (0–1)</Label>
                <Input
                  type="number"
                  step="0.05"
                  min="0"
                  max="1"
                  value={business.settings?.ragConfig?.relevanceThreshold ?? 0.35}
                  onChange={(e) => setBusiness({ ...business, settings: { ...business.settings, ragConfig: { ...business.settings?.ragConfig, relevanceThreshold: Number(e.target.value) } } })}
                />
              </div>
              <div className="sm:col-span-2 pt-2">
                <Button type="submit" disabled={saving}>
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                  Save Business Settings
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
