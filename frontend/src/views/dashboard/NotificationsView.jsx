import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Bell, CheckCheck } from "lucide-react";
import { Button, Card, Badge } from "@/components/ui/primitives";
import { apiFetch } from "@/lib/api-client";
import { formatRelativeTime } from "@/lib/utils";
import { useAppStore } from "@/store/useAppStore";

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState([]);
  const setUnreadNotifications = useAppStore((s) => s.setUnreadNotifications);

  async function load() {
    const data = await apiFetch("/api/notifications").catch(() => ({ notifications: [], unreadCount: 0 }));
    setNotifications(data.notifications || []);
    setUnreadNotifications(data.unreadCount || 0);
  }
  useEffect(() => { load(); }, []);

  async function markAllRead() {
    await apiFetch("/api/notifications", { method: "PATCH", body: JSON.stringify({ markAllRead: true }) });
    load();
  }

  const badgeVariant = (sev) =>
    sev === "critical" ? "destructive" : sev === "warning" ? "warning" : sev === "success" ? "success" : "default";

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2"><Bell className="h-6 w-6 text-primary" />Notifications</h1>
          <p className="text-sm text-muted-foreground">Stock alerts, document indexing updates, and system activity</p>
        </div>
        <Button variant="outline" onClick={markAllRead}><CheckCheck className="h-4 w-4" />Mark All Read</Button>
      </div>

      <div className="space-y-2.5">
        {notifications.length === 0 ? (
          <Card className="p-10 text-center text-sm text-muted-foreground">You are all caught up.</Card>
        ) : (
          notifications.map((n) => (
            <Card key={n._id} className={`p-4 flex items-start justify-between gap-4 ${n.isRead ? "opacity-75" : "border-primary/30 bg-primary/[0.02]"}`}>
              <div>
                <div className="flex items-center gap-2">
                  <Badge variant={badgeVariant(n.severity)}>{n.type}</Badge>
                  <p className="text-sm font-semibold">{n.title}</p>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">{n.message}</p>
                {n.link && (
                  <Link to={n.link} className="mt-1.5 inline-block text-xs font-medium text-primary hover:underline">
                    View Details →
                  </Link>
                )}
              </div>
              <span className="shrink-0 text-[11px] text-muted-foreground">{formatRelativeTime(n.createdAt)}</span>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
