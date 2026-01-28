"""
PDF 生成模块

负责将图像列表转换为 PDF 文件，并管理临时文件的生命周期。
"""
import warnings
warnings.filterwarnings("ignore", category=DeprecationWarning, message="builtin type SwigPyPacked.*")
warnings.filterwarnings("ignore", category=DeprecationWarning, message="builtin type SwigPyObject.*")
warnings.filterwarnings("ignore", category=DeprecationWarning, message="builtin type swigvarlink.*")
import fitz  # PyMuPDF
from PIL import Image
import tempfile
import os
from pathlib import Path
import shutil
import logging

# 获取 logger
logger = logging.getLogger(__name__)


def generate_pdf(images):
    """
    生成 PDF 文件
    
    Args:
        images: PIL Image 对象列表
    
    Returns:
        PDF 文件路径
    
    Raises:
        Exception: PDF 生成失败时抛出异常
    """
    # 创建项目内的临时目录，避免使用系统临时目录
    project_temp_base = Path(__file__).resolve().parent / "temp"
    project_temp_base.mkdir(parents=True, exist_ok=True)
    temp_dir = tempfile.mkdtemp(dir=str(project_temp_base))
    temp_pdf_path = None
    
    logger.info(f"Created temp directory for PDF generation: {temp_dir}")
    
    try:
        pdf_document = fitz.open()  # 创建一个新的空白PDF文档

        for i, img in enumerate(images):
            width, height = img.size  # 获取图片原始宽高（单位：像素）
            
            # 如果图像是 RGBA 模式，转换为 RGB（JPEG 不支持透明度）
            if img.mode == 'RGBA':
                # 创建白色背景
                rgb_img = Image.new('RGB', img.size, (255, 255, 255))
                # 将 RGBA 图像粘贴到白色背景上（使用 alpha 通道作为 mask）
                rgb_img.paste(img, mask=img.split()[3])  # 使用 alpha 通道作为遮罩
                img = rgb_img
            elif img.mode not in ('RGB', 'L'):
                # 其他模式也转换为 RGB
                img = img.convert('RGB')
            
            # 保存每张图像到临时目录
            temp_img_path = os.path.join(temp_dir, f'image{i}.jpg')
            img.save(temp_img_path, format="JPEG", quality=95)

            # 创建新页面
            pdf_page = pdf_document.new_page(width=width, height=height)

            # 定义插入图像的矩形区域
            rect = fitz.Rect(0, 0, width, height)
            # 插入图像到PDF页面
            pdf_page.insert_image(rect, filename=temp_img_path)
        
        # 创建临时PDF文件名
        temp_pdf_path = tempfile.mktemp(suffix='.pdf', dir=str(project_temp_base))

        # 保存PDF文档到临时文件
        pdf_document.save(temp_pdf_path)

        # 关闭PDF文档
        pdf_document.close()
        
        logger.info(f"PDF generated successfully: {temp_pdf_path}")
        return temp_pdf_path
        
    except Exception as e:
        logger.error(f"PDF generation failed: {e}")
        # 清理已创建的 PDF 文件
        if temp_pdf_path and os.path.exists(temp_pdf_path):
            try:
                os.remove(temp_pdf_path)
                logger.info(f"Cleaned up failed PDF: {temp_pdf_path}")
            except Exception as cleanup_error:
                logger.warning(f"Failed to cleanup PDF file: {cleanup_error}")
        raise
        
    finally:
        # 始终清理临时图像目录
        if os.path.exists(temp_dir):
            try:
                shutil.rmtree(temp_dir)
                logger.info(f"Cleaned up temp image directory: {temp_dir}")
            except Exception as cleanup_error:
                logger.warning(f"Failed to cleanup temp directory {temp_dir}: {cleanup_error}")


def cleanup_pdf(pdf_path: str):
    """
    清理 PDF 文件
    
    在响应发送完成后调用此函数清理临时 PDF 文件。
    
    Args:
        pdf_path: PDF 文件路径
    """
    if pdf_path and os.path.exists(pdf_path):
        try:
            os.remove(pdf_path)
            logger.info(f"Cleaned up PDF file: {pdf_path}")
        except Exception as e:
            logger.warning(f"Failed to cleanup PDF file {pdf_path}: {e}")
    elif pdf_path:
        logger.debug(f"PDF file already cleaned or does not exist: {pdf_path}")
