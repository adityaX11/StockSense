import { useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  Boxes,
  CheckCircle2,
  FileText,
  Layers,
  Menu,
  ShieldCheck,
  Sparkles,
  Truck,
  Warehouse,
  Wrench,
  X,
} from "lucide-react";

const FEATURES = [
  {
    icon: Boxes,
    title: "Multi-Godown Inventory",
    desc: "Track real-time stock balances, reserved units, damaged items, and atomic inter-godown transfers across Mumbai, Delhi, Bengaluru, or any region.",
  },
  {
    icon: BookOpen,
    title: "RAG Knowledge Base",
    desc: "Upload PDF, DOCX, TXT, and CSV contracts, FSSAI policies, and rate cards with automatic chunking, 384-dim embeddings, and vector indexing.",
  },
  {
    icon: Sparkles,
    title: "3-Mode AI Business Assistant",
    desc: "Switch between Knowledge RAG, live Inventory Function Calling, and combined Smart Business Intelligence grounded in real data.",
  },
  {
    icon: Layers,
    title: "Hybrid Search + Citations",
    desc: "Reciprocal Rank Fusion combines semantic cosine search with exact SKU/keyword search and returns verified document page citations.",
  },
  {
    icon: BarChart3,
    title: "Revenue & Expiry Analytics",
    desc: "Monitor 30-day revenue, gross margins, top-selling velocity, slow-moving capital, and near-expiry FEFO batch alerts in INR (₹).",
  },
  {
    icon: ShieldCheck,
    title: "Tenant-Isolated Security",
    desc: "JWT authentication, server-derived businessId isolation, RBAC (ADMIN / MANAGER / EMPLOYEE), and prompt-injection protection.",
  },
];

const AI_MODES = [
  {
    badge: "Mode 1",
    title: "Knowledge Assistant",
    icon: BookOpen,
    color: "bg-blue-50 text-blue-700 border-blue-200",
    example: '"What is the MOQ and late payment interest in the Sharma Agro agreement?"',
    result: "Returns exact contract terms citing [Source 1 · p.1] and [Source 2 · p.2] without inventing policy.",
  },
  {
    badge: "Mode 2",
    title: "Inventory Assistant",
    icon: Boxes,
    color: "bg-emerald-50 text-emerald-700 border-emerald-200",
    example: '"Which products are low stock, out of stock, or expiring soon?"',
    result: "Executes validated read-only tools against live MongoDB balances across every godown.",
  },
  {
    badge: "Mode 3",
    title: "Smart Business Assistant",
    icon: Sparkles,
    color: "bg-violet-50 text-violet-700 border-violet-200",
    example: '"Based on MOQ and live stock + pending POs, should we reorder Atta or Sugar?"',
    result: "Combines live inventory tables, open POs, and supplier PDF rules into actionable reorder steps.",
  },
];

const STEPS = [
  {
    step: "01",
    title: "Connect Your Godowns & SKUs",
    desc: "Add warehouses, suppliers, products, reorder points, and batch expiry dates—or explore instantly with preloaded wholesale data.",
  },
  {
    step: "02",
    title: "Upload Organizational Documents",
    desc: "Drop supplier agreements, return policies, purchase manuals, and rate-card CSVs into the Knowledge Base for instant vector indexing.",
  },
  {
    step: "03",
    title: "Ask & Act Across Any Device",
    desc: "Check alerts, track GST sales, inspect analytics, and query the AI Assistant from mobile, tablet, laptop, or desktop.",
  },
];

export default function HomeView() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="min-h-screen overflow-x-clip bg-gradient-to-b from-slate-50 via-white to-slate-50 text-slate-900">
      {/* Sticky Responsive Navbar */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/" className="flex items-center gap-2.5 shrink-0">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-white shadow-sm">
              <Warehouse className="h-5 w-5" />
            </div>
            <span className="text-lg font-bold tracking-tight">StockSense</span>
          </Link>

          {/* Desktop nav */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <a href="#features" className="hover:text-primary transition-colors">
              Features
            </a>
            <a href="#ai-modes" className="hover:text-primary transition-colors">
              AI Modes
            </a>
            <a href="#how-it-works" className="hover:text-primary transition-colors">
              How It Works
            </a>
          </nav>

          <div className="hidden md:flex items-center gap-2.5">
            <Link
              to="/login"
              className="rounded-lg px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 transition-colors"
            >
              Sign in
            </Link>
            <Link
              to="/register"
              className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-primary/90 transition-colors"
            >
              Get Started <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {/* Mobile hamburger button */}
          <button
            type="button"
            aria-label="Toggle menu"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="inline-flex md:hidden items-center justify-center rounded-lg border border-slate-200 p-2 text-slate-700 hover:bg-slate-100"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {/* Mobile dropdown menu */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-3 shadow-lg animate-fade-in">
            <div className="flex flex-col space-y-1 text-sm font-medium text-slate-700">
              <a
                href="#features"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg px-3 py-2 hover:bg-slate-100"
              >
                Features
              </a>
              <a
                href="#ai-modes"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg px-3 py-2 hover:bg-slate-100"
              >
                AI Modes
              </a>
              <a
                href="#how-it-works"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg px-3 py-2 hover:bg-slate-100"
              >
                How It Works
              </a>
            </div>
            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100">
              <Link
                to="/login"
                onClick={() => setMobileMenuOpen(false)}
                className="inline-flex items-center justify-center rounded-lg border border-slate-200 px-3 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Sign in
              </Link>
              <Link
                to="/register"
                onClick={() => setMobileMenuOpen(false)}
                className="inline-flex items-center justify-center gap-1 rounded-lg bg-primary px-3 py-2.5 text-sm font-semibold text-white hover:bg-primary/90"
              >
                Start Free
              </Link>
            </div>
          </div>
        )}
      </header>

      <main>
        {/* Hero Section */}
        <section className="mx-auto max-w-7xl px-4 pb-16 pt-12 sm:px-6 sm:pt-16 lg:px-8 lg:pt-20">
          <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
            <div className="lg:col-span-6 text-center lg:text-left">
              <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/5 px-3 py-1 text-[11px] sm:text-xs font-medium text-primary">
                <Sparkles className="h-3.5 w-3.5 shrink-0" />
                <span>AI-Powered Inventory &amp; Document RAG SaaS</span>
              </div>
              <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-5xl lg:text-[3.25rem] lg:leading-[1.1]">
                Smart Inventory Control Meets{" "}
                <span className="text-primary">Business Intelligence</span>
              </h1>
              <p className="mt-4 sm:mt-5 text-sm sm:text-base lg:text-lg leading-relaxed text-slate-600 max-w-2xl mx-auto lg:mx-0">
                Manage products, suppliers, godowns, GST sales, purchases, and
                batch expiry in one unified platform — then ask your AI Assistant
                questions backed by both live database telemetry and uploaded PDF
                contracts with verified page citations.
              </p>

              <div className="mt-7 flex flex-col sm:flex-row items-stretch sm:items-center justify-center lg:justify-start gap-3">
                <Link
                  to="/register"
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-6 py-3 text-sm font-semibold text-white shadow-md hover:bg-primary/90 transition-colors"
                >
                  Launch Your Workspace <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  to="/login"
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-6 py-3 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50 transition-colors"
                >
                  Open Dashboard
                </Link>
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-center lg:justify-start gap-x-5 gap-y-2 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                  Mobile, Tablet &amp; Desktop Ready
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                  Multi-Tenant RBAC
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                  Verified PDF Citations
                </span>
              </div>
            </div>

            {/* Hero Live Product Preview Card */}
            <div className="lg:col-span-6">
              <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-xl shadow-slate-200/60">
                <div className="mb-3 flex items-center justify-between border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-red-400" />
                    <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                    <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
                    <span className="ml-2 text-xs font-semibold text-slate-600">
                      Smart Business Assistant
                    </span>
                  </div>
                  <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary">
                    Live Demo Preview
                  </span>
                </div>

                {/* Mini KPI row */}
                <div className="mb-3 grid grid-cols-3 gap-2 sm:gap-3">
                  <div className="rounded-xl border border-slate-100 bg-slate-50 p-2.5">
                    <p className="text-[10px] text-slate-500">Godowns</p>
                    <p className="text-sm sm:text-base font-bold text-slate-900">3 Hubs</p>
                  </div>
                  <div className="rounded-xl border border-slate-100 bg-slate-50 p-2.5">
                    <p className="text-[10px] text-slate-500">Stock Value</p>
                    <p className="text-sm sm:text-base font-bold text-emerald-700">₹8.4L+</p>
                  </div>
                  <div className="rounded-xl border border-slate-100 bg-slate-50 p-2.5">
                    <p className="text-[10px] text-slate-500">Alerts</p>
                    <p className="text-sm sm:text-base font-bold text-amber-600">6 Active</p>
                  </div>
                </div>

                {/* Mock AI chat exchange */}
                <div className="space-y-2.5">
                  <div className="ml-auto max-w-[90%] rounded-xl bg-primary px-3.5 py-2 text-xs text-white">
                    Should we reorder Aashirvaad Atta or White Sugar based on MOQ?
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs space-y-2">
                    <div className="flex flex-wrap gap-1">
                      <span className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-blue-50 px-2 py-0.5 text-[10px] font-medium text-blue-700">
                        <Wrench className="h-2.5 w-2.5" /> Checking product stock
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-blue-50 px-2 py-0.5 text-[10px] font-medium text-blue-700">
                        <FileText className="h-2.5 w-2.5" /> Reading Supplier PDF
                      </span>
                    </div>
                    <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
                      <table className="w-full text-left text-[11px]">
                        <thead className="bg-slate-50 text-slate-600 border-b">
                          <tr>
                            <th className="px-2.5 py-1.5 font-semibold">SKU</th>
                            <th className="px-2.5 py-1.5 font-semibold">Stock</th>
                            <th className="px-2.5 py-1.5 font-semibold">MOQ</th>
                            <th className="px-2.5 py-1.5 font-semibold">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          <tr>
                            <td className="px-2.5 py-1.5 font-mono">SUG-M30-50</td>
                            <td className="px-2.5 py-1.5 font-semibold text-red-600">0 sacks</td>
                            <td className="px-2.5 py-1.5">20 sacks</td>
                            <td className="px-2.5 py-1.5 font-semibold text-red-600">Order Now</td>
                          </tr>
                          <tr>
                            <td className="px-2.5 py-1.5 font-mono">GRN-ATTA-10</td>
                            <td className="px-2.5 py-1.5 font-semibold text-amber-600">15 bags</td>
                            <td className="px-2.5 py-1.5">25 bags</td>
                            <td className="px-2.5 py-1.5 text-slate-600">PO In Transit</td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                    <p className="text-[11px] text-slate-600">
                      White Sugar is completely out of stock — place a PO for <strong>25 sacks</strong> (meets MOQ &amp; ₹50k MOV){" "}
                      <span className="rounded bg-blue-100 px-1 py-0.5 text-[10px] font-semibold text-blue-700">
                        Source 1 · p.1
                      </span>
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Core Features */}
        <section id="features" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Everything Your Wholesale Team Needs
            </h2>
            <p className="mt-3 text-sm sm:text-base text-slate-600">
              Built for distributors, grocery wholesalers, and multi-warehouse
              operations across phones, tablets, and desktops.
            </p>
          </div>
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ icon: Icon, title, desc }) => (
              <div
                key={title}
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition-all hover:border-primary/30 hover:shadow-md"
              >
                <div className="mb-3.5 flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="text-base font-semibold text-slate-900">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* 3 AI Modes Showcase */}
        <section id="ai-modes" className="bg-slate-900 py-16 text-white">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-2xl text-center">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-blue-200">
                <Sparkles className="h-3.5 w-3.5" />
                Hybrid RAG + Live Function Calling
              </span>
              <h2 className="mt-4 text-2xl font-bold tracking-tight sm:text-3xl">
                Three Purpose-Built AI Modes
              </h2>
              <p className="mt-3 text-sm sm:text-base text-slate-300">
                Choose exact document grounding, live inventory queries, or full
                combined business intelligence — all isolated to your business.
              </p>
            </div>
            <div className="mt-10 grid gap-5 md:grid-cols-3">
              {AI_MODES.map(({ badge, title, icon: Icon, example, result }) => (
                <div
                  key={title}
                  className="flex flex-col rounded-2xl border border-white/10 bg-white/5 p-6 backdrop-blur-sm"
                >
                  <div className="flex items-center justify-between">
                    <span className="rounded-full bg-primary/30 px-2.5 py-0.5 text-[11px] font-semibold text-blue-200">
                      {badge}
                    </span>
                    <Icon className="h-5 w-5 text-blue-300" />
                  </div>
                  <h3 className="mt-4 text-lg font-semibold">{title}</h3>
                  <p className="mt-3 rounded-xl border border-white/10 bg-slate-950/50 p-3 text-xs italic text-blue-100">
                    {example}
                  </p>
                  <p className="mt-3 text-sm leading-relaxed text-slate-300">
                    {result}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section id="how-it-works" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Get Started in Three Simple Steps
            </h2>
          </div>
          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {STEPS.map(({ step, title, desc }) => (
              <div key={step} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <span className="text-2xl font-extrabold text-primary/25">{step}</span>
                <h3 className="mt-2 text-base font-semibold text-slate-900">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Final CTA Banner */}
        <section className="mx-auto max-w-7xl px-4 pb-20 sm:px-6 lg:px-8">
          <div className="rounded-3xl bg-gradient-to-r from-primary to-blue-700 px-6 py-12 text-center text-white shadow-xl sm:px-12">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-white/15 mb-4">
              <Truck className="h-6 w-6" />
            </div>
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Ready to Upgrade Your Inventory &amp; Supply Chain?
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-sm sm:text-base text-blue-100">
              Start managing godowns, GST sales, suppliers, and AI-powered PDF
              knowledge from any phone, tablet, or laptop.
            </p>
            <div className="mt-7 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3">
              <Link
                to="/register"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-6 py-3 text-sm font-semibold text-primary shadow hover:bg-blue-50 transition-colors"
              >
                Create Free Workspace <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/login"
                className="inline-flex items-center justify-center rounded-xl border border-white/30 px-6 py-3 text-sm font-semibold text-white hover:bg-white/10 transition-colors"
              >
                Sign in to Existing Account
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* Responsive Footer */}
      <footer className="border-t border-slate-200 bg-white py-8">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 text-xs text-slate-500 sm:flex-row sm:px-6 lg:px-8">
          <div className="flex items-center gap-2 font-semibold text-slate-700">
            <Warehouse className="h-4 w-4 text-primary" />
            StockSense — AI-Powered Inventory Management
          </div>
          <div className="flex flex-wrap items-center justify-center gap-5">
            <a href="#features" className="hover:text-primary">Features</a>
            <a href="#ai-modes" className="hover:text-primary">AI Modes</a>
            <Link to="/login" className="hover:text-primary">Sign In</Link>
            <Link to="/register" className="hover:text-primary">Register</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
