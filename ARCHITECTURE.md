# StockSense Architecture — 3-Service MERN + FastAPI RAG

StockSense consists of **three independent services** sharing **MongoDB Atlas** (no Next.js anywhere).

```mermaid
flowchart LR
    Browser["Browser"] -->|"HTTPS / SPA"| Frontend["frontend/ (React + Vite + Router + Axios + Zustand + Recharts)"]
    Frontend -->|"REST API + JWT Bearer / Cookie"| Backend["backend/ (Node.js + Express + Mongoose + Multer)"]
    Backend -->|"CRUD & Analytics"| MongoDB[("MongoDB Atlas + Vector Search")]
    Backend -->|"Private HTTP + X-Service-Key"| AIRAG["ai-rag/ (Python + FastAPI + LangChain + Groq + HF Embeddings)"]
    AIRAG -->|"DocumentChunks & aiconversations"| MongoDB
    AIRAG -->|"Function Calling -> /api/internal/tools/* + X-Service-Key"| Backend
    AIRAG -->|"LLM Inference"| Groq["Groq API"]
    AIRAG -->|"384-dim Embeddings"| HF["Hugging Face Inference (all-MiniLM-L6-v2)"]
```

## Service Boundaries

| Service | Folder | Tech Stack | Deploy Target |
| --- | --- | --- | --- |
| **1. Frontend** | `frontend/` | React 19, Vite, JavaScript, Tailwind CSS, Shadcn-style UI, React Router DOM, Zustand, Axios, Recharts | Vercel (`frontend/vercel.json`) |
| **2. Backend** | `backend/` | Node.js, Express.js, Mongoose, JWT, bcryptjs, Multer, Cloudinary, Zod, Helmet, CORS, Rate Limit | Render / Railway / Fly.io / Docker (`backend/Dockerfile`) |
| **3. AI & RAG** | `ai-rag/` | Python 3.11+, FastAPI, LangChain, Groq API, Hugging Face `sentence-transformers/all-MiniLM-L6-v2`, MongoDB Atlas Vector Search, `pypdf`, `python-docx` | Render / Railway / Cloud Run / Docker (`ai-rag/Dockerfile`) |
| **4. Shared DB Scripts** | `database/` | Atlas Vector Search & Atlas Search index setup + demo seed script | Run once against MongoDB Atlas |

## Security Model
1. **Browser → Express**: Authenticated via JWT (`Authorization: Bearer <token>` and HTTP-only cookie). Every route derives `businessId` from MongoDB `users` record—never trusts client input.
2. **Express → FastAPI**: Protected by shared `AI_SERVICE_KEY` sent via `X-Service-Key` and validated using constant-time `hmac.compare_digest`.
3. **FastAPI → Express (Function Calling)**: All 12 read-only inventory tools call Express `/api/internal/tools/:toolName` using the same `X-Service-Key` header and server-verified `X-Business-Id` / `X-User-Role`.
4. **Prompt Injection Defense**: Document passages are sanitized and wrapped inside `<untrusted_document_context>` tags.
