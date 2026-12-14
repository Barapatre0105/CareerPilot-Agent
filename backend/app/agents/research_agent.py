import logging
import time
from typing import Any

from langchain_core.messages import AIMessage, AnyMessage, HumanMessage, SystemMessage
from langgraph.graph import END, START, StateGraph
from langgraph.prebuilt import ToolNode

from app.agents.llm_factory import get_llm
from app.agents.prompts import SYSTEM_PROMPT
from app.agents.state import AgentState
from app.core.config import settings
from app.tools.registry import get_tools

logger = logging.getLogger(__name__)

_STEP_LIMIT_PROMPT = (
    "You have reached the maximum number of research steps. "
    "Provide the best, concise, well-cited final answer possible using only the information gathered so far."
)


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


def build_graph(user_id: int):
    """Build and compile the LangGraph research agent workflow for a user."""
    tools = get_tools(user_id)
    llm = get_llm().bind_tools(tools)
    base_tool_node = ToolNode(tools)

    def agent_node(state: AgentState) -> dict[str, Any]:
        messages = [SystemMessage(content=SYSTEM_PROMPT), *state["messages"]]
        response = llm.invoke(messages)
        steps = state.get("steps", 0) + 1
        logger.info("Agent step %s completed for user_id=%s", steps, user_id)
        return {"messages": [response], "steps": steps}

    def tool_node(state: AgentState) -> dict[str, Any]:
        start = time.perf_counter()
        last_message = state["messages"][-1]
        tool_calls = getattr(last_message, "tool_calls", None) or []

        result = base_tool_node.invoke(state)
        total_ms = int((time.perf_counter() - start) * 1000)
        returned_messages = result.get("messages") or []

        per_call_ms = max(1, total_ms // len(tool_calls)) if tool_calls else total_ms
        outputs_by_id = {
            getattr(msg, "tool_call_id", None): _content_to_str(getattr(msg, "content", ""))
            for msg in returned_messages
        }

        new_logs: list[dict[str, Any]] = []
        for call in tool_calls:
            call_id = call.get("id")
            new_logs.append(
                {
                    "tool_name": call.get("name", "unknown"),
                    "input": call.get("args"),
                    "output": outputs_by_id.get(call_id),
                    "duration_ms": per_call_ms,
                }
            )

        existing_logs = list(state.get("tools_used") or [])
        return {
            "messages": returned_messages,
            "tools_used": existing_logs + new_logs,
        }

    def should_continue(state: AgentState) -> str:
        if state.get("steps", 0) >= settings.MAX_AGENT_STEPS:
            return END
        last_message = state["messages"][-1]
        if getattr(last_message, "tool_calls", None):
            return "tools"
        return END

    workflow = StateGraph(AgentState)
    workflow.add_node("agent", agent_node)
    workflow.add_node("tools", tool_node)
    workflow.add_edge(START, "agent")
    workflow.add_conditional_edges("agent", should_continue, {"tools": "tools", END: END})
    workflow.add_edge("tools", "agent")

    return workflow.compile()


def _history_to_messages(history: list[dict[str, str]]) -> list[AnyMessage]:
    messages: list[AnyMessage] = []
    for row in history:
        role = row.get("role")
        content = row.get("content", "")
        if role == "user":
            messages.append(HumanMessage(content=content))
        elif role == "assistant":
            messages.append(AIMessage(content=content))
    return messages


def _finalize_after_step_limit(messages: list[AnyMessage]) -> str:
    """Make one final tool-free LLM call when the agent hits MAX_AGENT_STEPS."""
    # Drop trailing unexecuted tool-call AIMessage so Gemini receives a valid turn sequence.
    trimmed = list(messages)
    while trimmed and isinstance(trimmed[-1], AIMessage) and getattr(trimmed[-1], "tool_calls", None):
        trimmed.pop()

    final_messages: list[AnyMessage] = [
        SystemMessage(content=SYSTEM_PROMPT),
        *trimmed,
        HumanMessage(content=_STEP_LIMIT_PROMPT),
    ]
    response = get_llm().invoke(final_messages)
    return _content_to_str(response.content)


def run_agent(
    user_id: int,
    message: str,
    history: list[dict[str, str]] | None = None,
) -> dict[str, Any]:
    """Run the CareerPilot agent for a user query and return answer, tools_used, and steps_used."""
    from app.agents import graph as career_graph

    return career_graph.run(user_id, message, history)
