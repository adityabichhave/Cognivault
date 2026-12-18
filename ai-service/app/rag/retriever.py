
import re
from app.embeddings.embedder import generate_embeddings


class DocumentRetriever:
    def __init__(self, ingestion):
        self.ingestion = ingestion

    def retrieve(self, question, top_k=3):
        question_lower = question.lower()
        total = self.ingestion.vector_store.index.ntotal

        if total == 0:
            return []

        query_embedding = generate_embeddings([question])[0]
        results = self.ingestion.vector_store.search(
            query_embedding, top_k=total
        )

        title_question = bool(re.search(
            r"\b(title|full name|exact name|project name)\b",
            question_lower
        ))

        resume_question = any(term in question_lower for term in (
            "my resume", "my skills", "my experience", "resume",
            "education", "internship", "work experience"
        ))

        systems_question = any(term in question_lower for term in (
            "existing system", "existing software", "limitations",
            "literature review", "copilot", "chatgpt", "compared",
            "comparison"
        ))

        ranked = []
        seen = set()

        for result in results:
            chunk = self.ingestion.chunks.get(result["chunk_id"])
            if not chunk:
                continue

            text = chunk["text"]
            source = chunk["source"]
            normalized = " ".join(text.split()).lower()

            if normalized in seen:
                continue
            seen.add(normalized)

            score = result["score"]

            query_terms = set(re.findall(
                r"\b[a-z]{3,}\b", question_lower
            ))

            text_terms = set(re.findall(
                r"\b[a-z]{3,}\b", normalized
            ))

            keyword_matches = query_terms & text_terms

            if keyword_matches:
                score += len(keyword_matches) * 0.08

            bug_report_question = any(term in question_lower for term in (
                "bug", "bugs", "report", "reporting"
            )) and any(term in question_lower for term in (
                "contact", "support", "who should"
            ))

            if bug_report_question:
                if re.search(r"\bbugs?\b", normalized) and re.search(
                    r"\breport\b", normalized
                ):
                    score += 0.50

                if re.search(
                    r"\bgeneral support\b", normalized
                ):
                    score += 0.20

            if title_question:
                if source == "Synopsis-MinorProject.pdf":
                    score += 3.0
                if re.search(
                    r"(?i)offline multimodal ai knowledge assistant"
                    r".{0,100}retrieval-augmented generation",
                    text
                ):
                    score += 3.0
                if source == "AdityaResume.pdf":
                    score -= 2.0

            if resume_question and source == "AdityaResume.pdf":
                score += 2.0

            if systems_question:
                if re.search(
                    r"(?i)study of existing system|existing system", text
                ):
                    score += 2.0
                if re.search(
                    r"(?i)\b(chatgpt|copilot|anythingllm|privategpt"
                    r"|notebooklm)\b", text
                ):
                    score += 1.0

            ranked.append({
                "text": text,
                "source": source,
                "chunk_id": result["chunk_id"],
                "score": result["score"],
                "rank_score": score
            })

        ranked.sort(
            key=lambda item: item["rank_score"],
            reverse=True
        )

        if systems_question:
            anchor = next(
                (item for item in ranked if re.search(
                    r"(?i)study of existing system", item["text"]
                )),
                None
            )

            if anchor:
                match = re.fullmatch(r"chunk_(\d+)", anchor["chunk_id"])
                if match:
                    start = int(match.group(1))
                    source = anchor["source"]
                    ordered = []

                    for number in range(start, start + 5):
                        chunk = self.ingestion.chunks.get(
                            f"chunk_{number}"
                        )
                        if chunk and chunk["source"] == source:
                            ordered.append({
                                "text": chunk["text"],
                                "source": chunk["source"],
                                "score": 0.0
                            })

                    if ordered:
                        return ordered

        return [
            {
                "text": item["text"],
                "source": item["source"],
                "score": item["score"]
            }
            for item in ranked[:top_k]
        ]
