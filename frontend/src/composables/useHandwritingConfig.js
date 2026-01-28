/**
 * 手写配置 Composable
 * 
 * 用途：
 * 1. 统一管理配置的响应式状态和持久化
 * 2. 提供配置的读写、重置、预设切换等功能
 * 3. 自动保存配置变化到 localStorage
 */

import { reactive, watch, toRaw, ref } from 'vue';
import { 
  DEFAULT_CONFIG, 
  PRESETS,
  mergeConfig,
  applyPreset,
  applyUploadFontCompensation,
  saveConfig,
  // eslint-disable-next-line no-unused-vars
  loadConfig,
  initConfig 
} from '@/config/handwritingConfig';

// 单例：全局配置状态
let configInstance = null;

// 背景图片存储（使用 ref 以便触发响应式更新）
const backgroundImageRef = ref(null);

/**
 * 使用手写配置
 * @returns {Object} 配置对象和操作方法
 */
export function useHandwritingConfig() {
  // 单例模式，确保全局只有一份配置
  if (!configInstance) {
    configInstance = createConfigInstance();
  }
  return configInstance;
}

function createConfigInstance() {
  // 初始化响应式配置
  const config = reactive(initConfig());
  
  // 自动保存：监听整个配置对象的深层变化
  // 这一行代码替代了原来的 27 个 watcher
  let saveTimeout = null;
  watch(
    () => config,
    () => {
      // 防抖：避免频繁写入 localStorage
      clearTimeout(saveTimeout);
      saveTimeout = setTimeout(() => {
        saveConfig(toRaw(config));
      }, 500);
    },
    { deep: true }
  );

  // ═══════════════════════════════════════════════════════════
  // 公开方法
  // ═══════════════════════════════════════════════════════════

  /**
   * 重置为默认配置
   */
  function reset() {
    Object.assign(config, JSON.parse(JSON.stringify(DEFAULT_CONFIG)));
  }

  /**
   * 应用预设
   * @param {string} presetName - 预设名称: 'formal' | 'casual' | 'messy'
   */
  function applyPresetConfig(presetName) {
    const presetConfig = applyPreset(presetName);
    Object.assign(config, presetConfig);
  }

  /**
   * 导出配置为 JSON（用于保存预设）
   */
  function exportConfig() {
    return JSON.stringify(toRaw(config), null, 2);
  }

  /**
   * 导入配置
   * @param {string|Object} data - JSON 字符串或配置对象
   */
  function importConfig(data) {
    try {
      const imported = typeof data === 'string' ? JSON.parse(data) : data;
      const merged = mergeConfig(DEFAULT_CONFIG, imported);
      Object.assign(config, merged);
      return true;
    } catch (e) {
      console.error('Failed to import config:', e);
      return false;
    }
  }

  /**
   * 获取用于 API 请求的配置（应用字体补偿等）
   */
  function getApiConfig() {
    let apiConfig = toRaw(config);
    apiConfig = applyUploadFontCompensation(apiConfig);
    return apiConfig;
  }

  /**
   * 转换为新版 API 格式 (snake_case)
   * 用于 /api/v2/generate 端点
   */
  function toApiFormat() {
    const c = getApiConfig();
    return {
      basic: {
        text: c.basic.text,
        font_source: c.basic.fontSource,
        font_preset: c.basic.fontPreset,
        font_size: c.basic.fontSize,
        ink_color: {
          r: c.basic.inkColor.r,
          g: c.basic.inkColor.g,
          b: c.basic.inkColor.b,
          a: c.basic.inkColor.a,
        },
      },
      layout: {
        page_size: {
          width: c.layout.pageSize.width,
          height: c.layout.pageSize.height,
        },
        margins: {
          top: c.layout.margins.top,
          bottom: c.layout.margins.bottom,
          left: c.layout.margins.left,
          right: c.layout.margins.right,
        },
        line_height_ratio: c.layout.lineHeightRatio,
        char_spacing_ratio: c.layout.charSpacingRatio,
        word_spacing_ratio: c.layout.wordSpacingRatio,
        paper: {
          type: c.layout.paper.type,
          line_color: c.layout.paper.lineColor,
          noise_opacity: c.layout.paper.noiseOpacity,
          background_color: c.layout.paper.backgroundColor,
        },
      },
      dynamics: {
        motion_chaos: c.dynamics.motionChaos,
        rhythm_fluctuation: c.dynamics.rhythmFluctuation,
        fatigue_factor: c.dynamics.fatigueFactor,
        global_slant_angle: c.dynamics.globalSlantAngle,
        baseline_noise_freq: c.dynamics.baselineNoiseFreq,
        baseline_noise_amp: c.dynamics.baselineNoiseAmp,
        rotation_jitter: c.dynamics.rotationJitter,
      },
      physics: {
        pen_type: c.physics.penType,
        stroke_distortion: c.physics.strokeDistortion,
        ink_flow: c.physics.inkFlow,
        ink_flow_variance: c.physics.inkFlowVariance,
        ink_bleed: c.physics.inkBleed,
        ink_pooling: c.physics.inkPooling,
        edge_roughness: c.physics.edgeRoughness,
      },
      advanced: {
        seed: c.advanced.seed,
        enable_strikethrough: c.advanced.enableStrikethrough,
        strikethrough_probability: c.advanced.strikethroughProbability,
        line_end_forbidden: c.advanced.lineEndForbidden,
        output_format: c.advanced.outputFormat,
        output_dpi: c.advanced.outputDpi,
      },
    };
  }



  /**
   * 设置背景图片
   * @param {File|null} file - 图片文件
   */
  function setBackgroundImage(file) {
    if (file) {
      const reader = new FileReader();
      reader.onload = (e) => {
        backgroundImageRef.value = e.target.result;
      };
      reader.readAsDataURL(file);
    } else {
      backgroundImageRef.value = null;
    }
  }

  /**
   * 获取背景图片数据（响应式）
   * @returns {Ref<string|null>} - Base64 图片数据的 ref
   */
  function getBackgroundImage() {
    return backgroundImageRef;
  }

  return {
    config,
    presets: PRESETS,
    reset,
    applyPreset: applyPresetConfig,
    exportConfig,
    importConfig,
    getApiConfig,
    toApiFormat,
    setBackgroundImage,
    getBackgroundImage,
  };
}
