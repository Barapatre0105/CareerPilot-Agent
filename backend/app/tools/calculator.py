import ast
import operator

from langchain_core.tools import tool

_BINARY_OPS = {
    ast.Add: operator.add,
    ast.Sub: operator.sub,
    ast.Mult: operator.mul,
    ast.Div: operator.truediv,
    ast.Pow: operator.pow,
}

_UNARY_OPS = {
    ast.UAdd: operator.pos,
    ast.USub: operator.neg,
}

_MAX_EXPONENT = 1000


def _eval_node(node: ast.AST) -> int | float:
    if isinstance(node, ast.Expression):
        return _eval_node(node.body)

    if isinstance(node, ast.Constant):
        # Reject booleans even though bool subclasses int in Python.
        if isinstance(node.value, bool) or not isinstance(node.value, (int, float)):
            raise ValueError("Only numeric constants are allowed.")
        return node.value

    if isinstance(node, ast.UnaryOp) and type(node.op) in _UNARY_OPS:
        return _UNARY_OPS[type(node.op)](_eval_node(node.operand))

    if isinstance(node, ast.BinOp) and type(node.op) in _BINARY_OPS:
        left = _eval_node(node.left)
        right = _eval_node(node.right)
        if isinstance(node.op, ast.Pow) and abs(right) > _MAX_EXPONENT:
            raise ValueError("Exponent is too large.")
        return _BINARY_OPS[type(node.op)](left, right)

    raise ValueError("Unsupported expression syntax.")


@tool
def calculate(expression: str) -> str:
    """Safely evaluate a basic arithmetic expression using numbers and +, -, *, /, ** operators."""
    try:
        tree = ast.parse(expression.strip(), mode="eval")
        result = _eval_node(tree)
    except ZeroDivisionError:
        return "Calculation error: division by zero."
    except (SyntaxError, ValueError, OverflowError) as exc:
        return f"Calculation error: {exc}"

    if isinstance(result, float) and result.is_integer():
        return str(int(result))
    return str(result)
