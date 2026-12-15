import re


def normalize_text(text):
    text = text.replace("\x00", "")
    text = re.sub(r"[ \t]+", " ", text)
    text = re.sub(r" *\n *", "\n", text)
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()


def split_text(text, chunk_size=700, overlap=100):
    text = normalize_text(text)
    paragraphs = [
        paragraph.strip()
        for paragraph in re.split(r"\n\s*\n", text)
        if paragraph.strip()
    ]

    chunks = []
    current_chunk = ""

    for paragraph in paragraphs:
        if len(paragraph) > chunk_size:
            if current_chunk:
                chunks.append(current_chunk)
                current_chunk = ""

            start = 0
            while start < len(paragraph):
                chunks.append(paragraph[start:start + chunk_size])
                start += chunk_size - overlap
            continue

        if current_chunk and len(current_chunk) + len(paragraph) + 2 > chunk_size:
            chunks.append(current_chunk)
            current_chunk = paragraph
        else:
            current_chunk = (
                current_chunk + "\n\n" + paragraph
                if current_chunk else paragraph
            )

    if current_chunk:
        chunks.append(current_chunk)

    return chunks
