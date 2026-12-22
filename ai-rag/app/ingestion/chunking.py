from typing import Dict, List
from langchain_text_splitters import RecursiveCharacterTextSplitter
from ..config import get_settings
from .text_cleaning import detect_heading


def chunk_document_pages(
    pages: List[Dict],
    business_id: str,
    document_id: str,
    file_name: str,
    file_type: str,
    document_version: int = 1,
    chunk_size: int | None = None,
    chunk_overlap: int | None = None,
    chunking_version: str = "v1",
) -> List[Dict]:
    settings = get_settings()
    size = int(chunk_size or settings.RAG_CHUNK_SIZE)
    overlap = min(int(chunk_overlap if chunk_overlap is not None else settings.RAG_CHUNK_OVERLAP), int(size * 0.4))

    splitter = RecursiveCharacterTextSplitter(
        chunk_size=size,
        chunk_overlap=overlap,
        separators=["\n\n", "\nRow ", "\n# ", "\n", ". ", " ", ""],
    )

    chunks: List[Dict] = []
    global_idx = 0
    for page in pages:
        page_text = (page.get("text") or "").strip()
        if not page_text:
            continue
        page_number = int(page.get("metadata", {}).get("pageNumber", 1))
        for content in splitter.split_text(page_text):
            trimmed = content.strip()
            if not trimmed:
                continue
            chunks.append(
                {
                    "businessId": business_id,
                    "documentId": document_id,
                    "content": trimmed,
                    "chunkIndex": global_idx,
                    "pageNumber": page_number,
                    "documentVersion": int(document_version),
                    "chunkingVersion": chunking_version,
                    "metadata": {
                        "fileName": file_name,
                        "fileType": file_type,
                        "heading": detect_heading(trimmed),
                        "section": "",
                    },
                    "idempotencyKey": f"{business_id}:{document_id}:v{document_version}:c{global_idx}:{chunking_version}",
                }
            )
            global_idx += 1
    return chunks
