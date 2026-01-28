"""
文件操作工具模块

简化版本，替代原有 100+ 行的"屎山"文件删除代码
使用 Python 标准库的 tempfile 和 shutil，而不是手动实现重试逻辑
"""

import os
import shutil
import tempfile
from pathlib import Path
import logging
from contextlib import contextmanager
from typing import Optional, Generator

logger = logging.getLogger(__name__)

# ═══════════════════════════════════════════════════════════════════════════════
# 常量定义
# ═══════════════════════════════════════════════════════════════════════════════

# 项目临时目录基础路径
PROJECT_TEMP_BASE = str(Path(__file__).resolve().parent / "temp")

# 确保临时目录存在
os.makedirs(PROJECT_TEMP_BASE, exist_ok=True)


# ═══════════════════════════════════════════════════════════════════════════════
# 上下文管理器 - 优雅的临时目录管理
# ═══════════════════════════════════════════════════════════════════════════════

@contextmanager
def temp_directory(prefix: str = "handwriting_") -> Generator[str, None, None]:
    """
    临时目录上下文管理器
    
    使用方式：
        with temp_directory() as temp_dir:
            # 在 temp_dir 中创建文件
            # 退出 with 块时自动清理
    
    Args:
        prefix: 临时目录前缀
    
    Yields:
        临时目录路径
    """
    temp_dir = tempfile.mkdtemp(dir=PROJECT_TEMP_BASE, prefix=prefix)
    try:
        yield temp_dir
    finally:
        safe_remove_directory(temp_dir)


@contextmanager
def temp_file(suffix: str = ".tmp", prefix: str = "handwriting_") -> Generator[str, None, None]:
    """
    临时文件上下文管理器
    
    使用方式：
        with temp_file(suffix=".png") as temp_path:
            # 写入文件
            # 退出 with 块时自动清理
    
    Args:
        suffix: 文件后缀
        prefix: 文件前缀
    
    Yields:
        临时文件路径
    """
    fd, temp_path = tempfile.mkstemp(dir=PROJECT_TEMP_BASE, suffix=suffix, prefix=prefix)
    os.close(fd)  # 关闭文件描述符，让其他代码可以写入
    try:
        yield temp_path
    finally:
        safe_remove_file(temp_path)


# ═══════════════════════════════════════════════════════════════════════════════
# 简化的文件删除函数
# ═══════════════════════════════════════════════════════════════════════════════

def safe_remove_directory(directory_path: str) -> bool:
    """
    安全删除目录
    
    使用 shutil.rmtree 替代手动遍历删除
    
    Args:
        directory_path: 目录路径
    
    Returns:
        是否成功删除
    """
    if not os.path.exists(directory_path):
        return True
    
    try:
        shutil.rmtree(directory_path, ignore_errors=True)
        
        # 如果目录仍然存在，记录警告
        if os.path.exists(directory_path):
            logger.warning(f"Directory still exists after rmtree: {directory_path}")
            return False
        
        logger.debug(f"Successfully deleted directory: {directory_path}")
        return True
    
    except Exception as e:
        logger.error(f"Failed to delete directory {directory_path}: {e}")
        return False


def safe_remove_file(file_path: str) -> bool:
    """
    安全删除文件
    
    Args:
        file_path: 文件路径
    
    Returns:
        是否成功删除
    """
    if not os.path.exists(file_path):
        return True
    
    try:
        os.remove(file_path)
        logger.debug(f"Successfully deleted file: {file_path}")
        return True
    
    except Exception as e:
        logger.warning(f"Failed to delete file {file_path}: {e}")
        return False


def cleanup_old_temp_files(max_age_hours: int = 1) -> int:
    """
    清理超过指定时间的临时文件
    
    Args:
        max_age_hours: 最大保留时间（小时）
    
    Returns:
        清理的文件/目录数量
    """
    import time
    
    cleaned_count = 0
    max_age_seconds = max_age_hours * 3600
    current_time = time.time()
    
    if not os.path.exists(PROJECT_TEMP_BASE):
        return 0
    
    for item in os.listdir(PROJECT_TEMP_BASE):
        item_path = os.path.join(PROJECT_TEMP_BASE, item)
        
        try:
            # 获取修改时间
            mtime = os.path.getmtime(item_path)
            age = current_time - mtime
            
            if age > max_age_seconds:
                if os.path.isdir(item_path):
                    if safe_remove_directory(item_path):
                        cleaned_count += 1
                else:
                    if safe_remove_file(item_path):
                        cleaned_count += 1
        
        except Exception as e:
            logger.warning(f"Error checking temp item {item_path}: {e}")
    
    if cleaned_count > 0:
        logger.info(f"Cleaned up {cleaned_count} old temp items")
    
    return cleaned_count


# ═══════════════════════════════════════════════════════════════════════════════
# 图像保存工具
# ═══════════════════════════════════════════════════════════════════════════════

def save_image_safely(image, path: str) -> bool:
    """
    安全保存图像
    
    Args:
        image: PIL Image 对象
        path: 保存路径
    
    Returns:
        是否成功保存
    """
    try:
        image.save(path)
        return True
    except Exception as e:
        logger.error(f"Failed to save image to {path}: {e}")
        return False
