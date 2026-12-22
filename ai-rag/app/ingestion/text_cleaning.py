import re
from typing import Dict, List


def clean_text(raw_text: str) -> str:
    """Clean extracted text while preserving headings, paragraph breaks, tables & numbers."""
    if not raw_text:
        return ""
    text = raw_text.lstrip("\ufeff")
    text = re.sub(r"[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]", "", text)
    text = text.replace("\r\n", "\n").replace("\r", "\n")
    text = text.replace("\u00a0", " ")
    text = re.sub(r"[\u200b-\u200d\ufeff]", "", text)
    # De-hyphenate words split across wrapped lines
    text = re.sub(r"([a-zA-Z])-\n([a-zA-Z])", r"\1\2", text)

    cleaned_lines = []
    for line in text.split("\n"):
        stripped = line.strip()
        if not stripped:
            cleaned_lines.append("")
        elif "|" in stripped or "\t" in stripped:
            cleaned_lines.append(re.sub(r" {2,}", " ", stripped))
        else:
            cleaned_lines.append(re.sub(r"[ \t]{2,}", " ", stripped))

    text = "\n".join(cleaned_lines)
    text = re.sub(r"\n{3,}", "\n\n", text).strip()
    return text


def detect_heading(chunk_text: str) -> str:
    first_line = (chunk_text.split("\n")[0] or "").strip()
    if 0 < len(first_line) <= 90 and re.match(r"^[A-Z0-9#][A-Za-z0-9\s\-:&/().,]+$", first_line):
        return re.sub(r"^#+\s*", "", first_line)
    return ""


def clean_document_pages(pages: List[Dict]) -> List[Dict]:
    cleaned = []
    for page in pages:
        text = clean_text(page.get("text", ""))
        if not text:
            continue
        cleaned.append({"text": text, "metadata": dict(page.get("metadata", {}))})
    return cleaned
