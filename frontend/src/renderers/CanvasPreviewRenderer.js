/**
 * Canvas 实时预览渲染器
 * 
 * 使用 Simplex Noise 实现流畅自然的笔迹预览
 * 替代原有的 Math.random() 锯齿效果
 * 
 * 性能目标: < 16ms (60fps)
 */

// ═══════════════════════════════════════════════════════════
// 性能常量
// ═══════════════════════════════════════════════════════════

/** 最大预览字符数（超过此数量使用简化渲染） */
const MAX_PREVIEW_CHARS = 500;

/** 纸张纹理点密度系数 */
const TEXTURE_DENSITY = 0.005;

/** 缓存的布局结果有效期（ms） */
const LAYOUT_CACHE_TTL = 100;

/** 字体 API 基础路径 */
const FONT_API_BASE = '/api/fonts';

/** 字体名称映射表：文件名 -> 内部 Font Family Name */
const fontFamilyMap = new Map();

/** 已加载字体的缓存（避免重复加载） */
const loadedFonts = new Map();

/** 正在加载中的字体 Promise（防止重复请求） */
const loadingFonts = new Map();

/**
 * 初始化字体映射表（从后端获取字体信息）
 */
async function initFontFamilyMap() {
  if (fontFamilyMap.size > 0) return; // 已初始化
  
  try {
    const response = await fetch('/api/fonts_info');
    if (!response.ok) {
      console.warn('[CanvasPreviewRenderer] Failed to fetch font info');
      return;
    }
    
    const fontsInfo = await response.json();
    for (const fontInfo of fontsInfo) {
      fontFamilyMap.set(fontInfo.filename, fontInfo.family);
    }
    console.log('[CanvasPreviewRenderer] Font family map initialized:', fontFamilyMap);
  } catch (error) {
    console.warn('[CanvasPreviewRenderer] Failed to init font family map:', error);
  }
}

// 简化版 Simplex Noise 实现（避免额外依赖）
class SimplexNoise {
  constructor(seed = Math.random()) {
    this.p = new Uint8Array(256);
    this.perm = new Uint8Array(512);
    
    // 初始化排列表
    for (let i = 0; i < 256; i++) {
      this.p[i] = i;
    }
    
    // Fisher-Yates 洗牌
    let n = 256;
    let random = this._seededRandom(seed);
    while (n > 1) {
      const k = Math.floor(random() * n);
      n--;
      [this.p[n], this.p[k]] = [this.p[k], this.p[n]];
    }
    
    // 复制排列表
    for (let i = 0; i < 512; i++) {
      this.perm[i] = this.p[i & 255];
    }
  }

  _seededRandom(seed) {
    return function() {
      seed = (seed * 9301 + 49297) % 233280;
      return seed / 233280;
    };
  }

  noise2D(x, y) {
    // 简化的 2D Perlin Noise
    const X = Math.floor(x) & 255;
    const Y = Math.floor(y) & 255;
    
    x -= Math.floor(x);
    y -= Math.floor(y);
    
    const u = this._fade(x);
    const v = this._fade(y);
    
    const A = this.perm[X] + Y;
    const B = this.perm[X + 1] + Y;
    
    return this._lerp(v,
      this._lerp(u, this._grad(this.perm[A], x, y), this._grad(this.perm[B], x - 1, y)),
      this._lerp(u, this._grad(this.perm[A + 1], x, y - 1), this._grad(this.perm[B + 1], x - 1, y - 1))
    );
  }

  _fade(t) {
    return t * t * t * (t * (t * 6 - 15) + 10);
  }

  _lerp(t, a, b) {
    return a + t * (b - a);
  }

  _grad(hash, x, y) {
    const h = hash & 3;
    const u = h < 2 ? x : y;
    const v = h < 2 ? y : x;
    return ((h & 1) ? -u : u) + ((h & 2) ? -v : v);
  }
}


/**
 * 加载手写字体到浏览器
 * @param {string} fontName - 字体文件名（如 '李国夫手写体.ttf'）
 * @returns {Promise<string>} - 返回可用于 Canvas 的字体名称
 */
async function loadHandwritingFont(fontName) {
  // 确保字体映射表已初始化
  await initFontFamilyMap();
  
  // 检查缓存
  if (loadedFonts.has(fontName)) {
    return loadedFonts.get(fontName);
  }
  
  // 检查是否正在加载中（防止重复请求）
  if (loadingFonts.has(fontName)) {
    return loadingFonts.get(fontName);
  }
  
  // 从映射表获取真实的 Font Family Name
  const cssFontName = fontFamilyMap.get(fontName) || fontName.replace('.ttf', '');
  
  // 创建加载 Promise 并缓存
  const loadPromise = (async () => {
    try {
      // 从后端 API 加载字体
      const fontUrl = `${FONT_API_BASE}/${encodeURIComponent(fontName)}`;
      console.log(`[CanvasPreviewRenderer] Loading font: ${fontName} (family: ${cssFontName})`);
      const response = await fetch(fontUrl);
      
      if (!response.ok) {
        throw new Error(`Failed to load font: ${response.status}`);
      }
      
      const fontData = await response.arrayBuffer();
      console.log(`[CanvasPreviewRenderer] Font data loaded: ${fontData.byteLength} bytes`);
      
      // 使用 FontFace API 注册字体
      // 使用真实的 Font Family Name
      const fontFace = new FontFace(cssFontName, fontData);
      await fontFace.load();
      document.fonts.add(fontFace);
      
      // 验证字体是否真的加载成功
      const loaded = document.fonts.check(`16px "${cssFontName}"`);
      console.log(`[CanvasPreviewRenderer] Font registered: ${cssFontName}, available: ${loaded}`);
      
      // 缓存已加载的字体
      loadedFonts.set(fontName, cssFontName);
      
      return cssFontName;
    } catch (error) {
      console.error(`[CanvasPreviewRenderer] Failed to load font ${fontName}:`, error);
      // 返回 null 表示加载失败，渲染时会使用备用字体
      return null;
    } finally {
      // 加载完成后移除 loading 状态
      loadingFonts.delete(fontName);
    }
  })();
  
  loadingFonts.set(fontName, loadPromise);
  return loadPromise;
}

/**
 * Canvas 预览渲染器
 */
export class CanvasPreviewRenderer {
  constructor(canvas, config) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false }); // 禁用 alpha 提升性能
    this.config = config;
    this.noise = new SimplexNoise(config.advanced?.seed || Math.random());
    this.fontLoaded = false;
    this.loadedFontName = null; // 当前已加载的字体名称（内部 Font Family Name）
    this.loadedFontFile = null; // 当前已加载的字体文件名（如 "华阳手写体.ttf"）
    this._fontLoadVersion = 0;  // 字体加载版本号，用于处理快速切换
    this._onFontLoaded = null;  // 字体加载完成回调
    
    // 布局缓存
    this._layoutCache = null;
    this._layoutCacheKey = null;
    this._layoutCacheTime = 0;
    
    // 自动加载配置中的字体
    this._loadConfiguredFont();
  }
  
  /**
   * 设置字体加载完成回调
   */
  onFontLoaded(callback) {
    this._onFontLoaded = callback;
  }
  
  /**
   * 加载配置中指定的字体
   */
  async _loadConfiguredFont() {
    const fontPreset = this.config.basic?.fontPreset;
    if (fontPreset && fontPreset.endsWith('.ttf')) {
      // 记录当前加载版本
      const currentVersion = ++this._fontLoadVersion;
      
      // 标记字体正在加载中
      this.fontLoaded = false;
      
      const fontName = await loadHandwritingFont(fontPreset);
      
      // 检查版本号，如果已经有新的加载请求，忽略这次结果
      if (currentVersion !== this._fontLoadVersion) {
        return;
      }
      
      if (fontName) {
        this.loadedFontName = fontName;
        this.loadedFontFile = fontPreset;  // 记录字体文件名
        this.fontLoaded = true;
        console.log(`[CanvasPreviewRenderer] Font ready: ${fontName} (${fontPreset})`);
        // 触发回调
        if (this._onFontLoaded) {
          this._onFontLoaded();
        }
      } else {
        // 加载失败，使用备用字体
        this.fontLoaded = true;
        this.loadedFontName = null;
        this.loadedFontFile = null;
      }
    }
  }

  /**
   * 更新配置
   */
  setConfig(config) {
    const oldFontPreset = this.config.basic?.fontPreset;
    this.config = config;
    
    if (config.advanced?.seed !== undefined) {
      this.noise = new SimplexNoise(config.advanced.seed);
    }
    
    // 如果字体变化，重新加载
    if (config.basic?.fontPreset !== oldFontPreset) {
      this._loadConfiguredFont();
    }
    
    // 清除布局缓存
    this._layoutCache = null;
  }
  
  /**
   * 确保字体已加载（供外部调用）
   * @returns {Promise<boolean>} - 字体是否加载成功
   */
  async ensureFontLoaded() {
    const fontPreset = this.config.basic?.fontPreset;
    
    // 如果没有指定字体，或者不是 TTF 文件，直接返回
    if (!fontPreset || !fontPreset.endsWith('.ttf')) {
      return false;
    }
    
    // 如果当前加载的字体文件就是需要的字体，直接返回
    if (this.fontLoaded && this.loadedFontFile === fontPreset) {
      return true;
    }
    
    // 否则，等待字体加载完成
    const fontName = await loadHandwritingFont(fontPreset);
    if (fontName) {
      this.loadedFontName = fontName;
      this.loadedFontFile = fontPreset;
      this.fontLoaded = true;
      return true;
    }
    
    return false;
  }
  
  /**
   * 生成布局缓存 key
   */
  _getLayoutCacheKey() {
    const { basic, layout, dynamics } = this.config;
    return `${basic.text}_${basic.fontSize}_${layout.lineHeightRatio}_${dynamics.motionChaos}`;
  }

  /**
   * 计算每个字符的布局
   */
  calculateLayout(text) {
    const { basic, layout, dynamics, physics } = this.config;
    const layouts = [];
    
    const fontSize = basic.fontSize;
    const lineHeight = fontSize * layout.lineHeightRatio;
    const baseCharSpacing = fontSize * layout.charSpacingRatio;
    
    // 混乱度系数 (0-1)
    const chaosMultiplier = dynamics.motionChaos / 100;
    
    // 缩放因子（Canvas 尺寸 vs 实际页面尺寸）
    const scaleX = this.canvas.width / layout.pageSize.width;
    const scaleY = this.canvas.height / layout.pageSize.height;
    const scale = Math.min(scaleX, scaleY);
    
    let x = layout.margins.left;
    let y = layout.margins.top + fontSize;
    let lineIndex = 0;
    let globalCharIndex = 0;

    for (const char of text) {
      if (char === '\n') {
        x = layout.margins.left;
        y += lineHeight;
        lineIndex++;
        globalCharIndex++;
        continue;
      }

      // 1. 连续性基线 (Continuous Baseline)
      const baselineNoise = this.noise.noise2D(
        globalCharIndex * dynamics.baselineNoiseFreq,
        lineIndex * 0.5
      );
      const yOffset = baselineNoise * dynamics.baselineNoiseAmp * chaosMultiplier;

      // 2. 动态字间距 (Rhythmic Spacing) - 增强效果
      const rhythmNoise = this.noise.noise2D(
        globalCharIndex * 0.3,
        lineIndex * 0.2
      );
      const spacingVariance = rhythmNoise * dynamics.rhythmFluctuation * fontSize * 0.5 * chaosMultiplier;
      
      // 标点后增加间距
      const prevChar = text[globalCharIndex - 1];
      const punctuationBonus = this._isPunctuation(prevChar) ? fontSize * 0.2 : 0;

      // 3. 视觉疲劳 (Visual Fatigue)
      const fatigueProgress = globalCharIndex / Math.max(text.length, 1);
      const fatigueSlant = fatigueProgress * dynamics.fatigueFactor * 10;
      const fatigueSizeRatio = 1 - fatigueProgress * dynamics.fatigueFactor * 0.1;

      // 4. 字符旋转 - 增强效果
      const rotationNoise = this.noise.noise2D(
        globalCharIndex * 0.5,
        lineIndex + 100
      );
      // 添加额外的随机抖动
      const extraJitter = (Math.random() - 0.5) * 2 * chaosMultiplier;
      const rotation = 
        dynamics.globalSlantAngle + 
        fatigueSlant + 
        rotationNoise * dynamics.rotationJitter * chaosMultiplier +
        extraJitter;

      // 5. 墨水透明度变化（与后端逻辑保持一致）
      const inkNoise = this.noise.noise2D(globalCharIndex * 0.2, lineIndex + 200);
      // 使用 basic.inkColor.a 作为基础透明度
      const baseAlpha = basic.inkColor.a || 0.92;
      // 墨水流量变化：inkFlow ± (noise * inkFlowVariance)
      const inkVariance = inkNoise * physics.inkFlowVariance;
      const alphaMultiplier = Math.max(0.3, Math.min(1.0, physics.inkFlow + inkVariance));
      const alpha = baseAlpha * alphaMultiplier;

      // 6. 字符大小变化 - 增强效果
      const scaleNoise = this.noise.noise2D(globalCharIndex * 0.4, lineIndex + 300);
      const sizeVariation = scaleNoise * physics.strokeDistortion * 0.15 * chaosMultiplier;
      const charScaleX = 1 + sizeVariation + (Math.random() - 0.5) * 0.08 * chaosMultiplier;
      const charScaleY = 1 + sizeVariation * 0.7 + (Math.random() - 0.5) * 0.06 * chaosMultiplier;

      layouts.push({
        char,
        x: (x + spacingVariance + punctuationBonus) * scale,
        y: (y + yOffset) * scale,
        rotation: rotation * (Math.PI / 180),
        scaleX: charScaleX * fatigueSizeRatio,
        scaleY: charScaleY * fatigueSizeRatio,
        alpha: Math.max(0.3, Math.min(1, alpha)),
        fontSize: fontSize * scale * fatigueSizeRatio,
      });

      // 更新位置
      const charWidth = this._measureCharWidth(char, fontSize);
      x += charWidth + baseCharSpacing + spacingVariance + punctuationBonus;

      // 换行检测
      if (x > layout.pageSize.width - layout.margins.right) {
        x = layout.margins.left;
        y += lineHeight;
        lineIndex++;
      }
      
      globalCharIndex++;
    }

    return layouts;
  }

  /**
   * 设置背景图片
   * @param {string|null} imageData - Base64 图片数据
   */
  setBackgroundImage(imageData) {
    if (imageData) {
      this._bgImage = new Image();
      this._bgImage.src = imageData;
    } else {
      this._bgImage = null;
    }
    // 清除布局缓存
    this._layoutCache = null;
  }

  /**
   * 应用简化版弹性变形
   * 使用 Canvas transform 实现倾斜效果
   * 
   * @param {CanvasRenderingContext2D} ctx - Canvas 上下文
   * @param {number} charIndex - 字符索引
   * @param {number} strength - 变形强度 (0-1)
   */
  _applySimpleDistortion(ctx, charIndex, strength) {
    if (strength <= 0) return;
    
    // 使用字符索引生成伪随机值（确保相同字符索引产生相同变形）
    const seed = charIndex * 12345;
    const random = (offset) => {
      const x = Math.sin(seed + offset) * 10000;
      return x - Math.floor(x);
    };
    
    // 计算倾斜量（基于 strength 参数）
    const skewX = (random(1) - 0.5) * strength * 0.1;
    const skewY = (random(2) - 0.5) * strength * 0.05;
    
    // 应用变换矩阵：transform(a, b, c, d, e, f)
    // a=水平缩放, b=垂直倾斜, c=水平倾斜, d=垂直缩放, e=水平移动, f=垂直移动
    ctx.transform(1, skewY, skewX, 1, 0, 0);
  }

  /**
   * 渲染到 Canvas
   * @returns {number} 渲染耗时 (ms)
   */
  render() {
    const startTime = performance.now();
    const { ctx, canvas, config } = this;
    const { basic, layout, physics } = config;

    // 清空画布
    ctx.fillStyle = layout.paper.backgroundColor;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // 绘制背景图片（如果有）
    if (this._bgImage && this._bgImage.complete && layout.paper.type === 'custom') {
      ctx.drawImage(this._bgImage, 0, 0, canvas.width, canvas.height);
    } else {
      // 绘制纸张纹理（简化版）
      this._drawPaperTexture();

      // 绘制横线
      if (layout.paper.type === 'lined') {
        this._drawLines();
      }
    }

    // 计算布局（带缓存）
    const text = basic.text || '';
    if (!text) return performance.now() - startTime;
    
    const layouts = this._getCachedLayout(text);

    // 设置字体（优先使用已加载的手写字体）
    const fontName = this.loadedFontName || basic.fontPreset?.replace('.ttf', '') || 'sans-serif';
    const baseFontSize = layouts[0]?.fontSize || basic.fontSize;
    // 手写字体优先，系统字体作为 fallback
    ctx.font = `${baseFontSize}px "${fontName}", "SimSun", "Microsoft YaHei", sans-serif`;
    ctx.textBaseline = 'middle';
    
    // 预计算颜色字符串
    const { r, g, b } = basic.inkColor;
    const baseColor = `rgba(${r}, ${g}, ${b}, `;
    
    // 是否启用洇染效果（性能开关）
    const enableBleed = physics.inkBleed > 0.1 && layouts.length < 200;
    
    // 是否启用弹性变形（字符数 <= 200 时启用，需求 8.3）
    const enableDistortion = layouts.length <= 200;
    // eslint-disable-next-line no-unused-vars
    const totalChars = layouts.length;
    
    // 批量渲染字符
    for (let charIndex = 0; charIndex < layouts.length; charIndex++) {
      const charLayout = layouts[charIndex];
      ctx.save();
      
      // 仅在字号变化时更新字体
      if (Math.abs(charLayout.fontSize - baseFontSize) > 1) {
        ctx.font = `${charLayout.fontSize}px "${fontName}", "SimSun", "Microsoft YaHei", sans-serif`;
      }
      
      // 应用变换
      ctx.translate(charLayout.x, charLayout.y);
      ctx.rotate(charLayout.rotation);
      ctx.scale(charLayout.scaleX, charLayout.scaleY);
      
      // 应用简化版弹性变形（仅当字符数 <= 200 时，需求 8.1, 8.3）
      if (enableDistortion) {
        this._applySimpleDistortion(ctx, charIndex, physics.strokeDistortion);
      }
      
      // 设置颜色
      ctx.fillStyle = baseColor + charLayout.alpha + ')';
      
      // 绘制字符
      ctx.fillText(charLayout.char, 0, 0);
      
      // 简化的边缘模糊 (仅在字符较少时启用)
      if (enableBleed) {
        ctx.globalAlpha = physics.inkBleed * 0.15;
        ctx.filter = `blur(${physics.inkBleed * 1.5}px)`;
        ctx.fillText(charLayout.char, 0, 0);
        ctx.filter = 'none';
        ctx.globalAlpha = 1;
      }
      
      ctx.restore();
    }
    
    return performance.now() - startTime;
  }
  
  /**
   * 获取缓存的布局（避免重复计算）
   */
  _getCachedLayout(text) {
    const cacheKey = this._getLayoutCacheKey();
    const now = Date.now();
    
    if (
      this._layoutCache &&
      this._layoutCacheKey === cacheKey &&
      now - this._layoutCacheTime < LAYOUT_CACHE_TTL
    ) {
      return this._layoutCache;
    }
    
    // 长文本截断预览
    const previewText = text.length > MAX_PREVIEW_CHARS 
      ? text.slice(0, MAX_PREVIEW_CHARS) + '...' 
      : text;
    
    this._layoutCache = this.calculateLayout(previewText);
    this._layoutCacheKey = cacheKey;
    this._layoutCacheTime = now;
    
    return this._layoutCache;
  }

  _isPunctuation(char) {
    if (!char) return false;
    return /[，。、；：！？,.;:!?\s]/.test(char);
  }

  _measureCharWidth(char, fontSize) {
    // 中文字符约等于字号，英文约 0.5 倍
    return /[\u4e00-\u9fa5]/.test(char) ? fontSize : fontSize * 0.5;
  }

  _drawPaperTexture() {
    const { ctx, canvas, config } = this;
    const opacity = config.layout.paper.noiseOpacity;
    
    if (opacity <= 0) return;
    
    // 性能优化：限制最大点数，使用更大的点
    const maxDots = 2000;
    const dotCount = Math.min(maxDots, Math.floor(canvas.width * canvas.height * TEXTURE_DENSITY));
    ctx.fillStyle = `rgba(0, 0, 0, ${opacity * 3})`;
    
    // 批量绘制（减少状态切换）
    ctx.beginPath();
    for (let i = 0; i < dotCount; i++) {
      const x = Math.random() * canvas.width;
      const y = Math.random() * canvas.height;
      ctx.rect(x, y, 1, 1);
    }
    ctx.fill();
  }

  _drawLines() {
    const { ctx, canvas, config } = this;
    const { layout, basic } = config;
    
    const scale = Math.min(
      canvas.width / layout.pageSize.width,
      canvas.height / layout.pageSize.height
    );
    
    const lineHeight = basic.fontSize * layout.lineHeightRatio * scale;
    const marginTop = layout.margins.top * scale;
    const marginBottom = layout.margins.bottom * scale;
    const marginLeft = layout.margins.left * scale;
    const marginRight = layout.margins.right * scale;
    
    ctx.strokeStyle = layout.paper.lineColor;
    ctx.lineWidth = 1;
    
    let y = marginTop + lineHeight;
    while (y < canvas.height - marginBottom) {
      ctx.beginPath();
      ctx.moveTo(marginLeft, y);
      ctx.lineTo(canvas.width - marginRight, y);
      ctx.stroke();
      y += lineHeight;
    }
  }
}

export default CanvasPreviewRenderer;
