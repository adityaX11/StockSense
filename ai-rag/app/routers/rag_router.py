from typing import List, Optional
import httpx
from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile
from pydantic import BaseModel, Field

from ..ingestion.chunking import chunk_document_pages
from ..ingestion.embeddings import generate_embeddings_batch
from ..ingestion.text_cleaning import clean_document_pages
from ..ingestion.vector_store import (
    count_chunks,
    delete_all_document_chunks,
    delete_old_versions,
    store_document_chunks,
)
from ..loaders.document_loaders import load_document
from ..retrieval.hybrid_search import retrieve_relevant_chunks
from ..security import verify_service_key
from ..services.assistant_service import handle_assistant_chat

router = APIRouter(prefix="/api/v1", dependencies=[Depends(verify_service_key)])


async def _run_ingestion(
    buffer: bytes,
    document_id: str,
    business_id: str,
    file_name: str,
    file_type: str,
    document_version: int,
    chunk_size: int,
    chunk_overlap: int,
    chunking_version: str,
):
    pages, total_pages = load_document(buffer, file_name, file_type, document_id)
    cleaned_pages = clean_document_pages(pages)
    if not cleaned_pages:
        raise HTTPException(status_code=400, detail="No readable text could be extracted from this document.")

    chunks = chunk_document_pages(
        pages=cleaned_pages,
        business_id=business_id,
        document_id=document_id,
        file_name=file_name,
        file_type=file_type,
        document_version=document_version,
        chunk_size=chunk_size,
        chunk_overlap=chunk_overlap,
        chunking_version=chunking_version,
    )
    if not chunks:
        raise HTTPException(status_code=400, detail="Document produced zero searchable chunks.")

    vectors, model, dims = await generate_embeddings_batch([c["content"] for c in chunks])
    store_document_chunks(chunks, vectors, model)
    verified_count = count_chunks(business_id, document_id, document_version)
    if verified_count == 0:
        raise HTTPException(status_code=500, detail="Vector insertion verification failed.")

    # Safely remove previous versions only AFTER new version vectors are verified
    delete_old_versions(business_id, document_id, keep_version=document_version)

    return {
        "document_id": document_id,
        "total_pages": total_pages or len(cleaned_pages),
        "total_chunks": verified_count,
        "embedding_model": model,
        "embedding_dimensions": dims,
        "document_version": document_version,
    }


@router.post("/ingest/document")
async def ingest_document_upload(
    document_id: str = Form(...),
    business_id: str = Form(...),
    file_name: str = Form(...),
    file_type: str = Form(...),
    document_version: int = Form(1),
    chunk_size: int = Form(1000),
    chunk_overlap: int = Form(150),
    chunking_version: str = Form("v1"),
    file: UploadFile = File(...),
):
    buffer = await file.read()
    try:
        return await _run_ingestion(
            buffer=buffer,
            document_id=document_id,
            business_id=business_id,
            file_name=file_name,
            file_type=file_type,
            document_version=document_version,
            chunk_size=chunk_size,
            chunk_overlap=chunk_overlap,
            chunking_version=chunking_version,
        )
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc))


class IngestUrlRequest(BaseModel):
    document_id: str
    business_id: str
    file_url: str
    file_name: str
    file_type: str
    document_version: int = 1
    chunk_size: int = 1000
    chunk_overlap: int = 150
    chunking_version: str = "v1"


@router.post("/ingest/from-url")
async def ingest_document_from_url(payload: IngestUrlRequest):
    try:
        async with httpx.AsyncClient(timeout=30.0) as client:
            resp = await client.get(payload.file_url)
            resp.raise_for_status()
            buffer = resp.content
        return await _run_ingestion(
            buffer=buffer,
            document_id=payload.document_id,
            business_id=payload.business_id,
            file_name=payload.file_name,
            file_type=payload.file_type,
            document_version=payload.document_version,
            chunk_size=payload.chunk_size,
            chunk_overlap=payload.chunk_overlap,
            chunking_version=payload.chunking_version,
        )
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc))


@router.delete("/ingest/document/{document_id}")
async def delete_document_vectors(document_id: str, business_id: str = Query(...)):
    deleted = delete_all_document_chunks(business_id, document_id)
    return {"document_id": document_id, "deleted_chunks": deleted}


class SearchRequest(BaseModel):
    business_id: str
    query: str = Field(..., min_length=1, max_length=2000)
    top_k: int = 5
    document_ids: List[str] = Field(default_factory=list)
    hybrid: bool = True
    threshold: Optional[float] = None


@router.post("/search")
async def search_documents(payload: SearchRequest):
    try:
        return await retrieve_relevant_chunks(
            business_id=payload.business_id,
            query=payload.query,
            top_k=payload.top_k,
            document_ids=payload.document_ids,
            hybrid=payload.hybrid,
            threshold=payload.threshold,
        )
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc))


class AssistantChatRequest(BaseModel):
    business_id: str
    user_id: str
    role: str = "EMPLOYEE"
    mode: str = "smart"
    message: str = Field(..., min_length=1, max_length=4000)
    conversation_id: Optional[str] = None
    document_ids: List[str] = Field(default_factory=list)


@router.post("/assistant/chat")
async def assistant_chat(payload: AssistantChatRequest):
    try:
        return await handle_assistant_chat(
            business_id=payload.business_id,
            user_id=payload.user_id,
            role=payload.role,
            mode=payload.mode,
            message=payload.message,
            conversation_id=payload.conversation_id,
            document_ids=payload.document_ids,
        )
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc))
