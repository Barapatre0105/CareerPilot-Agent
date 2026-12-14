from langchain_google_genai import ChatGoogleGenerativeAI, GoogleGenerativeAIEmbeddings

from app.core.config import settings


def get_llm() -> ChatGoogleGenerativeAI:
    """Return the configured chat LLM instance."""
    return ChatGoogleGenerativeAI(
        model=settings.GEMINI_MODEL,
        temperature=0.3,
        google_api_key=settings.GOOGLE_API_KEY,
    )


def get_embeddings() -> GoogleGenerativeAIEmbeddings:
    """Return the configured embeddings model instance."""
    return GoogleGenerativeAIEmbeddings(
        model=settings.EMBEDDING_MODEL,
        google_api_key=settings.GOOGLE_API_KEY,
    )
