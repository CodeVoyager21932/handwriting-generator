import time
from flask import Flask, request, jsonify, send_file, session, current_app
# from threading import Thread
from PIL import Image, ImageFont, ImageDraw
from dotenv import load_dotenv
import psutil
import numpy as np

load_dotenv()
import os
from pathlib import Path
import gc

import io
import logging
from flask_cors import CORS
from datetime import timedelta
from flask_session import Session  # 导入扩展
from cachelib import FileSystemCache
from werkzeug.utils import secure_filename

# 文件模块
from docx import Document
import warnings
from cryptography.utils import CryptographyDeprecationWarning
warnings.filterwarnings("ignore", category=CryptographyDeprecationWarning)
import pypdf
import tempfile
import shutil
from pdf import generate_pdf, cleanup_pdf

# 图片处理模块
from identify import identify_distance


# 安全文件删除函数
def safe_remove_directory(directory_path, max_retries=5):
    """安全删除目录，带重试机制和更强的文件处理"""
    if not os.path.exists(directory_path):
        return True

    for attempt in range(max_retries):
        try:
            # 强制垃圾回收，释放可能的文件句柄
            gc.collect()
            # 等待更长时间让系统释放文件句柄
            time.sleep(0.2 * (attempt + 1))  # 递增等待时间

            # 递归删除所有文件和子目录
            deleted_files = []
            failed_files = []

            for root, dirs, files in os.walk(directory_path, topdown=False):
                # 删除文件
                for file in files:
                    file_path = os.path.join(root, file)
                    if safe_remove_single_file(file_path, max_retries=2):
                        deleted_files.append(file_path)
                    else:
                        failed_files.append(file_path)

                # 删除空目录
                for dir in dirs:
                    dir_path = os.path.join(root, dir)
                    try:
                        if os.path.exists(dir_path) and not os.listdir(dir_path):
                            os.rmdir(dir_path)
                    except Exception as dir_e:
                        logger.warning(
                            f"Failed to delete subdirectory {dir_path}: {dir_e}"
                        )

            # 如果有文件删除失败，记录但继续尝试删除目录
            if failed_files:
                logger.warning(
                    f"Failed to delete {len(failed_files)} files: {failed_files[:3]}..."
                )

            # 最后尝试删除根目录
            if os.path.exists(directory_path):
                try:
                    os.rmdir(directory_path)
                    logger.info(
                        f"Successfully deleted temp directory: {directory_path}"
                    )
                    return True
                except OSError as e:
                    if e.errno == 145:  # 目录不为空
                        # 列出剩余文件
                        remaining_files = []
                        try:
                            for root, dirs, files in os.walk(directory_path):
                                remaining_files.extend(
                                    [os.path.join(root, f) for f in files]
                                )
                        except:
                            pass
                        logger.warning(
                            f"Directory not empty, remaining files: {remaining_files[:5]}"
                        )
                    raise

        except Exception as e:
            logger.warning(
                f"Attempt {attempt + 1} to delete {directory_path} failed: {e}"
            )
            if attempt < max_retries - 1:
                time.sleep(1.0 * (attempt + 1))  # 递增等待时间
            else:
                logger.error(
                    f"Failed to delete temp directory after {max_retries} attempts: {directory_path}"
                )
                # 最后尝试：标记目录为稍后清理
                try:
                    cleanup_marker = os.path.join(directory_path, ".cleanup_later")
                    with open(cleanup_marker, "w") as f:
                        f.write(f"Failed to delete at {time.time()}")
                    logger.info(f"Marked directory for later cleanup: {directory_path}")
                except:
                    pass
    return False


def safe_remove_single_file(file_path, max_retries=3):
    """安全删除单个文件"""
    if not os.path.exists(file_path):
        return True

    for attempt in range(max_retries):
        try:
            # 确保文件不是只读
            os.chmod(file_path, 0o777)

            # 强制垃圾回收
            gc.collect()
            time.sleep(0.1)

            # 尝试删除文件
            os.remove(file_path)
            return True

        except Exception as e:
            if attempt < max_retries - 1:
                time.sleep(0.3 * (attempt + 1))
            else:
                logger.warning(f"Failed to delete file {file_path}: {e}")
    return False


def safe_remove_file(file_path, max_retries=3):
    """安全删除文件，带重试机制"""
    result = safe_remove_single_file(file_path, max_retries)
    if result:
        logger.info(f"Successfully deleted file: {file_path}")
    else:
        logger.error(f"Failed to delete file after {max_retries} attempts: {file_path}")
    return result


def cleanup_marked_directories():
    """清理项目内标记为稍后清理的目录"""
    project_temp_base = "./temp"

    # 确保项目临时目录存在
    os.makedirs(project_temp_base, exist_ok=True)

    try:
        for item in os.listdir(project_temp_base):
            item_path = os.path.join(project_temp_base, item)
            if os.path.isdir(item_path) and item.startswith("tmp"):
                cleanup_marker = os.path.join(item_path, ".cleanup_later")
                if os.path.exists(cleanup_marker):
                    try:
                        # 检查标记时间，如果超过1小时则尝试清理
                        with open(cleanup_marker, "r") as f:
                            content = f.read()
                            if "Failed to delete at" in content:
                                timestamp = float(
                                    content.split("Failed to delete at ")[1]
                                )
                                if time.time() - timestamp > 3600:  # 1小时后
                                    logger.info(
                                        f"Attempting to cleanup marked directory: {item_path}"
                                    )
                                    if safe_remove_directory(item_path, max_retries=2):
                                        logger.info(
                                            f"Successfully cleaned up marked directory: {item_path}"
                                        )
                    except Exception as e:
                        logger.warning(
                            f"Failed to cleanup marked directory {item_path}: {e}"
                        )
    except Exception as e:
        logger.warning(f"Error during cleanup of marked directories: {e}")


# sentry 错误报告已移除（本地运行不需要）

# 限制请求速率 7.9
from flask_limiter import Limiter
from flask_limiter.util import get_remote_address

# 装饰器 7.15
from functools import wraps

# 定时清理文件 10.28
import schedule_clean

# 环境变量已在 settings.py 中统一管理
from settings import SECRET_KEY
# 获取当前路径
base_dir = Path(__file__).resolve().parent
# 创建一个子文件夹用于存储输出的图片
output_path = base_dir / "output"
# 如果子文件夹不存在，就创建它
if not output_path.exists():
    output_path.mkdir(parents=True, exist_ok=True)
processing_dirs = [base_dir / "textfileprocess", base_dir / "imagefileprocess"]
for processing_dir in processing_dirs:
    if not processing_dir.exists():
        processing_dir.mkdir(parents=True, exist_ok=True)
font_dir = base_dir / "font_assets"
def get_font_file_names():
    return [
        f
        for f in os.listdir(font_dir)
        if os.path.isfile(font_dir / f) and f.endswith(".ttf")
    ]
# 导入配置管理
from config import HandwritingConfig, from_legacy_params, PhysicsConfig, DynamicsConfig
from renderers import PhysicsRenderer
from renderers.physics import PhysicsParams

# Sentry 错误报告已移除（本地运行不需要云端监控）

# 启动计划任务线程, 定时清理
# schedule_clean.start_schedule_thread()  # moved to main to avoid import-time side effects

# 创建一个logger
logger = logging.getLogger(__name__)

# 设置日志级别
logger.setLevel(logging.DEBUG)

# 创建 console handler，并设置级别为 DEBUG
ch = logging.StreamHandler()
ch.setLevel(logging.DEBUG)

# 创建 file handler，并设置级别为 DEBUG
fh = logging.FileHandler("logs/app.log")
fh.setLevel(logging.DEBUG)

# 创建 formatter
formatter = logging.Formatter("%(asctime)s - %(name)s - %(levelname)s - %(message)s")

# 把 formatter 添加到 ch 和 fh
ch.setFormatter(formatter)
fh.setFormatter(formatter)

# 把 ch 和 fh 添加到 logger
logger.addHandler(ch)
logger.addHandler(fh)

app = Flask(__name__)
CORS(app)  # , origins='*', supports_credentials=True)

# 设置Flask app的logger级别
app.logger.setLevel(logging.DEBUG)


# SECRET_KEY 已从 settings.py 导入（通过环境变量配置）
app.config["SECRET_KEY"] = SECRET_KEY
# app.config["SESSION_COOKIE_SECURE"] = True
# app.config["SESSION_COOKIE_SAMESITE"] = "None"
app.config["MAX_CONTENT_LENGTH"] = 128 * 1024 * 1024
app.permanent_session_lifetime = timedelta(minutes=5000000)
session_dir = base_dir / "flask_session"
session_dir.mkdir(parents=True, exist_ok=True)
app.config["SESSION_TYPE"] = "cachelib"
app.config["SESSION_CACHELIB"] = FileSystemCache(cache_dir=str(session_dir))
Session(app)  # 初始化扩展，传入应用程序实例
limiter = Limiter(
    app=app,
    key_func=get_remote_address,
    default_limits=["1000 per 5 minute"],
    storage_uri=os.getenv("RATELIMIT_STORAGE_URI", "memory://"),
)
MAX_TEXT_LENGTH = 10000


# 创建一个新的白色图片，并添加间隔的线条作为背景
def create_notebook_image(
    width,
    height,
    line_spacing,
    top_margin,
    bottom_margin,
    left_margin,
    right_margin,
    font_size,
    isUnderlined,
):
    image = Image.new("RGB", (width, height), "white")

    if isUnderlined == "true":
        draw = ImageDraw.Draw(image)
        # todo  这个距离的原理不清楚7.15
        y = top_margin + line_spacing  # 开始的y坐标设为顶部边距加字体大小
        # bottom_margin -= line_spacing
        while (
            y < height - bottom_margin
        ):  # 当y坐标小于（图片高度-底部边距）时，继续画线
            draw.line((left_margin, y, width - right_margin, y), fill="black")
            y += line_spacing  # 每次循环，y坐标增加行间距
        # draw.line((left_margin, y, width - right_margin, y), fill="black")
    return image


def read_docx(file_path):
    document = Document(file_path)
    text = " ".join([paragraph.text for paragraph in document.paragraphs])
    return text


import pypandoc
# 禁用自动下载 pandoc，避免每次启动都弹出安装窗口
# try:
#     pypandoc.download_pandoc()
# except Exception as e:
#     print(f"Warning: Failed to download pandoc: {e}")
#     print("Pandoc features may not work, but the app will continue.")


def convert_docx_to_text(docx_file_path):
    # 转换文件为纯文本格式，并返回转换后的文本内容
    try:
        return pypandoc.convert_file(docx_file_path, 'plain')
    except Exception:
        return read_docx(docx_file_path)


def read_pdf(file_path):
    text = ""
    with open(file_path, "rb") as pdf_file_obj:
        pdf_reader = pypdf.PdfReader(pdf_file_obj)
        for page_num in range(len(pdf_reader.pages)):
            page_obj = pdf_reader.pages[page_num]
            text += page_obj.extract_text()
    return text


def handle_exceptions(f):
    @wraps(f)
    def decorated_function(*args, **kwargs):
        try:
            return f(*args, **kwargs)
        except Exception as e:
            logger.info("An error occurred during the request: %s", e)
            return jsonify({"status": "error", "message": str(e)}), 500

    return decorated_function


@app.route("/api/textfileprocess", methods=["POST"])
@limiter.limit("200 per 5 minute")
def textfileprocess():
    if "file" not in request.files:
        return jsonify({"error": "No file part in the request"}), 400

    file = request.files["file"]
    if file.filename == "":
        return jsonify({"error": "No file part in the request"}), 400

    if file and (
        file.filename.endswith(".docx")
        or file.filename.endswith(".pdf")
        or file.filename.endswith(".doc")
        or file.filename.endswith(".txt")
        or file.filename.endswith(".rtf")
    ):
        filename = secure_filename(file.filename)
        filepath = base_dir / "textfileprocess" / filename  # 临时目录
        file.save(filepath)
        text = "读取失败"  # Default value for text
        try:
            if file.filename.endswith(".docx"):
                text = convert_docx_to_text(filepath)
            elif file.filename.endswith(".pdf"):
                text = read_pdf(filepath)
            elif file.filename.endswith(".txt") or file.filename.endswith(".rtf"):
                with open(filepath, "r", encoding="utf-8", errors="ignore") as f:
                    text = f.read()
            elif file.filename.endswith(".doc"):
                text = "doc文件暂不支持"
        except Exception as e:
            return jsonify({"error": f"Error reading file: {str(e)}"}), 500

        # 删除临时文件
        safe_remove_file(str(filepath))

        if len(text) > MAX_TEXT_LENGTH:
            return jsonify({"error": "Text too long"}), 400

        return jsonify({"text": text})

    return jsonify({"error": "Invalid file type"}), 400


@app.route("/api/imagefileprocess", methods=["POST"])
@limiter.limit("200 per 5 minute")
def imagefileprocess():
    if "file" not in request.files:
        return jsonify({"error": "No file part in the request"}), 400

    file = request.files["file"]
    if file.filename == "":
        return jsonify({"error": "No file part in the request"}), 400

    if file and (
        file.filename.endswith(".jpf")
        or file.filename.endswith(".png")
        or file.filename.endswith(".jpg")
        or file.filename.endswith(".jpeg")
    ):
        filename = secure_filename(file.filename)
        filepath = base_dir / "imagefileprocess" / filename
        try:
            file.save(filepath)
            (
                avg_l_whitespace,
                avg_r_whitespace,
                avg_t_whitespace,
                avg_b_whitespace,
                avg_distance,
            ) = identify_distance(filepath)
            safe_remove_file(str(filepath))
            
            # 验证返回值是否有效
            if any(x is None or (isinstance(x, float) and (np.isnan(x) or np.isinf(x))) 
                   for x in [avg_l_whitespace, avg_r_whitespace, avg_t_whitespace, avg_b_whitespace, avg_distance]):
                return jsonify({"error": "无法识别图片的边距信息，请确保图片包含清晰的横线"}), 400
            
            return jsonify(
                {
                    "marginLeft": int(avg_l_whitespace),
                    "marginRight": int(avg_r_whitespace),
                    "marginTop": int(avg_t_whitespace),
                    "marginBottom": int(avg_b_whitespace),
                    "lineSpacing": int(avg_distance),
                }
            )
        except Exception as e:
            logger.error(f"图片处理失败: {str(e)}")
            safe_remove_file(str(filepath))
            return jsonify({"error": f"图片处理失败: {str(e)}。请确保上传的是包含清晰横线的笔记本纸图片"}), 400
    else:
        return jsonify({"error": "Invalid file type"}), 400


def get_filenames_in_dir(directory):
    return [
        f
        for f in os.listdir(directory)
        if os.path.isfile(os.path.join(directory, f)) and f.endswith(".ttf")
    ]


# ═══════════════════════════════════════════════════════════════════════════════
# V2 API - 新版生成接口（使用物理渲染引擎）
# ═══════════════════════════════════════════════════════════════════════════════

@app.route("/api/v2/generate", methods=["POST"])
@limiter.limit("100 per 5 minute")
@handle_exceptions
def generate_handwriting_v2():
    """
    新版手写生成 API
    
    接收 HandwritingConfig 格式的配置，使用物理渲染引擎生成更自然的手写效果
    """
    cpu_usage = psutil.cpu_percent(interval=1)
    if cpu_usage > 90:
        return jsonify({
            "status": "waiting",
            "message": f"CPU usage too high ({cpu_usage}%). Please retry later."
        }), 429
    
    # 解析配置
    try:
        if not request.is_json:
            return jsonify({
                "status": "error",
                "message": "Invalid content type, expected application/json"
            }), 400

        config_data = request.get_json()
        config = HandwritingConfig(**config_data)

        text = config.basic.text or ""
        if len(text) > MAX_TEXT_LENGTH:
            return jsonify({"status": "error", "message": "Text too long"}), 400

        preview = request.args.get("preview", "false").lower() in ("1", "true", "yes")

        font_name = config.basic.font_preset
        if not font_name or not font_name.endswith(".ttf"):
            return jsonify({"status": "error", "message": "Invalid font"}), 400

        font_path = font_dir / font_name
        if not font_path.exists():
            return jsonify({"status": "error", "message": "Font not found"}), 400

        font = ImageFont.truetype(str(font_path), int(config.basic.font_size))
        ink_color = config.basic.ink_color.to_rgba_tuple()

        page_size = config.layout.page_size
        margins = config.layout.margins
        is_underlined = "true" if config.layout.paper.type == "lined" else "false"
        background = create_notebook_image(
            page_size.width,
            page_size.height,
            int(config.basic.font_size * config.layout.line_height_ratio),
            margins.top,
            margins.bottom,
            margins.left,
            margins.right,
            int(config.basic.font_size),
            is_underlined,
        )

        layout_params = {
            "left_margin": margins.left,
            "top_margin": margins.top,
            "right_margin": margins.right,
            "line_spacing": int(config.basic.font_size * config.layout.line_height_ratio),
            "word_spacing": int(config.basic.font_size * config.layout.char_spacing_ratio),
            "font_size": config.basic.font_size,
            # 动态效果参数（与前端 dynamics 配置对应）
            "dynamics": {
                "motion_chaos": config.dynamics.motion_chaos,
                "baseline_noise_amp": config.dynamics.baseline_noise_amp,
                "baseline_noise_freq": config.dynamics.baseline_noise_freq,
                "rhythm_fluctuation": config.dynamics.rhythm_fluctuation,
                "fatigue_factor": config.dynamics.fatigue_factor,
                "global_slant_angle": config.dynamics.global_slant_angle,
                "rotation_jitter": config.dynamics.rotation_jitter,
            },
        }

        renderer = PhysicsRenderer(
            params=PhysicsParams(
                stroke_distortion=config.physics.stroke_distortion,
                ink_flow=config.physics.ink_flow,
                ink_flow_variance=config.physics.ink_flow_variance,
                ink_bleed=config.physics.ink_bleed,
                ink_pooling=config.physics.ink_pooling,
                edge_roughness=config.physics.edge_roughness,
                pen_type=config.physics.pen_type,
            ),
            seed=config.advanced.seed or 0,
            preview_mode=preview,
        )

        image = renderer.render_text_to_image(text, font, ink_color, background, layout_params)
        output_format = config.advanced.output_format
        if output_format not in ("png", "pdf"):
            return jsonify({"status": "error", "message": "Invalid output format"}), 400

        if output_format == "pdf":
            pdf_path = generate_pdf([image])
            response = send_file(
                pdf_path,
                mimetype="application/pdf",
                as_attachment=True,
                download_name="handwriting.pdf",
            )
            response.call_on_close(lambda: cleanup_pdf(pdf_path))
            return response

        buf = io.BytesIO()
        image.convert("RGB").save(buf, format="PNG", dpi=(config.advanced.output_dpi, config.advanced.output_dpi))
        buf.seek(0)
        return send_file(buf, mimetype="image/png", as_attachment=False, download_name="handwriting.png")
    
    except Exception as e:
        logger.error(f"Rendering error: {e}")
        import traceback
        traceback.print_exc()
        return jsonify({
            "status": "error",
            "message": f"Rendering failed: {str(e)}"
        }), 500


@app.route("/api/fonts_info", methods=["GET"])
def get_fonts_info():
    """
    返回字体列表及其内部名称映射
    格式: [{"filename": "云烟体.ttf", "family": "YYT"}, ...]
    """
    from PIL import ImageFont
    
    filenames = get_filenames_in_dir(str(font_dir))
    logger.info(f"filenames: {filenames}")
    if filenames == []:
        return jsonify({"error": "fontfile not found"}), 400
    
    # 构建字体信息列表（包含内部 family name）
    fonts_info = []
    for filename in filenames:
        font_path = font_dir / filename
        try:
            # 加载字体获取内部名称
            font = ImageFont.truetype(str(font_path), size=20)
            family_name = None
            
            # 尝试获取字体的 family name
            if hasattr(font, 'font'):
                if hasattr(font.font, 'family'):
                    family_name = font.font.family
                elif hasattr(font.font, 'getname'):
                    family_name = font.font.getname()
            
            # 如果无法获取内部名称，使用文件名（去掉 .ttf）
            if not family_name or family_name == '?' * len(family_name):
                family_name = filename.replace('.ttf', '')
            
            fonts_info.append({
                "filename": filename,
                "family": family_name,
                "displayName": filename.replace('.ttf', '')
            })
        except Exception as e:
            logger.warning(f"Failed to load font {filename}: {e}")
            # 加载失败时仍然返回文件名
            fonts_info.append({
                "filename": filename,
                "family": filename.replace('.ttf', ''),
                "displayName": filename.replace('.ttf', '')
            })
    
    return jsonify(fonts_info)


@app.route("/api/fonts/<path:filename>", methods=["GET"])
def get_font_file(filename):
    """
    提供字体文件下载，供前端 Canvas 使用
    支持 CORS 和缓存控制
    """
    from urllib.parse import unquote
    
    # URL 解码（处理中文文件名）
    filename = unquote(filename)
    
    # 安全检查：防止路径遍历攻击（不允许 .. 或绝对路径）
    if '..' in filename or filename.startswith('/') or filename.startswith('\\'):
        return jsonify({"error": "Invalid filename"}), 400
    
    # 只允许 .ttf 文件
    if not filename.endswith(".ttf"):
        return jsonify({"error": "Invalid font format"}), 400
    
    # 检查文件是否在允许的字体列表中
    if filename not in get_font_file_names():
        return jsonify({"error": "Font not found"}), 404
    
    font_base = font_dir.resolve()
    font_path = (font_dir / filename).resolve()

    try:
        font_path.relative_to(font_base)
    except ValueError:
        return jsonify({"error": "Invalid filename"}), 400

    if font_path.is_symlink():
        return jsonify({"error": "Invalid filename"}), 400

    if not font_path.exists():
        return jsonify({"error": "Font not found"}), 404
    
    response = send_file(
        str(font_path),
        mimetype="font/ttf",
        as_attachment=False,
    )
    # 设置缓存：字体文件不常变化，缓存 7 天
    response.headers["Cache-Control"] = "public, max-age=604800"
    return response








# 捕获所有未捕获的异常，返回给前端，只能用于生产环境7.12
# @app.errorhandler(Exception)
# def handle_exception(e):
#     # Pass the error to Flask's default error handling.
#       tb = traceback.format_exception(etype=type(e), value=e, tb=e.__traceback__)
#     response = {
#
#             "type": type(e).__name__,  # The type of the exception
#             "message": str(e),  # The message of the exception
#
#     }
#     return jsonify(response), 500


@app.after_request
def after_request(response):
    """请求后处理"""
    return response


if __name__ == "__main__":
    # 启动时清理之前标记的目录
    cleanup_marked_directories()
    schedule_clean.start_schedule_thread()
    app.run(debug=True, host="0.0.0.0", port=5000)


# poetry
def main():
    app.run(debug=True, host="0.0.0.0", port=5000)

    # good luck 6/16/2023
    # thank you 2/14/2025


"""    
数据库初始化操作

CREATE TABLE user_images (
    id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(255) UNIQUE, 
    password VARCHAR(255), 
    image BLOB,
    upload_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);


数据库结构
mysql -u root -p进入数据库
USE your_database;数据库中的一个库
describe user_images;表：
"""






