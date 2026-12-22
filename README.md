<div align="center">

# StockSense

### AI-Powered Inventory Management & Business Intelligence Platform

**A multi-tenant MERN Stack + Python FastAPI RAG SaaS platform that unifies real-time warehouse operations with Retrieval-Augmented Generation (RAG), Hybrid Vector Search, and Controlled AI Function Calling.**

[![Frontend](https://img.shields.io/badge/Frontend-React%2019%20%2B%20Vite-2563EB?style=flat-square&logo=react)](./frontend)
[![Backend](https://img.shields.io/badge/Backend-Node.js%20%2B%20Express-16A34A?style=flat-square&logo=express)](./backend)
[![AI Service](https://img.shields.io/badge/AI%20%26%20RAG-FastAPI%20%2B%20LangChain-7C3AED?style=flat-square&logo=fastapi)](./ai-rag)
[![Database](https://img.shields.io/badge/Database-MongoDB%20Atlas%20Vector%20Search-00ED64?style=flat-square&logo=mongodb)](./database)
[![Deploy](https://img.shields.io/badge/Deploy-Vercel%20%2B%20Render-0F172A?style=flat-square&logo=vercel)](./render.yaml)
[![License: MIT](https://img.shields.io/badge/License-MIT-F59E0B?style=flat-square)](./LICENSE)

</div>

---

## Table of Contents

- [Project Overview & Abstraction](#project-overview--abstraction)
- [Key Features](#key-features)
- [System Architecture](#system-architecture)
- [AI & RAG Engineering Pipeline](#ai--rag-engineering-pipeline)
- [Three AI Assistant Modes](#three-ai-assistant-modes)
- [Security & Multi-Tenant Model](#security--multi-tenant-model)
- [Technology Stack](#technology-stack)
- [Repository Structure](#repository-structure)
- [API Endpoints Reference](#api-endpoints-reference)
- [Database Collections](#database-collections)
- [Environment Configuration](#environment-configuration)
- [Local Development Setup](#local-development-setup)
- [Testing & Verification](#testing--verification)
- [Sample Business Documents](#sample-business-documents)
- [Production Deployment (Vercel + Render)](#production-deployment-vercel--render)
- [Troubleshooting](#troubleshooting)

---

## Project Overview & Abstraction

Traditional inventory tools track *how much* stock you have, while critical business rules — **supplier MOQs, volume discounts, GST/payment terms, return windows, and FSSAI/expiry handling policies** — stay locked inside disconnected PDFs, DOCX manuals, and CSV rate cards.

**StockSense** bridges both worlds inside a single multi-tenant SaaS platform composed of **three independent, decoupled services**:

1. **Presentation Layer (`frontend/`)** — Responsive React + Vite SPA delivering a public SaaS landing page, a personalized Workspace Home command center, full inventory/godown operations, an administrative Knowledge Base, and a rich Markdown-formatted AI Assistant interface across mobile, tablet, laptop, and desktop screens.
2. **Core Business & API Layer (`backend/`)** — Node.js + Express REST API owning authentication (JWT + bcryptjs), RBAC, strict `businessId` tenant isolation, Mongoose persistence, Cloudinary document storage, Multer uploads, inventory/sales/purchase/transfer business logic, and a private internal tool gateway for the AI microservice.
3. **AI & RAG Intelligence Layer (`ai-rag/`)** — Python + FastAPI microservice orchestrating document loading (`PDF`, `DOCX`, `TXT`, `CSV`), text cleaning, LangChain `RecursiveCharacterTextSplitter` chunking, 384-dimensional neural embeddings (`sentence-transformers/all-MiniLM-L6-v2` via lightweight ONNX `fastembed` or Hugging Face Inference Router), MongoDB Atlas Vector Search + Atlas Search fused with **Reciprocal Rank Fusion (RRF)**, Groq LLM inference, prompt-injection safeguards, verified page citations, and **12 read-only validated function-calling tools**.

> **Design Principle:** The browser never talks to FastAPI or MongoDB directly, and the LLM never executes arbitrary database queries. Every request flows through authenticated, tenant-scoped service boundaries.

---

## Key Features

### Operational & Inventory Modules
- **Public Home Page (`/`)** — Responsive SaaS landing page with live product preview mockup, mobile navigation drawer, capability highlights, and 3-mode AI overview.
- **Personalized Workspace Home (`/dashboard/home`)** — Time-aware greeting, inline *Ask Smart AI* launcher (`?q=...`), urgent action strip (out-of-stock, low-stock, expiry watch, unread alerts), quick actions grid, recent AI conversations, and live notification feed.
- **Dashboard & Analytics (`/dashboard`, `/dashboard/analytics`)** — Recharts revenue/profit trends, top-selling SKUs, slow-moving tied-up capital, procurement spend, and configurable date windows (`7d` / `30d` / `90d`).
- **Category-Wise Warehouse Management (`/dashboard/warehouses`)** — Inspect items and color-coded category breakdowns inside each godown, compare **This Godown Qty vs. Overall Org Total**, and execute real-time **`- Sell`**, **`+ Add`**, or **`Damage`** updates that immediately sync across the entire organization.
- **Products & Categories (`/dashboard/products`, `/dashboard/categories`)** — SKU management, cost/selling pricing, reorder points, batch numbers, expiry dates, and supplier/category linking.
- **Inventory Ledger (`/dashboard/inventory`)** — Atomic stock adjustments with immutable `StockTransaction` audit history (`PURCHASE_IN`, `SALE_OUT`, `TRANSFER_IN/OUT`, `ADJUSTMENT`, `DAMAGE`, `RETURN_IN`).
- **Stock Transfers (`/dashboard/transfers`)** — Atomic inter-godown transfers with automatic dual ledger entries and notification logging.
- **Suppliers, Purchase Orders & Sales (`/dashboard/suppliers`, `/dashboard/purchases`, `/dashboard/sales`)** — Vendor lead times, credit terms, MOV, PO lifecycle (`DRAFT` → `ORDERED` → `RECEIVED`), and sales invoicing with live profit calculation.
- **Expiry Alerts (`/dashboard/expiry`)** — Lookahead filtering (`14d` / `30d` / `60d` / `180d`) with expired/near-expiry badges and inventory value at risk.
- **Password-Protected Revenue Privacy** — Sensitive revenue and gross profit amounts are masked by default as `₹••••••` across Home, Dashboard, Analytics, and Sales. Tapping prompts for the user's account password, verifies it server-side via `POST /api/auth/verify-password`, displays an eye-off hide control, and auto-re-locks after **2 minutes**, refresh, or logout.
- **Show/Hide Password Toggle** — Available on Login, Register, and the Revenue Unlock modal.
- **Knowledge Base (`/dashboard/knowledge-base`)** — Upload, SHA-256 duplicate detection, search/filter, metadata inspection, chunk debugger, retry failed jobs, versioned reindexing, delete with vector cleanup, and live hybrid search tester.
- **Notifications & Settings (`/dashboard/notifications`, `/dashboard/settings`)** — Unread alert center, profile/password management, and Admin-only RAG configuration (`chunkSize`, `chunkOverlap`, `topK`, `relevanceThreshold`).
- **Full Device Responsiveness** — Optimized for 320px smartphones through tablets, laptops, and desktops (bottom-sheet modals, slide-over navigation & AI chat history drawers, `100dvh` mobile-safe chat layout, and horizontally scrollable tables).

---

## System Architecture

```mermaid
flowchart LR
    User["User (Mobile / Tablet / Desktop)"]
    FE["frontend/\nReact + Vite + Router + Axios\n(Vercel)"]
    BE["backend/\nNode.js + Express + Mongoose\n(Render / Docker)"]
    AI["ai-rag/\nPython + FastAPI + LangChain\n(Render / Docker)"]
    DB[("MongoDB Atlas\nCollections + Vector Search")]
    CLD["Cloudinary\nRaw Document Storage"]
    GROQ["Groq API\n(qwen/qwen3.8-27b)"]
    EMB["Embedding Engine\nfastembed ONNX (local)\nor HF Router API"]

    User -->|"HTTPS SPA"| FE
    FE -->|"REST JSON + JWT Bearer / Cookie"| BE
    BE -->|"CRUD, Aggregations & Audit"| DB
    BE -->|"Signed Raw Uploads"| CLD
    BE -->|"X-Service-Key + businessId"| AI
    AI -->|"Vector & Keyword Search\n+ Chat Memory"| DB
    AI -->|"Function Calling Tools\n/api/internal/tools/* + X-Service-Key"| BE
    AI -->|"LLM Inference"| GROQ
    AI -->|"384-dim Vectors"| EMB
```

---

## AI & RAG Engineering Pipeline

### Document Ingestion Flow (8 Stages)
```text
Upload (PDF / DOCX / TXT / CSV, max 15 MB)
  → Validate Auth, RBAC, MIME/Extension & Size
  → Compute SHA-256 File Hash (duplicate detection per business)
  → Store Original Asset in Cloudinary (authenticated raw asset)
  → Extract Text with Page / Row Metadata (pypdf, python-docx, csv.DictReader, UTF-8)
  → Clean Text (normalize whitespace/breaks, de-hyphenate wraps, drop empty pages, preserve tables & numbers)
  → Chunk via LangChain RecursiveCharacterTextSplitter (default: 1000 chars / 150 overlap)
  → Generate 384-dim Embeddings (sentence-transformers/all-MiniLM-L6-v2 — never fabricated)
  → Idempotent Bulk Upsert into MongoDB DocumentChunks
  → Verify Persisted Count → Activate New Version → Clean Up Stale Old Version Chunks
```

### Hybrid Retrieval & Generation Flow
```text
User Query
  → Query Embedding (same 384-dim model)
  → Parallel Retrieval (scoped strictly to businessId + active COMPLETED docs):
       A. MongoDB Atlas Vector Search ($vectorSearch, cosine similarity)
       B. MongoDB Atlas Search ($search, fuzzy keyword matching on content, fileName, heading)
  → Reciprocal Rank Fusion (RRF) deduplication & weighted rank merging
  → Relevance Threshold Filtering (drops low-score noise)
  → Prompt-Injection Sanitization + <untrusted_document_context> XML Fencing
  → Groq LLM Inference (with parallel tool execution in Smart/Inventory modes)
  → Structured Markdown Response + Verified [Source N] Page Citations + Recommendations
```

### Performance Optimizations Built-In
- **Fast default Groq model:** `qwen/qwen3.8-27b` (~3× faster per turn than larger reasoning models with zero hidden reasoning-token overhead; auto-applies `reasoning_effort="low"` if switched to `openai/gpt-oss-*`).
- **Parallel tool execution:** Multiple function-calling tools requested in a single turn execute concurrently via `asyncio.gather()`.
- **Parallel hybrid retrieval:** Vector search and keyword search run simultaneously.
- **Persistent HTTP keep-alive pool:** Shared `httpx.AsyncClient` eliminates per-tool TCP/TLS handshakes between FastAPI and Express.
- **Startup pre-warmup:** FastAPI pre-warms MongoDB Atlas and the local ONNX embedding model on server boot.
- **Structured Markdown UI:** Assistant responses render safely with `react-markdown` + `remark-gfm` (responsive bordered tables, accent section headers, deduplicated tool-call badges, and interactive `[Source N]` citation pills).

---

## Three AI Assistant Modes

| Mode | Purpose | Data Sources |
| --- | --- | --- |
| **Knowledge Assistant** | Policies, contracts, MOQs, return windows, warranties, SOPs | RAG over authorized business documents with verified page citations |
| **Inventory Assistant** | Stock values, low/out-of-stock SKUs, expiring batches, sales velocity | 12 read-only validated function-calling tools via Express |
| **Smart Business Assistant** | Complex reorder & operational decisions combining contracts + live data | Hybrid RAG + all 12 live business tools executed in parallel |

### Controlled Read-Only Function Calling Tools (`ai-rag/app/tools/inventory_tools.py`)
1. `getInventorySummary`
2. `getLowStockProducts`
3. `getOutOfStockProducts`
4. `getExpiringProducts`
5. `getTopSellingProducts`
6. `getSlowMovingProducts`
7. `getSalesAnalytics` *(restricted to `ADMIN` / `MANAGER`)*
8. `getSupplierDetails`
9. `getPurchaseHistory` *(restricted to `ADMIN` / `MANAGER`)*
10. `getWarehouseInventory`
11. `getProductDetails`
12. `getInventoryTransactions`
13. `searchBusinessDocuments` *(RAG tool enabled in Smart mode)*

---

## Security & Multi-Tenant Model

- **Authentication:** `bcryptjs` password hashing (12 salt rounds) + signed JWT (`Authorization: Bearer <token>` and HTTP-only cookie).
- **Strict Tenant Isolation:** Every database query, aggregation, document upload, vector search, tool call, and AI conversation derives `businessId` exclusively from the authenticated user's MongoDB record — client-supplied `businessId` values are always ignored/stripped.
- **Role-Based Access Control (RBAC):** `ADMIN`, `MANAGER`, and `EMPLOYEE` enforced on Express routes and internal AI tool execution.
- **Service-to-Service Auth:** Express ↔ FastAPI traffic requires a shared `AI_SERVICE_KEY` validated in constant time (`crypto.timingSafeEqual` / `hmac.compare_digest`).
- **Prompt Injection Defense:** Document text is scrubbed for instruction-override patterns and isolated inside `<untrusted_document_context>` tags with explicit system-prompt precedence.
- **Protected Revenue Lock:** Server-verified password unlock with memory-only state and 2-minute auto-relock.
- **Operational Guardrails:** `helmet`, strict `CORS_ORIGIN`, `express-rate-limit`, Zod payload validation, SHA-256 upload deduplication, and `AuditLog` tracking.

---

## Technology Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** (`frontend/`) | React 19, Vite 6, JavaScript, Tailwind CSS 3, Shadcn-style UI primitives, React Router DOM 7, Zustand 5, Axios, Recharts, Lucide React, `react-markdown`, `remark-gfm` |
| **Backend** (`backend/`) | Node.js 20+, Express 4, MongoDB Atlas, Mongoose 8, `jsonwebtoken`, `bcryptjs`, Multer, Cloudinary, Zod, Helmet, CORS, `express-rate-limit`, Morgan, Axios |
| **AI & RAG** (`ai-rag/`) | Python 3.11+, FastAPI, Uvicorn, Pydantic Settings, LangChain (`langchain`, `langchain-core`, `langchain-text-splitters`), Groq SDK (`qwen/qwen3.8-27b`), `fastembed` ONNX (`sentence-transformers/all-MiniLM-L6-v2`, 384-dim) + optional Hugging Face Router API, PyMongo, HTTPX, `pypdf`, `python-docx`, NumPy |
| **Database** (`database/`) | MongoDB Atlas, Atlas Vector Search (`cosine`), Atlas Search (`lucene.standard`) |
| **Deployment** | Vercel (`frontend/`), Render Docker Web Services (`backend/` & `ai-rag/` via `render.yaml`), Docker Compose (local) |

---

## Repository Structure

```text
StockSense/
├── frontend/                           # Service 1: React + Vite SPA (Vercel)
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js
│   ├── vercel.json                     # SPA fallback rewrite rules
│   ├── .env.example
│   └── src/
│       ├── main.jsx
│       ├── App.jsx                     # React Router DOM routes
│       ├── components/
│       │   ├── ai/MarkdownMessage.jsx  # Structured GFM tables + [Source N] pills
│       │   ├── dashboard/AppShell.jsx  # Responsive sidebar & mobile drawer
│       │   └── ui/
│       │       ├── primitives.jsx      # Reusable UI components & bottom-sheet modals
│       │       └── ProtectedRevenue.jsx# Password-protected ₹•••••• reveal component
│       ├── views/
│       │   ├── HomeView.jsx            # Public SaaS landing page
│       │   ├── LoginView.jsx           # Login with show/hide password toggle
│       │   ├── RegisterView.jsx        # Workspace signup with password toggle
│       │   └── dashboard/              # 16 responsive workspace views
│       ├── store/useAppStore.js        # Zustand global state & revenue lock timer
│       ├── lib/api-client.js           # Axios instance with JWT interceptor
│       ├── lib/utils.js                # INR (en-IN) currency & date formatters
│       └── styles/globals.css
│
├── backend/                            # Service 2: Node.js + Express REST API
│   ├── Dockerfile
│   ├── package.json
│   ├── .env.example
│   ├── tests/validation.test.js        # Zod, bcrypt & JWT unit tests
│   └── src/
│       ├── server.js                   # Express app bootstrap & middleware
│       ├── config/env.js
│       ├── db/connection.js            # Mongoose Atlas connection
│       ├── middleware/
│       │   ├── auth.js                 # JWT, RBAC & X-Service-Key guards
│       │   └── errorHandler.js         # Centralized JSON error handler
│       ├── lib/
│       │   ├── aiClient.js             # Secure Axios client -> FastAPI
│       │   ├── api-response.js
│       │   ├── audit.js
│       │   ├── cloudinary.js
│       │   ├── errors.js
│       │   └── validation.js           # Zod schemas
│       ├── models/                     # 16 Mongoose schemas & compound indexes
│       ├── services/inventory/         # Inventory, sales & purchase domain services
│       └── routes/                     # 8 modular Express routers
│           ├── auth.routes.js          # /register, /login, /logout, /me, /verify-password
│           ├── business.routes.js      # /business, /profile
│           ├── catalog.routes.js       # /categories, /products, /suppliers, /warehouses, /:id/stock
│           ├── inventory.routes.js     # /inventory, /transfers, /expiry, /purchases, /sales
│           ├── analytics.routes.js     # /dashboard/summary, /analytics, /notifications
│           ├── knowledge.routes.js     # Upload, CRUD, process, reindex, chunks, search
│           ├── ai.routes.js            # Chat proxy + conversations CRUD
│           └── internal.routes.js      # Private /api/internal/tools/:toolName gateway
│
├── ai-rag/                             # Service 3: Python + FastAPI + LangChain RAG
│   ├── Dockerfile
│   ├── requirements.txt
│   ├── .env.example
│   ├── tests/test_rag_pipeline.py      # Python unit tests (cleaning, RRF, citations)
│   └── app/
│       ├── main.py                     # FastAPI app + startup warmup
│       ├── config.py                   # Pydantic settings
│       ├── db.py                       # PyMongo Atlas client
│       ├── security.py                 # Constant-time X-Service-Key verification
│       ├── loaders/document_loaders.py # PDF, DOCX, TXT, CSV extraction
│       ├── ingestion/                  # Cleaning, chunking, embeddings, vector store
│       ├── retrieval/                  # Fusion (cosine/RRF) & hybrid Atlas search
│       ├── generation/prompt_builder.py# Injection guard & citation formatter
│       ├── tools/inventory_tools.py    # 12 read-only tools -> Express internal API
│       ├── services/                   # Groq client, conversation memory, 3-mode assistant
│       └── routers/rag_router.py       # /api/v1/ingest/*, /search, /assistant/chat
│
├── database/
│   ├── indexes/setup-atlas-indexes.mjs # Atlas Vector Search & Atlas Search creator
│   └── seeds/seed.mjs                  # Demo dataset seeder
│
├── sample-docs/                        # Ready-to-upload sample org PDFs, TXT & CSV
├── docker-compose.yml                  # Optional local multi-service runner
├── render.yaml                         # Render Blueprint for backend + ai-rag
├── ARCHITECTURE.md                     # Architectural diagram & security overview
└── package.json                        # Convenience root scripts
```

---

## API Endpoints Reference

### Express Public API (`/api/*`)
| Group | Method & Path | Access |
| --- | --- | --- |
| **Health** | `GET /health` | Public |
| **Auth** | `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`, `POST /api/auth/verify-password` | Public / Auth |
| **Business** | `GET /api/business`, `PATCH /api/business`, `PATCH /api/profile` | Auth / `ADMIN` |
| **Catalog** | `GET/POST/DELETE /api/categories`, `GET/POST /api/products`, `GET/PATCH/DELETE /api/products/:id`, `GET/POST/DELETE /api/suppliers` | Auth / `ADMIN`/`MANAGER` |
| **Warehouses** | `GET/POST /api/warehouses`, `GET /api/warehouses/:id/stock` | Auth / `ADMIN`/`MANAGER` |
| **Inventory** | `GET/POST /api/inventory`, `GET/POST /api/transfers`, `GET /api/expiry` | Auth / `ADMIN`/`MANAGER` |
| **Trade** | `GET/POST/PATCH /api/purchases`, `GET/POST /api/sales` | Auth / `ADMIN`/`MANAGER` |
| **Insights** | `GET /api/dashboard/summary`, `GET /api/analytics`, `GET/PATCH /api/notifications` | Auth / `ADMIN`/`MANAGER` |
| **Knowledge** | `POST /api/knowledge/documents/upload`, `GET /api/knowledge/documents`, `GET/DELETE /api/knowledge/documents/:id`, `POST .../:id/process`, `POST .../:id/reindex`, `GET .../:id/status`, `GET .../:id/chunks`, `POST /api/knowledge/search` | Auth / `ADMIN`/`MANAGER` |
| **AI & Memory** | `POST /api/ai/rag-chat`, `POST /api/ai/inventory-chat`, `POST /api/ai/assistant`, `GET/POST /api/ai/conversations`, `GET/PATCH/DELETE /api/ai/conversations/:id` | Auth |
| **Internal** | `POST /api/internal/tools/:toolName` | `X-Service-Key` only |

### FastAPI AI/RAG Internal API (`/api/v1/*`)
All `/api/v1/*` endpoints require the `X-Service-Key` header.
- `GET /health` — Service health check
- `POST /api/v1/ingest/document` — Multipart upload ingestion (load → clean → chunk → embed → store)
- `POST /api/v1/ingest/from-url` — Re-ingest/reindex from signed Cloudinary URL
- `DELETE /api/v1/ingest/document/{document_id}` — Remove all vector chunks for a document
- `POST /api/v1/search` — Hybrid Atlas Vector Search + Keyword RRF search
- `POST /api/v1/assistant/chat` — Unified 3-mode AI handler (`knowledge`, `inventory`, `smart`)

---

## Database Collections

Shared MongoDB Atlas database (`stocksense`):
- `businesses` — Workspace settings, currency (`INR`), timezone, and RAG tuning config
- `users` — Accounts, `passwordHash`, RBAC `role`, and `businessId`
- `categories`, `products`, `suppliers`, `warehouses` — Master catalog entities
- `inventories` — Per-product, per-warehouse `availableQuantity`, `reservedQuantity`, `damagedQuantity`
- `stocktransactions` — Immutable audit ledger of every stock movement
- `stocktransfers` — Inter-godown transfer records
- `purchaseorders`, `sales` — Procurement orders & GST sales invoices
- `notifications` — Low-stock, out-of-stock, expiry, transfer, and ingestion alerts
- `documents` — Uploaded Knowledge Base metadata, SHA-256 hash, version & processing status
- `DocumentChunks` — Text chunks, **384-dim `embedding` vectors**, page numbers, `idempotencyKey` (indexed with `document_chunks_vector_index` and `document_chunks_text_index`)
- `aiconversations` — Per-user, per-business windowed conversation history with sources & tool logs
- `auditlogs` — Security and administrative action audit trail

---

## Environment Configuration

Each service uses its **own `.env` file** (all real `.env` files are ignored by [`.gitignore`](./.gitignore); only `.env.example` templates are committed).

| Service | Template | Key Variables |
| --- | --- | --- |
| **Frontend** | [`frontend/.env.example`](./frontend/.env.example) | `VITE_API_BASE_URL` |
| **Backend** | [`backend/.env.example`](./backend/.env.example) | `PORT`, `NODE_ENV`, `CORS_ORIGIN`, `MONGODB_URI`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `AI_SERVICE_URL`, `AI_SERVICE_KEY`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` |
| **AI / RAG** | [`ai-rag/.env.example`](./ai-rag/.env.example) | `PORT`, `ENVIRONMENT`, `MONGODB_URI`, `MONGODB_DB_NAME`, `AI_SERVICE_KEY`, `EXPRESS_INTERNAL_URL`, `GROQ_API_KEY`, `GROQ_MODEL` (`qwen/qwen3.8-27b`), `EMBEDDING_PROVIDER` (`local_fastembed` or `huggingface_api`), `EMBEDDING_MODEL` (`sentence-transformers/all-MiniLM-L6-v2`), `EMBEDDING_DIMENSIONS` (`384`), `HUGGINGFACE_API_KEY`, `RAG_*`, `AI_HISTORY_WINDOW` |

> **Important:** `AI_SERVICE_KEY` **must be identical** in both `backend/.env` and `ai-rag/.env`.

---

## Local Development Setup

### 1. Create Environment Files
```powershell
Copy-Item frontend\.env.example frontend\.env
Copy-Item backend\.env.example backend\.env
Copy-Item ai-rag\.env.example ai-rag\.env
```
Generate strong secrets:
```powershell
node -e "console.log('JWT_SECRET=' + require('crypto').randomBytes(32).toString('hex'))"
node -e "console.log('AI_SERVICE_KEY=' + require('crypto').randomBytes(32).toString('hex'))"
```

### 2. Provision MongoDB Atlas Search Indexes (once)
```powershell
$env:MONGODB_URI="mongodb+srv://<user>:<password>@<cluster>.mongodb.net/stocksense?retryWrites=true&w=majority"
npm run atlas:indexes
```

### 3. (Optional) Seed Demo Account
```powershell
npm run seed
```

### 4. Start All 3 Services
**Terminal 1 — FastAPI AI/RAG (`:8000`)**
```powershell
cd ai-rag
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

**Terminal 2 — Express Backend (`:5000`)**
```powershell
cd backend
npm install
npm run dev
```

**Terminal 3 — React + Vite Frontend (`:5173`)**
```powershell
cd frontend
npm install
npm run dev
```

Or run everything with Docker Compose:
```powershell
docker compose up --build
```

---

## Testing & Verification

```powershell
# Backend unit tests (Zod validation, bcrypt hashing, JWT round-trip)
npm --prefix backend test

# Frontend production build check
npm --prefix frontend run build

# Python AI/RAG unit tests (cleaning, headings, cosine similarity, RRF fusion, prompt-injection guards, citations)
python -m unittest -v ai-rag/tests/test_rag_pipeline.py
```

---

## Sample Business Documents

Ready-to-upload files are included in [`sample-docs/`](./sample-docs) for testing multi-page PDF extraction, chunking, hybrid retrieval, and verified source citations:
- `sharma-agro-supplier-agreement-2026.pdf` *(3 pages — MOQs, volume rebates, Net 15, lead times, e-Way bill, warranty)*
- `fssai-return-and-expiry-policy.pdf` *(3 pages — FEFO rules, `<20d` clearance discounts, quarantine SOP, PO approval thresholds)*
- `stocksense-purchase-operations-manual.pdf` *(2 pages — reorder formula, inter-godown transfer SOP, vendor matrix)*
- `indian-wholesale-rate-card.csv` *(16 SKUs — INR cost, MRP, MOQ, lead time, preferred godown)*

---

## Production Deployment (Vercel + Render)

1. **MongoDB Atlas:** Allow cloud IP access (`0.0.0.0/0` in Network Access) and confirm both `document_chunks_vector_index` and `document_chunks_text_index` are `READY`.
2. **Backend & AI/RAG on Render:** Deploy via [`render.yaml`](./render.yaml) (or two Docker Web Services with `rootDir: backend` and `rootDir: ai-rag`, Health Check Path `/health`).
   - Set `AI_SERVICE_URL` on `stocksense-backend` → live FastAPI URL.
   - Set `EXPRESS_INTERNAL_URL` on `stocksense-ai-rag` → live Express URL.
   - Ensure `AI_SERVICE_KEY` matches on both services.
3. **Frontend on Vercel:** Import the repo with **Root Directory: `frontend`**, Framework Preset **Vite**, Build Command `npm run build`, Output Directory `dist`, and environment variable `VITE_API_BASE_URL` set to your live Express URL (no trailing slash). [`frontend/vercel.json`](./frontend/vercel.json) handles React Router SPA deep links automatically.
4. **CORS:** Set `CORS_ORIGIN` on `stocksense-backend` to your exact Vercel URL (e.g., `https://your-app.vercel.app`, no trailing slash).

---

## Troubleshooting

- **"Network Error" in browser on Vercel:** Verify `CORS_ORIGIN` on Render `stocksense-backend` exactly matches your Vercel origin with **no trailing `/`**.
- **Groq `404 model_not_found`:** Check active models on your Groq account and update `GROQ_MODEL` in `ai-rag` (default: `qwen/qwen3.8-27b`).
- **Hugging Face `HTTP 402` or DNS error:** Keep `EMBEDDING_PROVIDER=local_fastembed` to run `sentence-transformers/all-MiniLM-L6-v2` locally via ONNX with no billing card required.
- **Cold start delay on Render Free tier:** Free web services sleep after 15 minutes of inactivity and take ~30–50 seconds to wake on the first request.

---

## License

This project is licensed under the **MIT License** — see the [LICENSE](./LICENSE) file for details.

---

<div align="center">
  Built with clean service separation for real-world inventory intelligence &amp; secure enterprise RAG.
</div>
