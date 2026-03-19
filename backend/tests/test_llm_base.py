import pytest
from llm.base import get_provider
from llm.claude import ClaudeProvider
from llm.openai_provider import OpenAIProvider
from llm.qwen import QwenProvider


def test_get_provider_claude():
    provider = get_provider("claude", api_key="test")
    assert isinstance(provider, ClaudeProvider)


def test_get_provider_openai():
    provider = get_provider("openai", api_key="test")
    assert isinstance(provider, OpenAIProvider)


def test_get_provider_qwen():
    provider = get_provider("qwen", api_key="test")
    assert isinstance(provider, QwenProvider)


def test_get_provider_unknown_raises():
    with pytest.raises(ValueError, match="Unknown LLM provider"):
        get_provider("unknown", api_key="test")
