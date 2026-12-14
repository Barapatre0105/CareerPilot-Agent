from typing import Any

from langchain_core.messages import AIMessage, AnyMessage, HumanMessage, SystemMessage, ToolMessage
from langgraph.errors import GraphRecursionError
from langgraph.graph import END, START, MessagesState, StateGraph
from langgraph.prebuilt import ToolNode

from app.agents.llm_factory import get_llm
from app.agents.prompts import SYSTEM_PROMPT
from app.agents.tools import ALL_TOOLS
from app.models.user import User
from app.tools.rag_search import make_search_documents_tool

RECURSION_LIMIT = 6
RECURSION_LIMIT_MESSAGE = "I needed too many steps. Please narrow your request."


def _content_to_str(content: Any) -> str:
    """Normalize string or structured-block message content into plain text."""
    if content is None:
        return ""
    if isinstance(content, str):
        return content
    if isinstance(content, list):
        parts: list[str] = []
        for item in content:
            if isinstance(item, str):
                parts.append(item)
            elif isinstance(item, dict) and item.get("type") == "text":
                parts.append(str(item.get("text", "")))
        return "\n".join(part for part in parts if part)
    return str(content)


def _history_to_messages(history: list[dict[str, str]]) -> list[AnyMessage]:
    """Convert stored conversation history rows into LangChain messages."""
    messages: list[AnyMessage] = []
    for row in history:
        role = row.get("role")
        content = row.get("content", "")
        if role == "user":
            messages.append(HumanMessage(content=content))
        elif role == "assistant":
            messages.append(AIMessage(content=content))
    return messages


def build_graph(user_id: int | None = None):
    """Build and compile the CareerPilot LangGraph workflow bound to CareerPilot tools."""
    bound_tools = (
        [*ALL_TOOLS, make_search_documents_tool(user_id)]
        if user_id is not None
        else ALL_TOOLS
    )
    llm_with_tools = get_llm().bind_tools(bound_tools)
    tool_node = ToolNode(bound_tools)

    def agent_node(state: MessagesState) -> dict[str, Any]:
        messages = [SystemMessage(content=SYSTEM_PROMPT), *state["messages"]]
        response = llm_with_tools.invoke(messages)
        return {"messages": [response]}

    def should_continue(state: MessagesState) -> str:
        last_message = state["messages"][-1]
        if getattr(last_message, "tool_calls", None):
            return "tools"
        return END

    workflow = StateGraph(MessagesState)
    workflow.add_node("agent", agent_node)
    workflow.add_node("tools", tool_node)
    workflow.add_edge(START, "agent")
    workflow.add_conditional_edges("agent", should_continue, {"tools": "tools", END: END})
    workflow.add_edge("tools", "agent")

    return workflow.compile().with_config({"recursion_limit": RECURSION_LIMIT})


def _collect_tools_used(new_messages: list[AnyMessage]) -> tuple[list[dict[str, Any]], int]:
    """Extract tool call metadata and agent step count from newly generated messages."""
    outputs_by_id: dict[str, str] = {}
    for msg in new_messages:
        if isinstance(msg, ToolMessage) and msg.tool_call_id:
            outputs_by_id[msg.tool_call_id] = _content_to_str(msg.content)

    tools_used: list[dict[str, Any]] = []
    steps_used = 0
    for msg in new_messages:
        if isinstance(msg, AIMessage):
            steps_used += 1
            for call in getattr(msg, "tool_calls", None) or []:
                call_id = call.get("id")
                tools_used.append(
                    {
                        "tool_name": call.get("name", "unknown"),
                        "input": call.get("args"),
                        "output": outputs_by_id.get(call_id) if call_id else None,
                    }
                )
    return tools_used, steps_used


def run(
    user: User | int,
    message: str,
    history: list[dict[str, str]] | None = None,
) -> dict[str, Any]:
    """Execute the CareerPilot agent for a user request and return reply and tools_used."""
    user_id = user.id if isinstance(user, User) else int(user)
    graph = build_graph(user_id)

    initial_messages = _history_to_messages(history or [])
    initial_messages.append(HumanMessage(content=message))

    try:
        final_state = graph.invoke(
            {"messages": initial_messages},
            config={
                "configurable": {"user_id": user_id},
                "user_id": user_id,
                "recursion_limit": RECURSION_LIMIT,
            },
        )
    except GraphRecursionError:
        return {
            "reply": RECURSION_LIMIT_MESSAGE,
            "answer": RECURSION_LIMIT_MESSAGE,
            "tools_used": [],
            "steps_used": RECURSION_LIMIT,
        }

    all_messages = final_state.get("messages") or []
    new_messages = all_messages[len(initial_messages) :]
    tools_used, steps_used = _collect_tools_used(new_messages)

    last_ai = next(
        (msg for msg in reversed(new_messages) if isinstance(msg, AIMessage)),
        None,
    )
    reply = _content_to_str(last_ai.content) if last_ai is not None else ""
    if not reply.strip():
        reply = "not found"

    return {
        "reply": reply,
        "answer": reply,
        "tools_used": tools_used,
        "steps_used": steps_used,
    }
