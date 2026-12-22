# StockSense — MERN Stack + FastAPI RAG Platform

Three independent services sharing **MongoDB Atlas** (zero Next.js):

1. **`frontend/`** — React.js + Vite + Tailwind CSS + Shadcn UI primitives + React Router DOM + Zustand + Axios + Recharts
2. **`backend/`** — Node.js + Express.js + Mongoose + JWT + bcryptjs + Multer + Cloudinary
3. **`ai-rag/`** — Python + FastAPI + LangChain + Groq API + Hugging Face (`sentence-transformers/all-MiniLM-L6-v2`) + MongoDB Atlas Vector Search
4. **`database/`** — Atlas Vector Search / Search index setup & demo seed scripts

See [ARCHITECTURE.md](./ARCHITECTURE.md) for the service diagram and security model.

## Local Development Setup

### 1. Environment Variables
Create separate `.env` files from each service's `.env.example`:
- `frontend/.env` (`VITE_API_BASE_URL=http://localhost:5000`)
- `backend/.env` (`MONGODB_URI`, `JWT_SECRET`, `AI_SERVICE_URL`, `AI_SERVICE_KEY`, optional `CLOUDINARY_*`)
- `ai-rag/.env` (`MONGODB_URI`, `AI_SERVICE_KEY`, `EXPRESS_INTERNAL_URL`, `GROQ_API_KEY`, `HUGGINGFACE_API_KEY`)

> `AI_SERVICE_KEY` must match in both `backend/.env` and `ai-rag/.env`.

### 2. Provision MongoDB Atlas Indexes (once)
```powershell
MONGODB_URI="mongodb+srv://..." npm run atlas:indexes
```

### 3. Run the 3 Services Independently

**AI / RAG Service (FastAPI — port 8000)**
```powershell
cd ai-rag
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

**Backend API (Express — port 5000)**
```powershell
cd backend
npm install
npm run dev
```

**Frontend SPA (React + Vite — port 5173)**
```powershell
cd frontend
npm install
npm run dev
```

Or launch all three via Docker Compose:
```powershell
docker compose up --build
```

## Vercel & Independent Service Deployment
- **Frontend (`frontend/`)**: Deploy on Vercel with Root Directory set to `frontend` (`vercel.json` handles SPA rewrites). Set `VITE_API_BASE_URL` to your deployed Express backend URL.
- **Backend (`backend/`)**: Deploy via `backend/Dockerfile` on Render, Railway, Fly.io, or Cloud Run.
- **AI/RAG (`ai-rag/`)**: Deploy via `ai-rag/Dockerfile` on Render, Railway, or Cloud Run.
