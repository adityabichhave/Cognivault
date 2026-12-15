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


def extract_text_from_pdf(file_path):
    # Try extracting selectable text first
    reader = PdfReader(file_path)
    text = "\n".join(
        page.extract_text() or "" for page in reader.pages
    ).strip()

    if text:
        return clean_text(text)

    # Use OCR when the PDF contains scanned pages
    document = fitz.open(file_path)
    extracted_pages = []

    try:
        for page_number, page in enumerate(document):
            pixmap = page.get_pixmap(
                matrix=fitz.Matrix(2, 2),
                alpha=False
            )
            image_path = Path("/tmp") / (
                f"cognivault_page_{page_number}.png"
            )

            try:
                pixmap.save(str(image_path))
                extracted_pages.append(
                    extract_text_from_image(str(image_path))
                )
            finally:
                image_path.unlink(missing_ok=True)
    finally:
        document.close()

    return clean_text("\n".join(extracted_pages)).strip()
