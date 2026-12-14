from langchain_core.tools import BaseTool

from app.tools.calculator import calculate
from app.tools.pdf_reader import make_read_document_tool
from app.tools.rag_search import make_search_documents_tool
from app.tools.web_search import web_search


def get_tools(user_id: int) -> list[BaseTool]:
    """Return the list of tools available to the agent with user_id bound to document tools."""
    return [
        web_search,
        calculate,
        make_search_documents_tool(user_id),
        make_read_document_tool(user_id),
    ]
