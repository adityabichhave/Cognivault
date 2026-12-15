from sentence_transformers import SentenceTransformer

# Load a lightweight local embedding model
model = SentenceTransformer("all-MiniLM-L6-v2")


def generate_embeddings(texts):
    # Convert text chunks into numerical vectors
    return model.encode(texts)
