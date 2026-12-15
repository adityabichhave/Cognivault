from docx import Document


def extract_text_from_docx(file_path):
    # Open the DOCX document
    document = Document(file_path)
    text = []

    # Extract text from paragraphs
    for paragraph in document.paragraphs:
        if paragraph.text.strip():
            text.append(paragraph.text)

    return "\n".join(text)
