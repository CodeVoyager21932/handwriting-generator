/**
 * 手写配置模块单元测试
 * 
 * 测试内容：
 * 1. 默认配置验证
 * 2. 预设应用
 * 3. 配置合并
 * 4. localStorage 持久化
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  DEFAULT_CONFIG,
  PRESETS,
  mergeConfig,
  applyPreset,
  applyUploadFontCompensation,
  saveConfig,
  loadConfig,
  initConfig,
} from '../handwritingConfig.js';

// ═══════════════════════════════════════════════════════════
// 1. 默认配置测试
// ═══════════════════════════════════════════════════════════

describe('DEFAULT_CONFIG', () => {
  it('should have valid basic config', () => {
    expect(DEFAULT_CONFIG.basic).toBeDefined();
    expect(DEFAULT_CONFIG.basic.fontSize).toBe(48);
    expect(DEFAULT_CONFIG.basic.fontSource).toBe('preset');
    expect(DEFAULT_CONFIG.basic.inkColor).toEqual({ r: 15, g: 15, b: 35, a: 0.92 });
  });

  it('should have valid layout config', () => {
    expect(DEFAULT_CONFIG.layout).toBeDefined();
    expect(DEFAULT_CONFIG.layout.pageSize.width).toBe(2481);
    expect(DEFAULT_CONFIG.layout.pageSize.height).toBe(3507);
    expect(DEFAULT_CONFIG.layout.lineHeightRatio).toBe(2.0);
  });

  it('should have valid dynamics config', () => {
    expect(DEFAULT_CONFIG.dynamics).toBeDefined();
    expect(DEFAULT_CONFIG.dynamics.motionChaos).toBe(40);  // 优化后的默认值
    expect(DEFAULT_CONFIG.dynamics.rhythmFluctuation).toBe(0.5);
    expect(DEFAULT_CONFIG.dynamics.fatigueFactor).toBe(0.08);
    expect(DEFAULT_CONFIG.dynamics.baselineNoiseAmp).toBe(6);  // 优化后的默认值
    expect(DEFAULT_CONFIG.dynamics.rotationJitter).toBe(3);  // 优化后的默认值
  });

  it('should have valid physics config', () => {
    expect(DEFAULT_CONFIG.physics).toBeDefined();
    expect(DEFAULT_CONFIG.physics.penType).toBe('fountain');
    expect(DEFAULT_CONFIG.physics.inkFlow).toBe(0.8);
    expect(DEFAULT_CONFIG.physics.strokeDistortion).toBe(0.5);
  });
});

// ═══════════════════════════════════════════════════════════
// 2. 预设测试
// ═══════════════════════════════════════════════════════════

describe('PRESETS', () => {
  it('should have formal preset with low chaos', () => {
    expect(PRESETS.formal).toBeDefined();
    expect(PRESETS.formal.overrides.dynamics.motionChaos).toBe(15);
    expect(PRESETS.formal.overrides.dynamics.globalSlantAngle).toBe(0);
  });

  it('should have casual preset (default values)', () => {
    expect(PRESETS.casual).toBeDefined();
    expect(PRESETS.casual.overrides).toEqual({});
  });

  it('should have messy preset with high chaos', () => {
    expect(PRESETS.messy).toBeDefined();
    expect(PRESETS.messy.overrides.dynamics.motionChaos).toBe(70);
    expect(PRESETS.messy.overrides.physics.penType).toBe('pencil');
  });
});

describe('applyPreset', () => {
  it('should apply formal preset correctly', () => {
    const config = applyPreset('formal');
    
    expect(config.dynamics.motionChaos).toBe(15);
    expect(config.dynamics.rhythmFluctuation).toBe(0.1);
    expect(config.physics.strokeDistortion).toBe(0.1);
    // 未覆盖的值应保持默认
    expect(config.basic.fontSize).toBe(48);
  });

  it('should apply messy preset correctly', () => {
    const config = applyPreset('messy');
    
    expect(config.dynamics.motionChaos).toBe(70);
    expect(config.dynamics.fatigueFactor).toBe(0.15);
    expect(config.physics.penType).toBe('pencil');
  });

  it('should return default config for unknown preset', () => {
    const config = applyPreset('unknown');
    
    expect(config.dynamics.motionChaos).toBe(DEFAULT_CONFIG.dynamics.motionChaos);
  });
});

// ═══════════════════════════════════════════════════════════
// 3. 配置合并测试
// ═══════════════════════════════════════════════════════════

describe('mergeConfig', () => {
  it('should deep merge nested objects', () => {
    const base = {
      a: { b: 1, c: 2 },
      d: 3,
    };
    const overrides = {
      a: { b: 10 },
    };
    
    const result = mergeConfig(base, overrides);
    
    expect(result.a.b).toBe(10);
    expect(result.a.c).toBe(2); // 保留未覆盖的值
    expect(result.d).toBe(3);
  });

  it('should not mutate original objects', () => {
    const base = { a: { b: 1 } };
    const overrides = { a: { b: 2 } };
    
    mergeConfig(base, overrides);
    
    expect(base.a.b).toBe(1); // 原对象不变
  });

  it('should handle empty overrides', () => {
    const base = { a: 1, b: { c: 2 } };
    const result = mergeConfig(base, {});
    
    expect(result).toEqual(base);
  });
});

// ═══════════════════════════════════════════════════════════
// 4. 上传字体补偿测试
// ═══════════════════════════════════════════════════════════

describe('applyUploadFontCompensation', () => {
  it('should increase distortion for uploaded fonts', () => {
    const config = {
      basic: { fontSource: 'upload' },
      dynamics: { motionChaos: 50, rotationJitter: 5 },
      physics: { strokeDistortion: 0.5 },
    };
    
    const compensated = applyUploadFontCompensation(config);
    
    // strokeDistortion * 1.2 = 0.6
    expect(compensated.physics.strokeDistortion).toBe(0.6);
    // motionChaos * 1.2 = 60
    expect(compensated.dynamics.motionChaos).toBe(60);
    // rotationJitter * 1.2 = 6
    expect(compensated.dynamics.rotationJitter).toBe(6);
  });

  it('should not modify preset font config', () => {
    const config = {
      basic: { fontSource: 'preset' },
      dynamics: { motionChaos: 50 },
      physics: { strokeDistortion: 0.5 },
    };
    
    const result = applyUploadFontCompensation(config);
    
    expect(result).toBe(config); // 返回原对象
  });

  it('should cap values at maximum bounds', () => {
    const config = {
      basic: { fontSource: 'upload' },
      dynamics: { motionChaos: 90, rotationJitter: 13 },
      physics: { strokeDistortion: 0.9 },
    };
    
    const compensated = applyUploadFontCompensation(config);
    
    expect(compensated.dynamics.motionChaos).toBe(100); // capped
    expect(compensated.dynamics.rotationJitter).toBe(15); // capped
    expect(compensated.physics.strokeDistortion).toBe(1); // capped
  });
});

// ═══════════════════════════════════════════════════════════
// 5. localStorage 持久化测试
// ═══════════════════════════════════════════════════════════

describe('localStorage persistence', () => {
  beforeEach(() => {
    // Mock localStorage
    const store = {};
    vi.stubGlobal('localStorage', {
      getItem: vi.fn((key) => store[key] || null),
      setItem: vi.fn((key, value) => { store[key] = value; }),
      removeItem: vi.fn((key) => { delete store[key]; }),
      clear: vi.fn(() => { Object.keys(store).forEach(k => delete store[k]); }),
    });
  });

  it('should save config to localStorage', () => {
    const config = { ...DEFAULT_CONFIG, basic: { ...DEFAULT_CONFIG.basic, text: 'test' } };
    
    const result = saveConfig(config);
    
    expect(result).toBe(true);
    expect(localStorage.setItem).toHaveBeenCalled();
  });

  it('should load config from localStorage', () => {
    const savedConfig = { basic: { text: 'saved' } };
    localStorage.getItem.mockReturnValue(JSON.stringify(savedConfig));
    
    const loaded = loadConfig();
    
    expect(loaded.basic.text).toBe('saved');
  });

  it('should return null when no saved config', () => {
    localStorage.getItem.mockReturnValue(null);
    
    const loaded = loadConfig();
    
    expect(loaded).toBeNull();
  });

  it('should merge saved config with defaults in initConfig', () => {
    const partialConfig = { dynamics: { motionChaos: 80 } };
    localStorage.getItem.mockReturnValue(JSON.stringify(partialConfig));
    
    const config = initConfig();
    
    expect(config.dynamics.motionChaos).toBe(80);
    expect(config.basic.fontSize).toBe(48); // 默认值
  });
});
