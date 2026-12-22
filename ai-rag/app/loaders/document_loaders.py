import csv
import io
from typing import Dict, List, Tuple
from docx import Document as DocxDocument
from pypdf import PdfReader


SUPPORTED_TYPES = {"pdf", "docx", "txt", "csv"}
ROWS_PER_VIRTUAL_PAGE = 50


def load_pdf(buffer: bytes, file_name: str, document_id: str) -> Tuple[List[Dict], int]:
    reader = PdfReader(io.BytesIO(buffer))
    total_pages = len(reader.pages)
    pages = []
    for idx, page in enumerate(reader.pages, start=1):
        text = (page.extract_text() or "").strip()
        pages.append(
            {
                "text": text,
                "metadata": {
                    "fileName": file_name,
                    "fileType": "pdf",
                    "pageNumber": idx,
                    "totalPages": total_pages,
                    "documentId": document_id,
                },
            }
        )
    return pages, total_pages


def load_docx(buffer: bytes, file_name: str, document_id: str) -> Tuple[List[Dict], int]:
    doc = DocxDocument(io.BytesIO(buffer))
    lines = [p.text.strip() for p in doc.paragraphs if p.text and p.text.strip()]
    for table in doc.tables:
        for row in table.rows:
            cells = [c.text.strip() for c in row.cells]
            if any(cells):
                lines.append(" | ".join(cells))
    full_text = "\n".join(lines).strip()
    sections = [s.strip() for s in full_text.split("\f") if s.strip()] or ([full_text] if full_text else [])
    pages = [
        {
            "text": section,
            "metadata": {
                "fileName": file_name,
                "fileType": "docx",
                "pageNumber": idx,
                "totalPages": len(sections),
                "documentId": document_id,
            },
        }
        for idx, section in enumerate(sections, start=1)
    ]
    return pages, len(pages)


def load_txt(buffer: bytes, file_name: str, document_id: str) -> Tuple[List[Dict], int]:
    text = buffer.decode("utf-8", errors="replace").lstrip("\ufeff")
    sections = text.split("\f")
    pages = [
        {
            "text": sec.strip(),
            "metadata": {
                "fileName": file_name,
                "fileType": "txt",
                "pageNumber": idx,
                "totalPages": len(sections),
                "documentId": document_id,
            },
        }
        for idx, sec in enumerate(sections, start=1)
    ]
    return pages, len(pages)


def load_csv(buffer: bytes, file_name: str, document_id: str) -> Tuple[List[Dict], int]:
    text = buffer.decode("utf-8", errors="replace").lstrip("\ufeff")
    reader = csv.DictReader(io.StringIO(text))
    rows = list(reader)
    if not rows:
        return [], 0
    headers = reader.fieldnames or []
    pages = []
    total_pages = (len(rows) + ROWS_PER_VIRTUAL_PAGE - 1) // ROWS_PER_VIRTUAL_PAGE
    for i in range(0, len(rows), ROWS_PER_VIRTUAL_PAGE):
        slice_rows = rows[i : i + ROWS_PER_VIRTUAL_PAGE]
        page_num = (i // ROWS_PER_VIRTUAL_PAGE) + 1
        lines = [f"CSV Columns: {' | '.join(headers)}"]
        for r_idx, row in enumerate(slice_rows, start=i + 1):
            pairs = " | ".join(f"{h}: {(row.get(h) or '').strip()}" for h in headers)
            lines.append(f"Row {r_idx}: {pairs}")
        pages.append(
            {
                "text": "\n".join(lines),
                "metadata": {
                    "fileName": file_name,
                    "fileType": "csv",
                    "pageNumber": page_num,
                    "totalPages": total_pages,
                    "documentId": document_id,
                },
            }
        )
    return pages, total_pages


def load_document(buffer: bytes, file_name: str, file_type: str, document_id: str) -> Tuple[List[Dict], int]:
    ft = file_type.lower().strip()
    if ft == "pdf":
        return load_pdf(buffer, file_name, document_id)
    if ft == "docx":
        return load_docx(buffer, file_name, document_id)
    if ft == "txt":
        return load_txt(buffer, file_name, document_id)
    if ft == "csv":
        return load_csv(buffer, file_name, document_id)
    raise ValueError(f"Unsupported file type '{file_type}'. Allowed: {', '.join(sorted(SUPPORTED_TYPES))}")
