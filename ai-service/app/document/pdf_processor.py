from pathlib import Path
import fitz
from pypdf import PdfReader
from app.document.image_processor import extract_text_from_image


def clean_text(text):
    text = text.replace('Of$line', 'Offline')
    text = text.replace('of5line', 'offline')
    text = text.replace('5iles', 'files')
    text = text.replace('5ile', 'file')
    text = text.replace('Ful$illment', 'Fulfillment')
    return text


def extract_pages_from_pdf(file_path):
    reader = PdfReader(file_path)
    extracted_pages = []

    for page_number, page in enumerate(reader.pages, start=1):
        text = clean_text(page.extract_text() or "").strip()

        if text:
            extracted_pages.append({
                "page": page_number,
                "text": text
            })

    if extracted_pages:
        return extracted_pages

    document = fitz.open(file_path)

    try:
        for page_number, page in enumerate(document, start=1):
            pixmap = page.get_pixmap(
                matrix=fitz.Matrix(2, 2),
                alpha=False
            )
            image_path = Path("/tmp") / f"cognivault_page_{page_number}.png"

            try:
                pixmap.save(str(image_path))
                text = extract_text_from_image(str(image_path))

                extracted_pages.append({
                    "page": page_number,
                    "text": clean_text(text).strip()
                })
            finally:
                image_path.unlink(missing_ok=True)
    finally:
        document.close()

    return extracted_pages


def extract_text_from_pdf(file_path):
    pages = extract_pages_from_pdf(file_path)

    return "\n\n".join(
        f"[Page {page['page']}]\n{page['text']}"
        for page in pages if page["text"]
    )
