from typing import Annotated, Any, TypedDict

from langchain_core.messages import AnyMessage
from langgraph.graph.message import add_messages


class AgentState(TypedDict):
    """Shared state passed between nodes in the LangGraph research workflow."""

    messages: Annotated[list[AnyMessage], add_messages]
    user_id: int
    steps: int
    tools_used: list[dict[str, Any]]
