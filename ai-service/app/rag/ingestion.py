from pathlib import Path
import json

from app.document.pdf_processor import extract_pages_from_pdf
from app.document.docx_processor import extract_text_from_docx
from app.document.image_processor import extract_text_from_image
from app.document.audio_processor import extract_text_from_audio
from app.rag.chunker import split_text
from app.embeddings.embedder import generate_embeddings
from app.embeddings.vector_store import VectorStore


class DocumentIngestion:
    def __init__(self):
        self.vector_store = VectorStore()
        self.chunks = {}
        self.metadata_path = Path("data/vector_store/chunks.json")
        self.metadata_path.parent.mkdir(parents=True, exist_ok=True)

        if self.metadata_path.exists():
            self.chunks = json.loads(
                self.metadata_path.read_text(encoding="utf-8")
            )

        self.next_chunk_id = max(
            (
                int(chunk_id.split("_")[1])
                for chunk_id in self.chunks
                if chunk_id.startswith("chunk_")
                and chunk_id.split("_")[1].isdigit()
            ),
            default=-1
        ) + 1

    def process_file(self, file_path):
        path = Path(file_path)

        if any(
            chunk.get("source") == path.name
            for chunk in self.chunks.values()
        ):
            raise ValueError(
                f"Document '{path.name}' is already indexed."
            )

        extension = path.suffix.lower()

        if extension == ".pdf":
            pages = extract_pages_from_pdf(str(path))
            page_chunks = [
                (chunk, page["page"])
                for page in pages
                for chunk in split_text(page["text"])
                if chunk.strip()
            ]
        else:
            if extension == ".docx":
                text = extract_text_from_docx(str(path))
            elif extension in [".png", ".jpg", ".jpeg", ".bmp", ".tiff"]:
                text = extract_text_from_image(str(path))
            elif extension in [".mp3", ".wav", ".m4a", ".flac"]:
                text = extract_text_from_audio(str(path))
            else:
                raise ValueError(f"Unsupported file type: {extension}")

            if not text.strip():
                raise ValueError("No text could be extracted from this file.")

            page_chunks = [
                (chunk, None)
                for chunk in split_text(text)
                if chunk.strip()
            ]

        if not page_chunks:
            raise ValueError("No usable text chunks were created.")

        text_chunks = [chunk for chunk, _ in page_chunks]
        embeddings = generate_embeddings(text_chunks)
        chunk_ids = []

        for chunk, page_number in page_chunks:
            chunk_id = f"chunk_{self.next_chunk_id}"
            self.chunks[chunk_id] = {
                "text": chunk,
                "source": path.name,
                **({"page": page_number} if page_number is not None else {})
            }
            chunk_ids.append(chunk_id)
            self.next_chunk_id += 1

        self.vector_store.add_vectors(embeddings, chunk_ids)

        self.metadata_path.write_text(
            json.dumps(self.chunks, ensure_ascii=False, indent=2),
            encoding="utf-8"
        )

        return {
            "filename": path.name,
            "chunks_created": len(text_chunks),
            "message": "Document processed and saved successfully"
        }

    def delete_document(self, filename):
        chunk_ids = [
            chunk_id
            for chunk_id, chunk in self.chunks.items()
            if chunk.get("source") == filename
        ]

        if not chunk_ids:
            return False

        deleted_count = self.vector_store.delete_vectors(chunk_ids)

        if deleted_count != len(chunk_ids):
            raise RuntimeError(
                "Vector index and document metadata are inconsistent."
            )

        for chunk_id in chunk_ids:
            del self.chunks[chunk_id]

        self.metadata_path.write_text(
            json.dumps(self.chunks, ensure_ascii=False, indent=2),
            encoding="utf-8"
        )

        upload_path = Path("documents/uploads") / filename
        upload_path.unlink(missing_ok=True)

        return True