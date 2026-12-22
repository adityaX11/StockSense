import { useEffect, useState } from "react";
import { Plus, Trash2, Tags, Loader2 } from "lucide-react";
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  Label,
  Alert,
} from "@/components/ui/primitives";
import { apiFetch } from "@/lib/api-client";

export default function CategoriesPage() {
  const [categories, setCategories] = useState([]);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [color, setColor] = useState("#2563eb");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function load() {
    try {
      const data = await apiFetch("/api/categories");
      setCategories(data.categories || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function handleAdd(e) {
    e.preventDefault();
    setError("");
    try {
      await apiFetch("/api/categories", {
        method: "POST",
        body: JSON.stringify({ name, description, color }),
      });
      setName("");
      setDescription("");
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDelete(id) {
    await apiFetch(`/api/categories?id=${id}`, { method: "DELETE" }).catch((e) =>
      setError(e.message)
    );
    load();
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Categories</h1>
        <p className="text-sm text-muted-foreground">Organize products into logical catalog groups</p>
      </div>
      {error && <Alert variant="error">{error}</Alert>}

      <div className="grid gap-5 lg:grid-cols-3">
        <Card>
          <CardHeader><CardTitle>New Category</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={handleAdd} className="space-y-3">
              <div className="space-y-1">
                <Label>Name *</Label>
                <Input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Electronics" />
              </div>
              <div className="space-y-1">
                <Label>Description</Label>
                <Input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Laptops, phones, accessories" />
              </div>
              <div className="space-y-1">
                <Label>Badge Color</Label>
                <Input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="h-9 w-20 p-1" />
              </div>
              <Button type="submit" className="w-full"><Plus className="h-4 w-4" />Add Category</Button>
            </form>
          </CardContent>
        </Card>

        <div className="lg:col-span-2 grid gap-3 sm:grid-cols-2 content-start">
          {loading ? (
            <Loader2 className="h-5 w-5 animate-spin text-primary" />
          ) : categories.length === 0 ? (
            <Card className="sm:col-span-2 p-8 text-center text-sm text-muted-foreground">
              No categories created yet.
            </Card>
          ) : (
            categories.map((c) => (
              <Card key={c._id} className="flex items-start justify-between p-4">
                <div className="flex items-start gap-3">
                  <div
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-white"
                    style={{ backgroundColor: c.color || "#2563eb" }}
                  >
                    <Tags className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold">{c.name}</p>
                    <p className="text-xs text-muted-foreground">{c.description || "No description"}</p>
                  </div>
                </div>
                <Button variant="ghost" size="icon" onClick={() => handleDelete(c._id)}>
                  <Trash2 className="h-4 w-4 text-muted-foreground hover:text-destructive" />
                </Button>
              </Card>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
