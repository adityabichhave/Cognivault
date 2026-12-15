from pathlib import Path
import json
import faiss
import numpy as np


class VectorStore:
    def __init__(self, dimension=384, storage_dir="data/vector_store"):
        self.dimension = dimension
        self.storage_dir = Path(storage_dir)
        self.storage_dir.mkdir(parents=True, exist_ok=True)

        self.index_path = self.storage_dir / "index.faiss"
        self.ids_path = self.storage_dir / "chunk_ids.json"

        self.index = faiss.IndexFlatIP(dimension)
        self.chunk_ids = []
        self.vectors = []

        if self.index_path.exists() and self.ids_path.exists():
            self.index = faiss.read_index(str(self.index_path))
            self.chunk_ids = json.loads(
                self.ids_path.read_text(encoding="utf-8")
            )

            if self.index.ntotal != len(self.chunk_ids):
                raise ValueError(
                    "FAISS index and chunk ID metadata are inconsistent."
                )

            self.vectors = [
                self.index.reconstruct(i)
                for i in range(self.index.ntotal)
            ]

    def add_vectors(self, vectors, chunk_ids):
        vectors = np.asarray(vectors, dtype=np.float32)

        if vectors.ndim != 2 or vectors.shape[1] != self.dimension:
            raise ValueError("Embedding dimension does not match index.")

        if len(vectors) != len(chunk_ids):
            raise ValueError("Each vector must have a matching chunk ID.")

        if set(chunk_ids) & set(self.chunk_ids):
            raise ValueError("Duplicate chunk IDs are not allowed.")

        faiss.normalize_L2(vectors)
        self.index.add(vectors)
        self.chunk_ids.extend(chunk_ids)
        self.vectors.extend(vectors.copy())
        self.save()

    def search(self, query_vector, top_k=3):
        if self.index.ntotal == 0:
            return []

        query_vector = np.asarray(
            query_vector, dtype=np.float32
        ).reshape(1, -1)

        if query_vector.shape[1] != self.dimension:
            raise ValueError("Query embedding dimension does not match index.")

        faiss.normalize_L2(query_vector)
        k = min(top_k, self.index.ntotal)
        scores, indices = self.index.search(query_vector, k)

        return [
            {"chunk_id": self.chunk_ids[i], "score": float(score)}
            for score, i in zip(scores[0], indices[0])
            if 0 <= i < len(self.chunk_ids)
        ]

    def delete_vectors(self, chunk_ids_to_delete):
        ids_to_delete = set(chunk_ids_to_delete)

        if not ids_to_delete:
            return 0

        keep = [
            i for i, chunk_id in enumerate(self.chunk_ids)
            if chunk_id not in ids_to_delete
        ]

        deleted_count = len(self.chunk_ids) - len(keep)

        if deleted_count == 0:
            return 0

        remaining_ids = [self.chunk_ids[i] for i in keep]
        remaining_vectors = [
            self.vectors[i] for i in keep
        ]

        self.index = faiss.IndexFlatIP(self.dimension)
        self.chunk_ids = remaining_ids
        self.vectors = remaining_vectors

        if remaining_vectors:
            self.index.add(
                np.asarray(remaining_vectors, dtype=np.float32)
            )

        self.save()
        return deleted_count

    def save(self):
        faiss.write_index(self.index, str(self.index_path))
        self.ids_path.write_text(
            json.dumps(self.chunk_ids, indent=2),
            encoding="utf-8"
        )
        