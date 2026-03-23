from pathlib import Path

from pydantic_settings import BaseSettings

# .env lives in the project root (one level above backend/)
_ENV_FILE = Path(__file__).resolve().parent.parent / ".env"


class Settings(BaseSettings):
    amap_api_key: str = ""
    llm_provider: str = "claude"  # claude | openai | qwen
    claude_api_key: str = ""
    claude_base_url: str = ""  # 自定义 Anthropic API 端点，留空则使用默认
    claude_model: str = ""  # 自定义模型名，留空则使用默认 claude-sonnet-4-20250514
    openai_api_key: str = ""
    qwen_api_key: str = ""
    llm_timeout: int = 30
    solver_timeout: int = 10
    session_ttl_minutes: int = 30

    class Config:
        env_file = str(_ENV_FILE)


settings = Settings()
