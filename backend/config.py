"""
手写模拟配置模型

设计原则：
1. 与前端 handwritingConfig.js 保持一一对应
2. 使用 Pydantic 进行类型验证和默认值管理
3. 支持从旧版 API 参数迁移
"""

from pydantic import BaseModel, Field
from typing import Optional, Literal
from enum import Enum


class PenType(str, Enum):
    FOUNTAIN = "fountain"
    BALLPOINT = "ballpoint"
    PENCIL = "pencil"
    BRUSH = "brush"


class PaperType(str, Enum):
    BLANK = "blank"
    LINED = "lined"
    GRID = "grid"
    CUSTOM = "custom"


# ═══════════════════════════════════════════════════════════
# 子配置模型
# ═══════════════════════════════════════════════════════════

class InkColor(BaseModel):
    r: int = Field(default=15, ge=0, le=255)
    g: int = Field(default=15, ge=0, le=255)
    b: int = Field(default=35, ge=0, le=255)
    a: float = Field(default=0.92, ge=0, le=1)
    
    def to_rgb_tuple(self) -> tuple:
        """转换为 RGB 元组 (用于 PIL)"""
        return (self.r, self.g, self.b)
    
    def to_rgba_tuple(self) -> tuple:
        """转换为 RGBA 元组"""
        return (self.r, self.g, self.b, int(self.a * 255))


class PageSize(BaseModel):
    width: int = Field(default=2481, description="A4 @300dpi")
    height: int = Field(default=3507)


class Margins(BaseModel):
    top: int = Field(default=120)
    bottom: int = Field(default=120)
    left: int = Field(default=150)
    right: int = Field(default=150)


class PaperConfig(BaseModel):
    type: PaperType = PaperType.LINED
    line_color: str = Field(default="#e0e0e0")
    noise_opacity: float = Field(default=0.03, ge=0, le=0.1)
    background_color: str = Field(default="#fffef9")


class BasicConfig(BaseModel):
    text: str = ""
    font_source: Literal["preset", "upload"] = "preset"
    font_preset: Optional[str] = "李国夫手写体.ttf"
    font_size: float = Field(default=48.0, ge=12, le=200)
    ink_color: InkColor = Field(default_factory=InkColor)


class LayoutConfig(BaseModel):
    page_size: PageSize = Field(default_factory=PageSize)
    margins: Margins = Field(default_factory=Margins)
    line_height_ratio: float = Field(default=1.8, ge=1.2, le=3.0)
    char_spacing_ratio: float = Field(default=0.1, ge=0, le=0.5)
    word_spacing_ratio: float = Field(default=0.5, ge=0.2, le=1.0)
    paper: PaperConfig = Field(default_factory=PaperConfig)


class DynamicsConfig(BaseModel):
    """行为动力学配置 - 模拟人的运笔习惯"""
    motion_chaos: int = Field(default=40, ge=0, le=100)  # 与前端一致：40
    rhythm_fluctuation: float = Field(default=0.5, ge=0, le=1)  # 与前端一致：0.5
    fatigue_factor: float = Field(default=0.08, ge=0, le=0.2)  # 与前端一致：0.08
    global_slant_angle: float = Field(default=2.0, ge=-20, le=20)  # 与前端一致：2
    baseline_noise_freq: float = Field(default=0.12, ge=0.01, le=0.5)  # 与前端一致：0.12
    baseline_noise_amp: float = Field(default=6.0, ge=0, le=20)  # 与前端一致：6
    rotation_jitter: float = Field(default=3.0, ge=0, le=15)  # 与前端一致：3


class PhysicsConfig(BaseModel):
    """物理渲染配置 - 模拟墨水与笔触"""
    pen_type: PenType = PenType.FOUNTAIN
    stroke_distortion: float = Field(default=0.3, ge=0, le=1)
    ink_flow: float = Field(default=0.85, ge=0, le=1)
    ink_flow_variance: float = Field(default=0.08, ge=0, le=0.5)  # 减小波动避免深浅不一
    ink_bleed: float = Field(default=0.2, ge=0, le=1)
    ink_pooling: float = Field(default=0.3, ge=0, le=1)
    edge_roughness: float = Field(default=0.25, ge=0, le=1)


class AdvancedConfig(BaseModel):
    seed: Optional[int] = None
    enable_strikethrough: bool = False
    strikethrough_probability: float = Field(default=0.005, ge=0, le=0.05)
    line_end_forbidden: str = "，。、；："
    output_format: Literal["png", "pdf"] = "png"
    output_dpi: int = Field(default=300, ge=72, le=600)


# ═══════════════════════════════════════════════════════════
# 主配置类
# ═══════════════════════════════════════════════════════════

class HandwritingConfig(BaseModel):
    """手写模拟完整配置"""
    basic: BasicConfig = Field(default_factory=BasicConfig)
    layout: LayoutConfig = Field(default_factory=LayoutConfig)
    dynamics: DynamicsConfig = Field(default_factory=DynamicsConfig)
    physics: PhysicsConfig = Field(default_factory=PhysicsConfig)
    advanced: AdvancedConfig = Field(default_factory=AdvancedConfig)
    
    def apply_upload_font_compensation(self) -> "HandwritingConfig":
        """用户上传字体时的参数补偿"""
        if self.basic.font_source != "upload":
            return self
        
        # 创建副本并调整参数
        data = self.model_dump()
        data["physics"]["stroke_distortion"] = min(1.0, data["physics"]["stroke_distortion"] * 1.2)
        data["dynamics"]["motion_chaos"] = min(100, int(data["dynamics"]["motion_chaos"] * 1.2))
        data["dynamics"]["rotation_jitter"] = min(15, data["dynamics"]["rotation_jitter"] * 1.2)
        
        return HandwritingConfig(**data)
    
    def to_handright_template_params(self) -> dict:
        """
        转换为 handright 库的 Template 参数
        兼容现有渲染逻辑
        """
        font_size = int(self.basic.font_size)
        line_spacing = int(font_size * self.layout.line_height_ratio)
        word_spacing = int(font_size * self.layout.char_spacing_ratio)
        
        # 混乱度系数
        chaos = self.dynamics.motion_chaos / 100
        
        return {
            "line_spacing": line_spacing,
            "left_margin": self.layout.margins.left,
            "top_margin": self.layout.margins.top,
            "right_margin": self.layout.margins.right - word_spacing * 2,
            "bottom_margin": self.layout.margins.bottom,
            "word_spacing": word_spacing,
            
            # sigma 参数：基于新配置计算
            "line_spacing_sigma": int(self.dynamics.baseline_noise_amp * chaos),
            "font_size_sigma": int(self.dynamics.motion_chaos / 20),
            "word_spacing_sigma": int(self.dynamics.rhythm_fluctuation * 10 * chaos),
            "perturb_x_sigma": int(self.dynamics.baseline_noise_amp * chaos),
            "perturb_y_sigma": int(self.dynamics.baseline_noise_amp * chaos),
            "perturb_theta_sigma": self.dynamics.rotation_jitter * 0.02 * chaos,
            
            # 墨水参数
            "ink_depth_sigma": self.physics.ink_flow_variance * 100,
            
            # 删除线参数
            "strikethrough_probability": self.advanced.strikethrough_probability if self.advanced.enable_strikethrough else 0,
            "strikethrough_length_sigma": 2,
            "strikethrough_width_sigma": 2,
            "strikethrough_angle_sigma": 2,
            "strikethrough_width": 8,
            
            "end_chars": self.advanced.line_end_forbidden,
        }


# ═══════════════════════════════════════════════════════════
# 旧版 API 参数转换
# ═══════════════════════════════════════════════════════════

def from_legacy_params(data: dict) -> HandwritingConfig:
    """
    从旧版 API 参数创建配置
    用于向后兼容
    """
    font_size = float(data.get("font_size", 48))
    line_spacing = int(data.get("line_spacing", 200))
    
    # 反推 line_height_ratio
    line_height_ratio = line_spacing / font_size if font_size > 0 else 1.8
    
    return HandwritingConfig(
        basic=BasicConfig(
            text=data.get("text", ""),
            font_preset=data.get("font_option", "李国夫手写体.ttf"),
            font_size=font_size,
        ),
        layout=LayoutConfig(
            page_size=PageSize(
                width=int(data.get("width", 2481)),
                height=int(data.get("height", 3507)),
            ),
            margins=Margins(
                top=int(data.get("top_margin", 120)),
                bottom=int(data.get("bottom_margin", 120)),
                left=int(data.get("left_margin", 150)),
                right=int(data.get("right_margin", 150)),
            ),
            line_height_ratio=min(3.0, max(1.2, line_height_ratio)),
            char_spacing_ratio=int(data.get("word_spacing", 1)) / font_size if font_size > 0 else 0.1,
            paper=PaperConfig(
                type=PaperType.LINED if data.get("isUnderlined", "true") == "true" else PaperType.BLANK,
            ),
        ),
        dynamics=DynamicsConfig(
            motion_chaos=min(100, int(data.get("perturb_x_sigma", 3)) * 10),
            baseline_noise_amp=float(data.get("perturb_y_sigma", 4)),
            rotation_jitter=float(data.get("perturb_theta_sigma", 0.05)) * 50,
        ),
        physics=PhysicsConfig(
            ink_flow_variance=float(data.get("ink_depth_sigma", 30)) / 100,
        ),
        advanced=AdvancedConfig(
            strikethrough_probability=float(data.get("strikethrough_probability", 0.005)),
            enable_strikethrough=float(data.get("strikethrough_probability", 0)) > 0,
        ),
    )
