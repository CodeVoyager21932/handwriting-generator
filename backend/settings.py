"""
应用配置管理

从环境变量加载配置，避免硬编码敏感信息
"""

import os
import secrets
from dotenv import load_dotenv

# 加载 .env 文件
load_dotenv()


def get_secret_key() -> str:
    """
    获取 Flask SECRET_KEY
    优先使用环境变量，开发环境可自动生成
    """
    key = os.getenv("SECRET_KEY")
    
    if key and key != "your-secret-key-here-change-me":
        return key
    
    # 生产环境必须设置
    if os.getenv("FLASK_ENV") == "production":
        raise ValueError(
            "SECRET_KEY must be set in production! "
            "Generate one with: python -c \"import secrets; print(secrets.token_hex(32))\""
        )
    
    # 开发环境自动生成（每次重启会变）
    print("[WARNING] Using auto-generated SECRET_KEY. Set SECRET_KEY in .env for persistence.")
    return secrets.token_hex(32)


# 导出配置
SECRET_KEY = get_secret_key()
FLASK_ENV = os.getenv("FLASK_ENV", "development")
