from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    amap_api_key: str = ""
    llm_provider: str = "claude"  # claude | openai | qwen
    claude_api_key: str = ""
    openai_api_key: str = ""
    qwen_api_key: str = ""
    llm_timeout: int = 30
    solver_timeout: int = 10
    session_ttl_minutes: int = 30

    class Config:
        env_file = ".env"


settings = Settings()
