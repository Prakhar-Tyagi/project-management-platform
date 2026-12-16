from enum import Enum
from functools import lru_cache
import json
from pathlib import Path
from typing import Any, Callable, Dict, Iterable, Optional

from fastapi import HTTPException, status

POLICIES_PATH = Path(__file__).resolve().parent / "policies.json"
_ENV_ROOTS = ("user", "resource", "context")


def _format_action_label(action: str) -> str:
    """Convert an internal action like 'task:update' into a readable verb."""
    return action.split(":", 1)[-1].replace("_", " ")


class AuthorizationError(HTTPException):
    """Raised when a user is not authorized to perform an action."""

    def __init__(self, action: str, detail: Optional[str] = None) -> None:
        action_label = _format_action_label(action)
        message = detail or f"Not authorized to perform '{action_label}'."
        super().__init__(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=message,
        )
        self.action = action


@lru_cache
def load_policies(path: Path = POLICIES_PATH) -> Dict[str, Any]:
    """Load PBAC policy definitions from JSON."""
    with path.open("r", encoding="utf-8") as f:
        return json.load(f)


def _get_attr_or_key(obj: Any, key: str) -> Any:
    """Safely read a key from a mapping or an attribute from an object."""
    if obj is None:
        return None
    if isinstance(obj, dict):
        return obj.get(key)
    return getattr(obj, key, None)


def _resolve_path(env: Dict[str, Any], path: str) -> Any:
    """Resolve a dotted path such as 'resource.owner_id' against env."""
    parts = path.split(".")
    current: Any = env
    for part in parts:
        current = _get_attr_or_key(current, part)
        if current is None:
            return None
    if isinstance(current, Enum):
        return current.value
    return current


def _resolve_operand(operand: Any, env: Dict[str, Any]) -> Any:
    """Resolve an operand as an env path if prefixed by a root, else literal."""
    if isinstance(operand, str) and operand.split(".", 1)[0] in _ENV_ROOTS:
        return _resolve_path(env, operand)
    return operand


def _op_eq(left: Any, right: Any) -> bool:
    return left is not None and right is not None and left == right


def _op_eq_ci(left: Any, right: Any) -> bool:
    if left is None or right is None:
        return False
    return str(left).strip().lower() == str(right).strip().lower()


def _op_ne(left: Any, right: Any) -> bool:
    return left != right


def _op_in(left: Any, right: Any) -> bool:
    if left is None or right is None or not isinstance(right, Iterable):
        return False
    if isinstance(right, (str, bytes)):
        return False
    return left in right


def _op_not_none(left: Any, _right: Any) -> bool:
    return left is not None


def _op_is_true(left: Any, _right: Any) -> bool:
    return bool(left) is True


def _op_all_filled(left: Any, right: Any) -> bool:
    if left is None or not isinstance(right, list):
        return False
    for field_name in right:
        val = _get_attr_or_key(left, field_name)
        if val is None:
            return False
        if isinstance(val, str) and not val.strip():
            return False
    return True


_OPERATORS: Dict[str, Callable[[Any, Any], bool]] = {
    "eq": _op_eq,
    "eq_ci": _op_eq_ci,
    "ne": _op_ne,
    "in": _op_in,
    "not_none": _op_not_none,
    "is_true": _op_is_true,
    "all_filled": _op_all_filled,
}


def _evaluate_condition(condition: Dict[str, Any], env: Dict[str, Any]) -> bool:
    """Evaluate a single policy condition without eval()."""
    op_name = condition.get("op")
    op_fn = _OPERATORS.get(op_name)
    if op_fn is None:
        raise ValueError(f"Unsupported policy operator: {op_name!r}")

    left_val = _resolve_operand(condition.get("left"), env)
    right_val = _resolve_operand(condition.get("right"), env)
    return op_fn(left_val, right_val)


def evaluate_policy(
    user: Any,
    action: str,
    resource: Any,
    context: Optional[Dict[str, Any]] = None,
    policies: Optional[Dict[str, Any]] = None,
) -> bool:
    """Evaluate whether user is allowed to perform action on resource."""
    policy_map = policies if policies is not None else load_policies()
    policy = policy_map.get(action)
    if policy is None:
        return False

    conditions = policy.get("conditions", [])
    if not conditions:
        return False

    env: Dict[str, Any] = {
        "user": user,
        "resource": resource,
        "context": context or {},
    }

    match_mode = policy.get("match", "all")
    results = (_evaluate_condition(cond, env) for cond in conditions)
    if match_mode == "any":
        return any(results)
    if match_mode == "all":
        return all(results)
    raise ValueError(f"Unsupported policy match mode: {match_mode!r}")


def authorize(
    user: Any,
    action: str,
    resource: Any,
    context: Optional[Dict[str, Any]] = None,
) -> None:
    """Centralized PBAC entry point; raises 403 AuthorizationError on deny."""
    if not evaluate_policy(user, action, resource, context=context):
        raise AuthorizationError(action=action)
