
from pathlib import Path
import shutil

from fastapi import FastAPI, UploadFile, File, HTTPException
from pydantic import BaseModel
from fastapi.middleware.cors import CORSMiddleware

from app.rag.ingestion import DocumentIngestion
from app.rag.qa_pipeline import QAPipeline


app = FastAPI(
    title="Cognivault AI Service",
    description="Offline multimodal document intelligence using RAG",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://127.0.0.1:3000"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

UPLOAD_DIR = Path("documents/uploads")
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

ingestion = DocumentIngestion()
qa_pipeline = QAPipeline(ingestion)


class QuestionRequest(BaseModel):
    question: str
    top_k: int = 3


@app.get("/")
def home():
    return {"message": "Cognivault AI Service is running"}


@app.get("/documents")
def list_documents():
    documents = {}

    for chunk in ingestion.chunks.values():
        filename = chunk["source"]

        if filename not in documents:
            documents[filename] = {
                "filename": filename,
                "status": "Indexed"
            }

    return {
        "total": len(documents),
        "documents": list(documents.values())
    }


@app.delete("/documents/{filename}")
def delete_document(filename: str):
    try:
        deleted = ingestion.delete_document(filename)

        if not deleted:
            raise HTTPException(
                status_code=404,
                detail="Document not found in the index."
            )

        return {
            "message": "Document deleted successfully",
            "filename": filename
        }

    except HTTPException:
        raise
    except Exception as error:
        raise HTTPException(status_code=500, detail=str(error))


@app.post("/documents/upload")
def upload_document(file: UploadFile = File(...)):
    allowed_extensions = {
        ".pdf", ".docx", ".png", ".jpg", ".jpeg",
        ".bmp", ".tiff", ".mp3", ".wav", ".m4a", ".flac"
    }

    if not file.filename:
        raise HTTPException(
            status_code=400,
            detail="Filename is required."
        )

    filename = Path(file.filename).name
    extension = Path(filename).suffix.lower()

    if extension not in allowed_extensions:
        raise HTTPException(
            status_code=400,
            detail="Unsupported file type."
        )

    destination = UPLOAD_DIR / filename

    try:
        with destination.open("wb") as buffer:
            shutil.copyfileobj(file.file, buffer)

        result = ingestion.process_file(destination)
        return result

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=str(error)
        )

    finally:
        file.file.close()


@app.post("/ask")
def ask_question(request: QuestionRequest):
    if not request.question.strip():
        raise HTTPException(
            status_code=400,
            detail="Question cannot be empty."
        )

    if not 1 <= request.top_k <= 10:
        raise HTTPException(
            status_code=400,
            detail="top_k must be between 1 and 10."
        )

    try:
        return qa_pipeline.ask(
            request.question,
            request.top_k
        )
    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=str(error)
        )

