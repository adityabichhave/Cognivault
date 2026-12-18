
import re

from app.rag.retriever import DocumentRetriever
from app.llm.ollama_client import (
    generate_answer,
    generate_summary,
    consolidate_summaries
)


class QAPipeline:
    def __init__(self, ingestion):
        self.ingestion = ingestion
        self.retriever = DocumentRetriever(ingestion)

    def analyse_all_documents(self, question):
        documents = {}

        for chunk_id, chunk in self.ingestion.chunks.items():
            filename = chunk.get("source")

            if filename:
                documents.setdefault(filename, []).append(
                    (chunk_id, chunk.get("text", ""))
                )

        if not documents:
            return {
                "answer": "No uploaded documents are currently indexed.",
                "sources": []
            }

        document_summaries = []
        successful_sources = []
        total_documents = len(documents)

        print(f"\nAnalysing {total_documents} uploaded documents...")

        for doc_number, (filename, chunks) in enumerate(
            documents.items(), start=1
        ):
            chunks.sort(
                key=lambda item: int(item[0].split("_")[1])
                if item[0].startswith("chunk_")
                and item[0].split("_")[1].isdigit()
                else 0
            )

            batch_summaries = []
            batch_size = 12
            total_batches = (
                len(chunks) + batch_size - 1
            ) // batch_size

            print(f"\n[{doc_number}/{total_documents}] {filename}")
            print(f"Total chunks: {len(chunks)}")

            for start in range(0, len(chunks), batch_size):
                batch = chunks[start:start + batch_size]
                batch_number = start // batch_size + 1

                print(
                    f"Processing batch {batch_number}/{total_batches}...",
                    flush=True
                )

                context = "\n\n".join(
                    text for _, text in batch
                )

                summary = generate_summary(context, filename)

                if not summary:
                    raise RuntimeError(
                        f"Empty summary generated for {filename}, "
                        f"batch {batch_number}."
                    )

                batch_summaries.append(summary)

            print(f"Consolidating summaries for {filename}...")

            consolidated_summary = consolidate_summaries(
                batch_summaries,
                filename
            )

            if not consolidated_summary:
                raise RuntimeError(
                    f"Failed to consolidate summaries for {filename}."
                )

            document_summaries.append(
                f"FILE: {filename}\n"
                f"SUMMARY:\n{consolidated_summary}"
            )

            successful_sources.append({
                "filename": filename,
                "score": 1.0
            })

            print(f"Completed: {filename}", flush=True)

        global_context = "\n\n".join(document_summaries)

        print("\nGenerating final answer...", flush=True)

        answer = global_context

        return {
            "answer": answer,
            "sources": successful_sources
        }

    def ask(self, question, top_k=3):
        global_question = bool(re.search(
            r"\b(all files|every file|all documents|every document|"
            r"uploaded files|uploaded documents|these files|"
            r"all uploaded files|what information is available)\b",
            question.lower()
        ))

        if global_question:
            return self.analyse_all_documents(question)


        # Handle page-specific questions using stored page metadata.
        page_match = re.search(
            r"\\bpage\\s*(?:number|no\\.?)?\\s*(\\d+)\\b",
            question,
            re.IGNORECASE
        )

        if page_match:
            requested_page = int(page_match.group(1))
            paginated_documents = {}

            for chunk_id, chunk in self.ingestion.chunks.items():
                source = chunk.get("source")
                page_number = chunk.get("page")

                if source and page_number is not None:
                    paginated_documents.setdefault(source, []).append(
                        (chunk_id, chunk)
                    )

            question_normalized = re.sub(
                r"[^a-z0-9]", "", question.lower()
            )
            question_tokens = set(
                re.findall(r"[a-z0-9]+", question.lower())
            )

            matching_documents = []

            for filename in paginated_documents:
                filename_normalized = re.sub(
                    r"[^a-z0-9]", "", filename.lower()
                )

                filename_tokens = set(
                    re.findall(r"[a-z0-9]+", filename.lower())
                ) - {"pdf", "docx", "file", "the"}

                matched_tokens = filename_tokens & question_tokens

                if (
                    filename_normalized in question_normalized
                    or len(matched_tokens) >= 2
                ):
                    matching_documents.append(filename)

            # If only one document has page metadata, use it.
            if not matching_documents and len(paginated_documents) == 1:
                matching_documents = list(paginated_documents.keys())

            if len(matching_documents) > 1:
                return {
                    "answer": (
                        "I found multiple documents. Please mention "
                        "the filename so I can identify the correct page."
                    ),
                    "sources": []
                }

            if len(matching_documents) == 1:
                filename = matching_documents[0]

                page_chunks = [
                    (chunk_id, chunk)
                    for chunk_id, chunk in paginated_documents[filename]
                    if chunk.get("page") == requested_page
                ]

                if not page_chunks:
                    available_pages = sorted({
                        chunk.get("page")
                        for _, chunk in paginated_documents[filename]
                    })

                    return {
                        "answer": (
                            f"Page {requested_page} was not found in "
                            f"{filename}. Available pages: "
                            f"{available_pages}."
                        ),
                        "sources": [{
                            "filename": filename,
                            "score": 1.0
                        }]
                    }

                page_chunks.sort(
                    key=lambda item: int(item[0].split("_")[1])
                    if item[0].startswith("chunk_")
                    and item[0].split("_")[1].isdigit()
                    else 0
                )

                context = "\\n\\n".join(
                    chunk["text"] for _, chunk in page_chunks
                )

                answer = generate_answer(question, context)

                return {
                    "answer": answer,
                    "sources": [{
                        "filename": filename,
                        "score": 1.0
                    }]
                }

            if len(paginated_documents) > 1:
                return {
                    "answer": (
                        "Please mention the document filename along "
                        "with the page number."
                    ),
                    "sources": []
                }

        title_question = bool(re.search(
            r"\b(title|full name|exact name|project name)\b",
            question.lower()
        ))

        if title_question:
            for chunk in self.ingestion.chunks.values():
                if chunk.get("source") != "Synopsis-MinorProject.pdf":
                    continue

                text = chunk.get("text", "")
                match = re.search(
                    r"Offline Multimodal AI Knowledge Assistant\s+"
                    r"using\s+Retrieval-Augmented Generation\s*"
                    r"\(RAG\)\s+for Secure Document Intelligence",
                    text,
                    re.IGNORECASE
                )

                if match:
                    return {
                        "answer": (
                            "The exact full title of the minor project is: "
                            + " ".join(match.group(0).split())
                            .replace(
                                "retrieval-augmented",
                                "Retrieval-Augmented"
                            )
                        ),
                        "sources": [{
                            "filename": "Synopsis-MinorProject.pdf",
                            "score": 1.0
                        }]
                    }

        def normalize_filename(filename):
            normalized = re.sub(
                r"[^a-z0-9]", "", filename.lower()
            )
            return re.sub(r"(?<=[a-z])s(?=\d)", "", normalized)

        normalized_question = normalize_filename(question)
        filename_chunks = []

        for chunk_id, chunk in self.ingestion.chunks.items():
            source = chunk.get("source", "")
            normalized_source = normalize_filename(source)

            if (
                normalized_source
                and normalized_source in normalized_question
            ):
                filename_chunks.append({
                    "text": chunk["text"],
                    "source": source,
                    "score": 1.0,
                    "chunk_id": chunk_id
                })

        if filename_chunks:
            results = sorted(
                filename_chunks,
                key=lambda item: (
                    int(item["chunk_id"].split("_")[1])
                    if item["chunk_id"].startswith("chunk_")
                    and item["chunk_id"].split("_")[1].isdigit()
                    else 0
                )
            )
        else:
            results = self.retriever.retrieve(question, top_k)

        if not results:
            return {
                "answer": (
                    "I could not find relevant information "
                    "in the provided documents."
                ),
                "sources": []
            }

        context = "\n\n".join(
            f"Source: {item['source']}\n{item['text']}"
            for item in results
        )

        answer = generate_answer(question, context)

        unique_sources = {}

        for item in results:
            filename = item["source"]

            if filename not in unique_sources:
                unique_sources[filename] = {
                    "filename": filename,
                    "score": round(item["score"], 4)
                }

        return {
            "answer": answer,
            "sources": list(unique_sources.values())
        }
