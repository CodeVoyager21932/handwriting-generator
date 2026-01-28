"""
物理渲染引擎 - 消除电脑味的关键

使用 OpenCV/Scipy 实现像素级物理仿真：
1. 弹性网格变形 (Elastic Distortion) - 让同一个字每次渲染都不一样
2. 墨水洇染 (Ink Bleed) - 模拟墨水在纸张上的扩散
3. 积墨效果 (Ink Pooling) - 笔画末端的墨水堆积
4. 边缘粗糙化 (Edge Roughness) - 模拟缺墨和纸张纹理
"""

import numpy as np
import cv2
from PIL import Image, ImageFont, ImageDraw
from typing import Tuple, Optional, Callable
from dataclasses import dataclass
import logging

# 尝试导入 noise 库，如果不存在则使用内置实现
try:
    from noise import pnoise2
    HAS_NOISE_LIB = True
except ImportError:
    HAS_NOISE_LIB = False

logger = logging.getLogger(__name__)


# ═══════════════════════════════════════════════════════════════════════════════
# 内置 Perlin Noise 实现（当 noise 库不可用时使用）
# ═══════════════════════════════════════════════════════════════════════════════

class SimplexNoise:
    """简化的 Simplex Noise 实现"""
    
    # 梯度向量
    GRAD3 = np.array([
        [1, 1, 0], [-1, 1, 0], [1, -1, 0], [-1, -1, 0],
        [1, 0, 1], [-1, 0, 1], [1, 0, -1], [-1, 0, -1],
        [0, 1, 1], [0, -1, 1], [0, 1, -1], [0, -1, -1]
    ], dtype=np.float32)
    
    def __init__(self, seed: int = 0):
        self.rng = np.random.default_rng(seed)
        # 生成排列表
        self.perm = np.arange(256, dtype=np.int32)
        self.rng.shuffle(self.perm)
        self.perm = np.concatenate([self.perm, self.perm])
    
    def _dot(self, g: np.ndarray, x: float, y: float) -> float:
        return g[0] * x + g[1] * y
    
    def noise2d(self, x: float, y: float) -> float:
        """2D Simplex Noise"""
        # Skew 常量
        F2 = 0.5 * (np.sqrt(3.0) - 1.0)
        G2 = (3.0 - np.sqrt(3.0)) / 6.0
        
        # Skew 输入空间
        s = (x + y) * F2
        i = int(np.floor(x + s))
        j = int(np.floor(y + s))
        
        t = (i + j) * G2
        X0 = i - t
        Y0 = j - t
        x0 = x - X0
        y0 = y - Y0
        
        # 确定单纯形
        if x0 > y0:
            i1, j1 = 1, 0
        else:
            i1, j1 = 0, 1
        
        x1 = x0 - i1 + G2
        y1 = y0 - j1 + G2
        x2 = x0 - 1.0 + 2.0 * G2
        y2 = y0 - 1.0 + 2.0 * G2
        
        # 哈希坐标
        ii = i & 255
        jj = j & 255
        
        gi0 = self.perm[ii + self.perm[jj]] % 12
        gi1 = self.perm[ii + i1 + self.perm[jj + j1]] % 12
        gi2 = self.perm[ii + 1 + self.perm[jj + 1]] % 12
        
        # 计算贡献
        n0 = n1 = n2 = 0.0
        
        t0 = 0.5 - x0 * x0 - y0 * y0
        if t0 >= 0:
            t0 *= t0
            n0 = t0 * t0 * self._dot(self.GRAD3[gi0], x0, y0)
        
        t1 = 0.5 - x1 * x1 - y1 * y1
        if t1 >= 0:
            t1 *= t1
            n1 = t1 * t1 * self._dot(self.GRAD3[gi1], x1, y1)
        
        t2 = 0.5 - x2 * x2 - y2 * y2
        if t2 >= 0:
            t2 *= t2
            n2 = t2 * t2 * self._dot(self.GRAD3[gi2], x2, y2)
        
        # 缩放到 [-1, 1]
        return 70.0 * (n0 + n1 + n2)


def perlin_noise_2d(x: float, y: float, octaves: int = 2, seed: int = 0) -> float:
    """
    生成 2D Perlin Noise
    
    如果安装了 noise 库则使用它，否则使用内置实现
    """
    if HAS_NOISE_LIB:
        return pnoise2(x, y, octaves=octaves, base=seed)
    else:
        # 使用内置 Simplex Noise
        noise = SimplexNoise(seed)
        result = 0.0
        amplitude = 1.0
        frequency = 1.0
        max_value = 0.0
        
        for _ in range(octaves):
            result += noise.noise2d(x * frequency, y * frequency) * amplitude
            max_value += amplitude
            amplitude *= 0.5
            frequency *= 2.0
        
        return result / max_value


# ═══════════════════════════════════════════════════════════════════════════════
# 物理渲染器
# ═══════════════════════════════════════════════════════════════════════════════

@dataclass
class PhysicsParams:
    """物理渲染参数"""
    stroke_distortion: float = 0.3      # 网格变形强度 (0-1)
    ink_flow: float = 0.85              # 墨水流量 (0-1)
    ink_flow_variance: float = 0.15     # 墨水流量波动 (0-0.5)
    ink_bleed: float = 0.2              # 洇染程度 (0-1)
    ink_pooling: float = 0.3            # 积墨效果 (0-1)
    edge_roughness: float = 0.25        # 边缘粗糙度 (0-1)
    pen_type: str = "fountain"          # 笔类型


class PhysicsRenderer:
    """
    物理渲染器 - 消除电脑味的关键
    
    通过弹性网格变形、墨水物理模拟等技术，
    让每个字符都有独特的微小差异，消除"印章感"
    
    性能目标: 单字符 < 10ms, 整页 (500字) < 5s
    """
    
    # ═══════════════════════════════════════════════════════════
    # 常量定义（消除魔法数字）
    # ═══════════════════════════════════════════════════════════
    
    # 变形相关
    MAX_DISPLACEMENT_RATIO = 0.05       # 最大位移为图像尺寸的 5%
    DEFAULT_GRID_SIZE = 5               # 默认控制点网格大小
    NOISE_OCTAVES = 2                   # Perlin Noise 八度数
    
    # 墨水相关
    MIN_ERODE_KERNEL = 3                # 最小腐蚀核大小
    MAX_ERODE_KERNEL = 5                # 最大腐蚀核大小
    MIN_DILATE_KERNEL = 3               # 最小膨胀核大小
    MAX_DILATE_KERNEL = 7               # 最大膨胀核大小
    MIN_BLUR_SIZE = 3                   # 最小模糊核大小
    MAX_BLUR_SIZE = 11                  # 最大模糊核大小
    BLEED_ALPHA_FACTOR = 0.3            # 洇染透明度因子
    
    # 积墨相关
    POOLING_PERCENTILE = 95             # 端点检测阈值百分位
    POOLING_DILATE_SIZE = 5             # 端点膨胀大小
    POOLING_DILATE_ITERATIONS = 2       # 端点膨胀迭代次数
    POOLING_DARKEN_FACTOR = 0.3         # 积墨加深因子
    
    # 性能相关
    PREVIEW_SKIP_EFFECTS = True         # 预览模式跳过部分效果
    MAX_CHARS_FULL_EFFECTS = 200        # 超过此数量简化效果
    
    def __init__(self, params: Optional[PhysicsParams] = None, seed: Optional[int] = None, preview_mode: bool = False):
        """
        初始化物理渲染器
        
        Args:
            params: 物理渲染参数
            seed: 随机种子（用于可复现的渲染）
            preview_mode: 预览模式（简化效果以提高性能）
        """
        self.params = params or PhysicsParams()
        self.seed = seed or 0
        self.rng = np.random.default_rng(seed)
        self._char_counter = 0  # 字符计数器，用于生成不同的噪声
        self.preview_mode = preview_mode
        
        # 预计算常用的形态学核（避免重复创建）
        self._kernel_cache = {}
        self._noise_cache = SimplexNoise(seed or 0)
    
    def reset_counter(self):
        """重置字符计数器（每次渲染新文本时调用）"""
        self._char_counter = 0
    
    # ═══════════════════════════════════════════════════════════
    # 1. 弹性网格变形 (Elastic Distortion)
    # 🌟 让同一个字每次渲染都不一样的关键
    # ═══════════════════════════════════════════════════════════
    
    def apply_elastic_distortion(
        self, 
        image: np.ndarray, 
        strength: Optional[float] = None,
        grid_size: int = DEFAULT_GRID_SIZE
    ) -> np.ndarray:
        """
        对字符图像应用弹性网格变形
        
        原理：
        1. 生成低频随机位移场 (Displacement Field)
        2. 使用双线性插值对像素进行推拉
        
        Args:
            image: 输入图像 (H, W, C) 或 (H, W)
            strength: 变形强度 0-1，None 则使用默认参数
            grid_size: 控制点网格大小，越小变形越局部
        
        Returns:
            变形后的图像
        """
        strength = strength if strength is not None else self.params.stroke_distortion
        
        if strength <= 0:
            return image
        
        h, w = image.shape[:2]
        if h < 10 or w < 10:  # 图像太小，跳过变形
            return image
        
        # 生成低频位移场
        scale = 1.0 / grid_size
        amplitude = strength * min(h, w) * self.MAX_DISPLACEMENT_RATIO
        
        # 使用向量化操作提高性能
        y_coords, x_coords = np.mgrid[0:h, 0:w]
        
        # 为每个字符使用不同的噪声偏移
        noise_offset = self._char_counter * 100
        
        dx = np.zeros((h, w), dtype=np.float32)
        dy = np.zeros((h, w), dtype=np.float32)
        
        # 采样噪声（降采样后插值以提高性能）
        sample_step = max(1, min(h, w) // 20)
        for i in range(0, h, sample_step):
            for j in range(0, w, sample_step):
                dx[i, j] = perlin_noise_2d(
                    i * scale, j * scale, 
                    octaves=self.NOISE_OCTAVES, 
                    seed=self.seed
                ) * amplitude
                dy[i, j] = perlin_noise_2d(
                    i * scale + noise_offset, 
                    j * scale + noise_offset, 
                    octaves=self.NOISE_OCTAVES, 
                    seed=self.seed
                ) * amplitude
        
        # 插值到完整分辨率
        if sample_step > 1:
            dx = cv2.resize(dx, (w, h), interpolation=cv2.INTER_LINEAR)
            dy = cv2.resize(dy, (w, h), interpolation=cv2.INTER_LINEAR)
        
        # 生成采样坐标
        x_new = (x_coords + dx).astype(np.float32)
        y_new = (y_coords + dy).astype(np.float32)
        
        # 应用变形
        if len(image.shape) == 3:
            result = np.zeros_like(image)
            for c in range(image.shape[2]):
                result[:, :, c] = cv2.remap(
                    image[:, :, c], 
                    x_new, y_new,
                    interpolation=cv2.INTER_LINEAR,
                    borderMode=cv2.BORDER_REFLECT
                )
            return result
        else:
            return cv2.remap(
                image, x_new, y_new,
                interpolation=cv2.INTER_LINEAR,
                borderMode=cv2.BORDER_REFLECT
            )
    
    # ═══════════════════════════════════════════════════════════
    # 2. 物理墨水模拟 (Ink Simulation)
    # ═══════════════════════════════════════════════════════════
    
    def simulate_ink_bleed(
        self, 
        image: np.ndarray,
        bleed_amount: Optional[float] = None,
        roughness: Optional[float] = None
    ) -> np.ndarray:
        """
        模拟墨水洇染效果
        
        原理：
        1. 边缘粗糙化：随机腐蚀/膨胀
        2. 洇染扩散：高斯模糊 + 阈值
        
        Args:
            image: 输入图像 (带 alpha 通道，RGBA)
            bleed_amount: 洇染程度 0-1
            roughness: 边缘粗糙度 0-1
        
        Returns:
            处理后的图像
        """
        bleed_amount = bleed_amount if bleed_amount is not None else self.params.ink_bleed
        roughness = roughness if roughness is not None else self.params.edge_roughness
        
        if bleed_amount <= 0 and roughness <= 0:
            return image
        
        # 确保图像有 alpha 通道
        if len(image.shape) == 2:
            image = cv2.cvtColor(image, cv2.COLOR_GRAY2RGBA)
        elif image.shape[2] == 3:
            image = cv2.cvtColor(image, cv2.COLOR_RGB2RGBA)
        
        result = image.copy()
        alpha = result[:, :, 3].copy()
        
        # ─────────────────────────────────────────────────────
        # 边缘粗糙化 (Edge Roughness)
        # 使用随机形状的核进行腐蚀，模拟缺墨
        # ─────────────────────────────────────────────────────
        if roughness > 0:
            kernel_size = max(
                self.MIN_ERODE_KERNEL, 
                int(roughness * self.MAX_ERODE_KERNEL)
            )
            kernel_size = kernel_size if kernel_size % 2 == 1 else kernel_size + 1
            
            # 随机腐蚀 (模拟缺墨)
            erode_kernel = self._generate_random_kernel(kernel_size)
            alpha_eroded = cv2.erode(alpha, erode_kernel, iterations=1)
            
            # 按概率混合原始和腐蚀后的结果
            erode_mask = self.rng.random(alpha.shape) < roughness * 0.5
            alpha[erode_mask] = alpha_eroded[erode_mask]
        
        # ─────────────────────────────────────────────────────
        # 洇染扩散 (Ink Bleed)
        # 轻微膨胀 + 高斯模糊
        # ─────────────────────────────────────────────────────
        if bleed_amount > 0:
            dilate_size = max(
                self.MIN_DILATE_KERNEL, 
                int(bleed_amount * self.MAX_DILATE_KERNEL)
            )
            dilate_size = dilate_size if dilate_size % 2 == 1 else dilate_size + 1
            
            dilate_kernel = cv2.getStructuringElement(
                cv2.MORPH_ELLIPSE, (dilate_size, dilate_size)
            )
            
            # 膨胀
            alpha_dilated = cv2.dilate(alpha, dilate_kernel, iterations=1)
            
            # 高斯模糊
            blur_size = max(
                self.MIN_BLUR_SIZE, 
                int(bleed_amount * self.MAX_BLUR_SIZE)
            )
            blur_size = blur_size if blur_size % 2 == 1 else blur_size + 1
            alpha_blurred = cv2.GaussianBlur(
                alpha_dilated, (blur_size, blur_size), 0
            )
            
            # 混合：保留原始笔画核心，边缘使用模糊效果
            alpha = np.maximum(
                alpha, 
                (alpha_blurred * bleed_amount * self.BLEED_ALPHA_FACTOR).astype(np.uint8)
            )
        
        result[:, :, 3] = np.clip(alpha, 0, 255).astype(np.uint8)
        return result
    
    # ═══════════════════════════════════════════════════════════
    # 3. 积墨效果 (Ink Pooling)
    # 在笔画末端叠加更深的颜色
    # ═══════════════════════════════════════════════════════════
    
    def apply_ink_pooling(
        self, 
        image: np.ndarray,
        pooling_strength: Optional[float] = None
    ) -> np.ndarray:
        """
        模拟钢笔停顿时的积墨效果
        
        原理：
        1. 检测笔画端点（高曲率区域）
        2. 在端点处叠加更深的颜色
        
        Args:
            image: 输入图像 (RGBA)
            pooling_strength: 积墨强度 0-1
        
        Returns:
            处理后的图像
        """
        pooling_strength = pooling_strength if pooling_strength is not None else self.params.ink_pooling
        
        if pooling_strength <= 0:
            return image
        
        # 确保图像有 alpha 通道
        if len(image.shape) == 2:
            return image
        
        result = image.copy().astype(np.float32)
        
        # 提取灰度用于端点检测
        if image.shape[2] >= 3:
            gray = cv2.cvtColor(image[:, :, :3], cv2.COLOR_RGB2GRAY)
        else:
            gray = image[:, :, 0]
        
        # 使用 Laplacian 找高曲率点（笔画端点）
        # 注意：OpenCV 某些版本不支持 float32 -> CV_64F，使用 CV_32F 代替
        laplacian = cv2.Laplacian(gray.astype(np.float32), cv2.CV_32F)
        threshold = np.percentile(np.abs(laplacian), self.POOLING_PERCENTILE)
        endpoints = np.abs(laplacian) > threshold
        
        # 膨胀端点区域
        endpoints_dilated = cv2.dilate(
            endpoints.astype(np.uint8) * 255, 
            cv2.getStructuringElement(
                cv2.MORPH_ELLIPSE, 
                (self.POOLING_DILATE_SIZE, self.POOLING_DILATE_SIZE)
            ),
            iterations=self.POOLING_DILATE_ITERATIONS
        )
        
        # 在端点处加深颜色
        pooling_mask = endpoints_dilated.astype(np.float32) / 255 * pooling_strength
        
        # 降低亮度（加深颜色）
        for c in range(min(3, result.shape[2])):
            result[:, :, c] = result[:, :, c] * (1 - pooling_mask * self.POOLING_DARKEN_FACTOR)
        
        return np.clip(result, 0, 255).astype(np.uint8)
    
    # ═══════════════════════════════════════════════════════════
    # 4. 墨水流量变化 (Ink Flow Variance)
    # ═══════════════════════════════════════════════════════════
    
    def apply_ink_flow_variance(
        self, 
        image: np.ndarray,
        char_index: int
    ) -> np.ndarray:
        """
        应用墨水流量变化
        
        Args:
            image: 输入图像 (RGBA)
            char_index: 字符索引
        
        Returns:
            处理后的图像
        """
        if self.params.ink_flow_variance <= 0:
            return image
        
        if len(image.shape) < 3 or image.shape[2] < 4:
            return image
        
        result = image.copy()
        
        # 使用 Perlin Noise 生成平滑的流量变化
        ink_variance = perlin_noise_2d(
            char_index * 0.2, 0, 
            octaves=1, 
            seed=self.seed
        ) * self.params.ink_flow_variance
        
        alpha_multiplier = np.clip(
            self.params.ink_flow + ink_variance, 
            0.3, 1.0
        )
        
        result[:, :, 3] = (result[:, :, 3] * alpha_multiplier).astype(np.uint8)
        return result
    
    # ═══════════════════════════════════════════════════════════
    # 5. 笔压曲线 (Pressure Curve)
    # ═══════════════════════════════════════════════════════════
    
    def get_pressure_curve(self) -> Callable[[float], float]:
        """
        返回笔压曲线函数
        
        Returns:
            函数 f(t) -> pressure, t ∈ [0, 1] 表示笔画进度
        """
        curves = {
            'fountain': lambda t: 0.8 + 0.4 * np.sin(t * np.pi),      # 中间粗两头细
            'ballpoint': lambda t: 0.9 + 0.1 * self.rng.random(),     # 几乎均匀
            'pencil': lambda t: 0.6 + 0.4 * (1 - t),                  # 越写越轻
            'brush': lambda t: 0.5 + 0.5 * np.sin(t * np.pi) ** 0.5,  # 变化剧烈
        }
        return curves.get(self.params.pen_type, curves['ballpoint'])
    
    def _apply_pressure_curve(
        self,
        image: np.ndarray,
        char_index: int,
        total_chars: int
    ) -> np.ndarray:
        """
        应用笔压曲线调整字符透明度
        
        根据字符在文本中的位置计算笔压值，并调整图像 Alpha 通道，
        实现不同笔类型的墨水浓度变化效果。
        
        Args:
            image: 字符图像 (RGBA)
            char_index: 当前字符索引
            total_chars: 总字符数
        
        Returns:
            调整后的图像
        
        **Feature: local-cleanup, Property 2: 笔压应用正确性**
        **验证: 需求 1.5**
        """
        # 检查图像是否有 Alpha 通道
        if len(image.shape) < 3 or image.shape[2] < 4:
            return image
        
        # 获取笔压曲线函数
        pressure_curve = self.get_pressure_curve()
        
        # 计算当前字符在文本中的相对位置 (0-1)
        if total_chars > 1:
            t = char_index / (total_chars - 1)
        else:
            t = 0.5  # 单字符时使用中间值
        
        # 获取笔压值
        pressure = pressure_curve(t)
        
        # 调整 Alpha 通道
        result = image.copy()
        result[:, :, 3] = np.clip(
            result[:, :, 3] * pressure, 
            0, 255
        ).astype(np.uint8)
        
        return result
    
    # ═══════════════════════════════════════════════════════════
    # 辅助方法
    # ═══════════════════════════════════════════════════════════
    
    def _generate_random_kernel(self, size: int) -> np.ndarray:
        """生成随机形状的形态学核"""
        kernel = np.zeros((size, size), dtype=np.uint8)
        center = size // 2
        
        for i in range(size):
            for j in range(size):
                dist = np.sqrt((i - center) ** 2 + (j - center) ** 2)
                if dist < center * (0.5 + self.rng.random() * 0.5):
                    kernel[i, j] = 1
        
        return kernel
    
    # ═══════════════════════════════════════════════════════════
    # 主渲染流程
    # ═══════════════════════════════════════════════════════════
    
    def render_character(
        self, 
        char_image: np.ndarray, 
        char_index: int,
        total_chars: int = 0
    ) -> np.ndarray:
        """
        渲染单个字符，应用所有物理效果
        
        Args:
            char_image: 字符图像 (RGBA)
            char_index: 字符索引
            total_chars: 总字符数（用于性能优化决策）
        
        Returns:
            处理后的字符图像
        
        **Feature: local-cleanup, Property 2: 笔压应用正确性**
        **验证: 需求 1.1, 1.2, 1.3, 1.4, 1.5**
        """
        self._char_counter = char_index
        
        # 性能优化：预览模式或大量字符时简化效果
        simplified = self.preview_mode or total_chars > self.MAX_CHARS_FULL_EFFECTS
        
        # 1. 弹性网格变形（始终应用，这是消除印章感的关键）
        result = self.apply_elastic_distortion(char_image)
        
        # 2. 应用笔压曲线（根据 pen_type 调整 Alpha 通道）
        result = self._apply_pressure_curve(result, char_index, total_chars)
        
        if not simplified:
            # 3. 墨水洇染
            result = self.simulate_ink_bleed(result)
            
            # 4. 积墨效果
            result = self.apply_ink_pooling(result)
        
        # 5. 墨水流量变化（轻量级，始终应用）
        result = self.apply_ink_flow_variance(result, char_index)
        
        return result
    
    def render_text_to_image(
        self,
        text: str,
        font: ImageFont.FreeTypeFont,
        ink_color: Tuple[int, int, int, int],
        background: Image.Image,
        layout_params: dict
    ) -> Image.Image:
        """
        渲染完整文本到图像
        
        与前端 CanvasPreviewRenderer.calculateLayout() 保持一致的动态效果：
        1. 连续性基线噪声 (baseline noise)
        2. 动态字间距 (rhythmic spacing)
        3. 视觉疲劳 (fatigue factor)
        4. 字符旋转抖动 (rotation jitter)
        5. 字符大小变化 (scale variation)
        
        Args:
            text: 要渲染的文本
            font: 字体对象
            ink_color: 墨水颜色 (R, G, B, A)
            background: 背景图像
            layout_params: 布局参数 (margins, spacing, dynamics 等)
        
        Returns:
            渲染后的图像
        """
        self.reset_counter()
        
        result = background.copy().convert('RGBA')
        
        # 布局参数
        left_margin = layout_params.get('left_margin', 150)
        top_margin = layout_params.get('top_margin', 120)
        right_margin = layout_params.get('right_margin', 150)
        line_spacing = layout_params.get('line_spacing', 100)
        base_char_spacing = layout_params.get('word_spacing', 10)
        
        # 动态效果参数（与前端 dynamics 配置对应）
        dynamics = layout_params.get('dynamics', {})
        motion_chaos = dynamics.get('motion_chaos', 50) / 100.0  # 混乱度系数 0-1
        baseline_noise_amp = dynamics.get('baseline_noise_amp', 3)
        baseline_noise_freq = dynamics.get('baseline_noise_freq', 0.1)
        rhythm_fluctuation = dynamics.get('rhythm_fluctuation', 0.1)
        fatigue_factor = dynamics.get('fatigue_factor', 0.3)
        global_slant_angle = dynamics.get('global_slant_angle', 0)
        rotation_jitter = dynamics.get('rotation_jitter', 3)
        
        # 获取字体大小
        font_size = layout_params.get('font_size', 50)
        
        x = float(left_margin)
        y = float(top_margin + font_size)  # 与前端一致，y 从 top_margin + fontSize 开始
        line_index = 0
        global_char_index = 0
        total_chars = len(text)
        
        for char in text:
            if char == '\n':
                x = float(left_margin)
                y += line_spacing
                line_index += 1
                global_char_index += 1
                continue
            
            # ═══════════════════════════════════════════════════════════
            # 1. 连续性基线噪声 (Continuous Baseline) - 与前端一致
            # ═══════════════════════════════════════════════════════════
            baseline_noise = perlin_noise_2d(
                global_char_index * baseline_noise_freq,
                line_index * 0.5,
                octaves=1,
                seed=self.seed
            )
            y_offset = baseline_noise * baseline_noise_amp * motion_chaos
            
            # ═══════════════════════════════════════════════════════════
            # 2. 动态字间距 (Rhythmic Spacing) - 与前端一致
            # ═══════════════════════════════════════════════════════════
            rhythm_noise = perlin_noise_2d(
                global_char_index * 0.3,
                line_index * 0.2,
                octaves=1,
                seed=self.seed + 100
            )
            spacing_variance = rhythm_noise * rhythm_fluctuation * font_size * 0.5 * motion_chaos
            
            # 标点后增加间距
            prev_char = text[global_char_index - 1] if global_char_index > 0 else None
            punctuation_bonus = font_size * 0.2 if self._is_punctuation(prev_char) else 0
            
            # ═══════════════════════════════════════════════════════════
            # 3. 视觉疲劳 (Visual Fatigue) - 与前端一致
            # ═══════════════════════════════════════════════════════════
            fatigue_progress = global_char_index / max(total_chars, 1)
            fatigue_slant = fatigue_progress * fatigue_factor * 10
            fatigue_size_ratio = 1 - fatigue_progress * fatigue_factor * 0.1
            
            # ═══════════════════════════════════════════════════════════
            # 4. 字符旋转 (Rotation) - 与前端一致
            # ═══════════════════════════════════════════════════════════
            rotation_noise = perlin_noise_2d(
                global_char_index * 0.5,
                line_index + 100,
                octaves=1,
                seed=self.seed + 200
            )
            # 添加额外的随机抖动
            extra_jitter = (self.rng.random() - 0.5) * 2 * motion_chaos
            rotation_deg = (
                global_slant_angle + 
                fatigue_slant + 
                rotation_noise * rotation_jitter * motion_chaos +
                extra_jitter
            )
            rotation_rad = rotation_deg * (np.pi / 180)
            
            # ═══════════════════════════════════════════════════════════
            # 5. 字符大小变化 (Scale Variation) - 与前端一致
            # ═══════════════════════════════════════════════════════════
            scale_noise = perlin_noise_2d(
                global_char_index * 0.4,
                line_index + 300,
                octaves=1,
                seed=self.seed + 300
            )
            size_variation = scale_noise * self.params.stroke_distortion * 0.15 * motion_chaos
            char_scale_x = 1 + size_variation + (self.rng.random() - 0.5) * 0.08 * motion_chaos
            char_scale_y = 1 + size_variation * 0.7 + (self.rng.random() - 0.5) * 0.06 * motion_chaos
            char_scale_x *= fatigue_size_ratio
            char_scale_y *= fatigue_size_ratio
            
            # ═══════════════════════════════════════════════════════════
            # 渲染字符
            # ═══════════════════════════════════════════════════════════
            
            # 计算字符宽度（与前端一致：中文=fontSize, 英文=0.5*fontSize）
            char_width = self._measure_char_width(char, font_size)
            
            # 检查是否需要换行
            next_x = x + spacing_variance + punctuation_bonus
            if next_x + char_width > result.width - right_margin:
                x = float(left_margin)
                y += line_spacing
                line_index += 1
                next_x = x + spacing_variance + punctuation_bonus
            
            # 渲染基础字符
            char_img = self._render_base_character(char, font, ink_color)
            
            # 应用物理效果
            char_array = np.array(char_img)
            char_array = self.render_character(char_array, global_char_index, total_chars)
            char_img = Image.fromarray(char_array)
            
            # 应用缩放
            if abs(char_scale_x - 1) > 0.01 or abs(char_scale_y - 1) > 0.01:
                new_width = max(1, int(char_img.width * char_scale_x))
                new_height = max(1, int(char_img.height * char_scale_y))
                char_img = char_img.resize((new_width, new_height), Image.Resampling.LANCZOS)
            
            # 应用旋转
            if abs(rotation_deg) > 0.5:
                char_img = char_img.rotate(
                    -rotation_deg,  # PIL 旋转方向与 Canvas 相反
                    expand=True,
                    resample=Image.Resampling.BICUBIC
                )
            
            # 计算粘贴位置（考虑 y_offset）
            paste_x = int(next_x)
            paste_y = int(y + y_offset - char_img.height // 2)  # 居中对齐
            
            # 粘贴字符（确保不超出边界）
            if 0 <= paste_x < result.width and 0 <= paste_y < result.height:
                result.paste(char_img, (paste_x, paste_y), char_img)
            
            # 更新位置
            x = next_x + char_width + base_char_spacing + spacing_variance + punctuation_bonus
            global_char_index += 1
        
        return result
    
    def _measure_char_width(self, char: str, font_size: float) -> float:
        """
        测量字符宽度（与前端 _measureCharWidth 一致）
        
        中文字符约等于字号，英文约 0.5 倍
        """
        # 中文字符范围
        if '\u4e00' <= char <= '\u9fa5':
            return font_size
        return font_size * 0.5
    
    def _is_punctuation(self, char: Optional[str]) -> bool:
        """检查是否为标点符号（与前端 _isPunctuation 一致）"""
        if not char:
            return False
        import re
        return bool(re.match(r'[，。、；：！？,.;:!?\s]', char))
    
    def _render_base_character(
        self, 
        char: str, 
        font: ImageFont.FreeTypeFont,
        ink_color: Tuple[int, int, int, int]
    ) -> Image.Image:
        """渲染基础字符图像"""
        # 获取字符边界框
        bbox = font.getbbox(char)
        padding = 20  # 留边距用于变形
        width = bbox[2] - bbox[0] + padding * 2
        height = bbox[3] - bbox[1] + padding * 2
        
        # 创建透明背景图像
        image = Image.new('RGBA', (width, height), (0, 0, 0, 0))
        draw = ImageDraw.Draw(image)
        
        # 绘制字符
        draw.text(
            (padding - bbox[0], padding - bbox[1]), 
            char, 
            font=font, 
            fill=ink_color
        )
        
        return image
