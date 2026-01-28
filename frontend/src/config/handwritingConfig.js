/**
 * 手写模拟配置 - 统一数据源
 * 
 * 设计原则：
 * 1. 所有参数集中管理，不再散落在 data() 顶层
 * 2. 每个参数都有默认值、范围约束、物理含义注释
 * 3. 支持序列化到 localStorage 和 API
 */

// ═══════════════════════════════════════════════════════════
// 默认配置
// ═══════════════════════════════════════════════════════════

export const DEFAULT_CONFIG = {
  // 基础层
  basic: {
    text: '',
    fontSource: 'preset', // 'preset' | 'upload'
    fontPreset: '李国夫手写体.ttf',
    fontSize: 48, // px，推荐 40-60 适合 A4
    inkColor: { r: 15, g: 15, b: 35, a: 0.92 },
  },

  // 布局层
  layout: {
    pageSize: {
      width: 2481,  // A4 @300dpi
      height: 3507,
    },
    margins: {
      top: 120,      // 与后端保持一致
      bottom: 120,   // 与后端保持一致
      left: 150,     // 与后端保持一致
      right: 150,    // 与后端保持一致
    },
    lineHeightRatio: 1.8,    // 行高 = fontSize * ratio（与后端保持一致）
    charSpacingRatio: 0.1,   // 字间距 = fontSize * ratio
    wordSpacingRatio: 0.5,   // 英文词间距
    paper: {
      type: 'lined', // 'blank' | 'lined' | 'grid' | 'custom'
      lineColor: '#e0e0e0',
      noiseOpacity: 0.03,
      backgroundColor: '#fffef9',
    },
  },

  // 行为动力学层
  dynamics: {
    motionChaos: 40,           // 0-100 综合混乱度（降低以获得更自然效果）
    rhythmFluctuation: 0.5,    // 0-1 书写节奏波动（提高字间距变化）
    fatigueFactor: 0.08,       // 0-0.2 疲劳系数
    globalSlantAngle: 2,       // -20~20 度（轻微倾斜）
    baselineNoiseFreq: 0.12,   // Perlin 频率（提高波动频率）
    baselineNoiseAmp: 6,       // 基线波动幅度 px（降低以获得更自然效果）
    rotationJitter: 3,         // 字符旋转扰动 度（降低以获得更自然效果）
  },

  // 物理渲染层（与后端完全一致）
  physics: {
    penType: 'fountain',     // 'fountain' | 'ballpoint' | 'pencil' | 'brush'
    strokeDistortion: 0.3,   // 0-1 网格变形强度（与后端保持一致）
    inkFlow: 0.85,           // 0-1 墨水流量
    inkFlowVariance: 0.08,   // 0-0.5 流量波动
    inkBleed: 0.2,           // 0-1 洇染程度（与后端保持一致）
    inkPooling: 0.3,         // 0-1 积墨效果
    edgeRoughness: 0.25,     // 0-1 边缘粗糙度（与后端保持一致）
  },

  // 高级选项
  advanced: {
    seed: null,
    enableStrikethrough: false,
    strikethroughProbability: 0.005,
    lineEndForbidden: '，。、；：',
    outputFormat: 'png',
    outputDpi: 300,
  },
};

// ═══════════════════════════════════════════════════════════
// 预设配置
// ═══════════════════════════════════════════════════════════

export const PRESETS = {
  formal: {
    name: '公文模式',
    description: '低混乱度，整齐规范',
    overrides: {
      dynamics: {
        motionChaos: 15,
        rhythmFluctuation: 0.1,
        fatigueFactor: 0.01,
        globalSlantAngle: 0,
        baselineNoiseAmp: 1.5,
        rotationJitter: 0.8,
      },
      physics: {
        strokeDistortion: 0.1,
        inkFlow: 0.95,
        inkFlowVariance: 0.05,
      },
    },
  },
  casual: {
    name: '日常笔记',
    description: '自然随意，适度变化',
    overrides: {}, // 使用默认值
  },
  messy: {
    name: '草稿模式',
    description: '高混乱度，越写越乱',
    overrides: {
      dynamics: {
        motionChaos: 70,
        rhythmFluctuation: 0.6,
        fatigueFactor: 0.15,
        globalSlantAngle: 8,
        baselineNoiseAmp: 8,
        rotationJitter: 5,
      },
      physics: {
        penType: 'pencil',
        strokeDistortion: 0.5,
        inkFlow: 0.7,
        inkFlowVariance: 0.25,
        edgeRoughness: 0.4,
      },
    },
  },
};

// ═══════════════════════════════════════════════════════════
// 工具函数
// ═══════════════════════════════════════════════════════════

/**
 * 深度合并配置
 * 确保 base 中的所有字段都被保留（即使 overrides 中没有）
 */
export function mergeConfig(base, overrides) {
  const result = JSON.parse(JSON.stringify(base));
  
  function merge(target, source) {
    for (const key in source) {
      if (source[key] !== undefined && source[key] !== null) {
        if (typeof source[key] === 'object' && !Array.isArray(source[key])) {
          target[key] = target[key] || {};
          merge(target[key], source[key]);
        } else {
          target[key] = source[key];
        }
      }
    }
  }
  
  merge(result, overrides);
  return result;
}

/**
 * 应用预设
 */
export function applyPreset(presetName) {
  const preset = PRESETS[presetName];
  if (!preset) return { ...DEFAULT_CONFIG };
  return mergeConfig(DEFAULT_CONFIG, preset.overrides);
}

/**
 * 用户上传字体时的参数补偿
 * 提高变形参数以掩盖标准字体的僵硬感
 */
export function applyUploadFontCompensation(config) {
  if (config.basic.fontSource !== 'upload') return config;
  
  const compensated = JSON.parse(JSON.stringify(config));
  compensated.physics.strokeDistortion = Math.min(1, compensated.physics.strokeDistortion * 1.2);
  compensated.dynamics.motionChaos = Math.min(100, Math.round(compensated.dynamics.motionChaos * 1.2));
  compensated.dynamics.rotationJitter = Math.min(15, compensated.dynamics.rotationJitter * 1.2);
  
  return compensated;
}

// ═══════════════════════════════════════════════════════════
// 配置验证
// ═══════════════════════════════════════════════════════════

/**
 * 参数有效范围定义
 * 与后端 config.py 保持一致
 */
export const CONFIG_RANGES = {
  'basic.fontSize': { min: 12, max: 200 },
  'layout.lineHeightRatio': { min: 1.2, max: 3.0 },
  'layout.charSpacingRatio': { min: 0, max: 0.5 },
  'dynamics.motionChaos': { min: 0, max: 100 },
  'dynamics.rhythmFluctuation': { min: 0, max: 1 },
  'dynamics.fatigueFactor': { min: 0, max: 0.2 },
  'dynamics.globalSlantAngle': { min: -20, max: 20 },
  'dynamics.baselineNoiseAmp': { min: 0, max: 20 },
  'dynamics.rotationJitter': { min: 0, max: 15 },
  'physics.strokeDistortion': { min: 0, max: 1 },
  'physics.inkFlow': { min: 0.3, max: 1 },
  'physics.inkBleed': { min: 0, max: 1 },
  'physics.inkPooling': { min: 0, max: 1 },
};

/**
 * 验证配置参数，将超出范围的值限制在有效范围内
 * 
 * @param {Object} config - 待验证的配置对象
 * @returns {Object} - 验证后的配置对象（无效值被限制在有效范围内）
 */
export function validateConfig(config) {
  const validated = JSON.parse(JSON.stringify(config));
  
  for (const [path, range] of Object.entries(CONFIG_RANGES)) {
    const keys = path.split('.');
    let obj = validated;
    
    // 遍历到倒数第二层
    let valid = true;
    for (let i = 0; i < keys.length - 1; i++) {
      if (obj && typeof obj === 'object' && keys[i] in obj) {
        obj = obj[keys[i]];
      } else {
        valid = false;
        break;
      }
    }
    
    if (!valid) continue;
    
    const key = keys[keys.length - 1];
    if (obj && typeof obj === 'object' && key in obj && typeof obj[key] === 'number') {
      obj[key] = Math.max(range.min, Math.min(range.max, obj[key]));
    }
  }
  
  return validated;
}

// ═══════════════════════════════════════════════════════════
// localStorage 持久化
// ═══════════════════════════════════════════════════════════

const STORAGE_KEY = 'handwriting_config_v2';

/**
 * 保存配置到 localStorage
 */
export function saveConfig(config) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
    return true;
  } catch (e) {
    console.error('Failed to save config:', e);
    return false;
  }
}

/**
 * 从 localStorage 加载配置
 */
export function loadConfig() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return null;
    return JSON.parse(saved);
  } catch (e) {
    console.error('Failed to load config:', e);
    return null;
  }
}

/**
 * 初始化配置（优先使用已保存的，否则使用默认）
 * 加载后会验证所有参数值的有效性，无效值将被限制在有效范围内
 */
export function initConfig() {
  try {
    const saved = loadConfig();
    if (saved) {
      // 合并以确保新增字段有默认值
      const merged = mergeConfig(DEFAULT_CONFIG, saved);
      // 验证并修正无效值
      return validateConfig(merged);
    }
  } catch (e) {
    console.error('Config load failed, using defaults:', e);
  }
  return { ...DEFAULT_CONFIG };
}
