import pytest
from agent.tools import AGENT_TOOLS
from agent.planner_agent import get_session, cleanup_sessions, _sessions


def test_all_tools_have_required_fields():
    for tool in AGENT_TOOLS:
        assert "name" in tool
        assert "description" in tool
        assert "parameters" in tool
        assert tool["parameters"]["type"] == "object"


def test_session_creation():
    _sessions.clear()
    session = get_session("test-123")
    assert session.messages == []
    assert "test-123" in _sessions
    _sessions.clear()


def test_session_cleanup():
    import time
    _sessions.clear()
    session = get_session("old-session")
    session.last_active = time.time() - 3600
    get_session("new-session")
    cleanup_sessions()
    assert "old-session" not in _sessions
    assert "new-session" in _sessions
    _sessions.clear()
