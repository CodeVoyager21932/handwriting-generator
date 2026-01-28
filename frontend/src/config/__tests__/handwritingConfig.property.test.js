/**
 * 手写配置模块属性测试
 * 
 * 使用 fast-check 进行属性测试
 * **Feature: local-cleanup, Property 3: 配置验证边界约束**
 * **Feature: local-cleanup, Property 4: 配置加载优先级**
 * **验证: 需求 7.4, 10.1, 10.2, 10.3**
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import * as fc from 'fast-check';
import {
  DEFAULT_CONFIG,
  mergeConfig,
  initConfig,
  validateConfig,
  CONFIG_RANGES,
} from '../handwritingConfig.js';

// ═══════════════════════════════════════════════════════════
// Property 4: 配置加载优先级
// ═══════════════════════════════════════════════════════════

describe('Property 4: 配置加载优先级', () => {
  /**
   * **Feature: local-cleanup, Property 4: 配置加载优先级**
   * **验证: 需求 7.4**
   * 
   * *对于任意* localStorage 中存在的配置值，initConfig 函数应优先使用保存的值而非默认值：
   * `initConfig().field === savedConfig.field`（当 savedConfig.field 存在时）
   */
  
  // 辅助函数：将 -0 转换为 +0
  const normalizeZero = (v) => v === 0 ? 0 : v;
  
  // 生成有效的 dynamics 配置
  // 注意：使用 Math.fround 确保浮点数在 32 位范围内，并确保值严格在有效范围内
  // 使用 map(normalizeZero) 避免 -0 vs +0 问题
  const dynamicsConfigArb = fc.record({
    motionChaos: fc.integer({ min: 0, max: 100 }),
    rhythmFluctuation: fc.float({ min: 0, max: 1, noNaN: true }).map(normalizeZero),
    fatigueFactor: fc.float({ min: 0, max: Math.fround(0.19), noNaN: true }).map(normalizeZero), // 略小于 0.2 避免边界问题
    globalSlantAngle: fc.float({ min: -20, max: 20, noNaN: true }).map(normalizeZero),
    baselineNoiseFreq: fc.float({ min: Math.fround(0.01), max: Math.fround(0.5), noNaN: true }).map(normalizeZero),
    baselineNoiseAmp: fc.float({ min: 0, max: 20, noNaN: true }).map(normalizeZero),
    rotationJitter: fc.float({ min: 0, max: 15, noNaN: true }).map(normalizeZero),
  });

  // 生成有效的 physics 配置
  const physicsConfigArb = fc.record({
    penType: fc.constantFrom('fountain', 'ballpoint', 'pencil', 'brush'),
    strokeDistortion: fc.float({ min: 0, max: 1, noNaN: true }),
    inkFlow: fc.float({ min: Math.fround(0.3), max: 1, noNaN: true }),
    inkFlowVariance: fc.float({ min: 0, max: Math.fround(0.5), noNaN: true }),
    inkBleed: fc.float({ min: 0, max: 1, noNaN: true }),
    inkPooling: fc.float({ min: 0, max: 1, noNaN: true }),
    edgeRoughness: fc.float({ min: 0, max: 1, noNaN: true }),
  });

  // 生成有效的 basic 配置
  const basicConfigArb = fc.record({
    text: fc.string(),
    fontSource: fc.constantFrom('preset', 'upload'),
    fontPreset: fc.string(),
    fontSize: fc.integer({ min: 20, max: 120 }),
    inkColor: fc.record({
      r: fc.integer({ min: 0, max: 255 }),
      g: fc.integer({ min: 0, max: 255 }),
      b: fc.integer({ min: 0, max: 255 }),
      a: fc.float({ min: 0, max: 1, noNaN: true }),
    }),
  });

  beforeEach(() => {
    // Mock localStorage
    const store = {};
    vi.stubGlobal('localStorage', {
      getItem: vi.fn((key) => store[key] || null),
      setItem: vi.fn((key, value) => { store[key] = value; }),
      removeItem: vi.fn((key) => { delete store[key]; }),
      clear: vi.fn(() => { Object.keys(store).forEach(k => delete store[k]); }),
      _store: store,
    });
  });

  it('should prioritize saved dynamics config over defaults', () => {
    fc.assert(
      fc.property(dynamicsConfigArb, (savedDynamics) => {
        // 设置 localStorage 中的保存配置
        const savedConfig = { dynamics: savedDynamics };
        localStorage.getItem.mockReturnValue(JSON.stringify(savedConfig));
        
        // 调用 initConfig
        const config = initConfig();
        
        // 验证：保存的值应优先于默认值（使用 toEqual 避免 -0 vs +0 问题）
        expect(config.dynamics.motionChaos).toEqual(savedDynamics.motionChaos);
        expect(config.dynamics.rhythmFluctuation).toEqual(savedDynamics.rhythmFluctuation);
        expect(config.dynamics.fatigueFactor).toEqual(savedDynamics.fatigueFactor);
        expect(config.dynamics.globalSlantAngle).toEqual(savedDynamics.globalSlantAngle);
        expect(config.dynamics.baselineNoiseFreq).toEqual(savedDynamics.baselineNoiseFreq);
        expect(config.dynamics.baselineNoiseAmp).toEqual(savedDynamics.baselineNoiseAmp);
        expect(config.dynamics.rotationJitter).toEqual(savedDynamics.rotationJitter);
      }),
      { numRuns: 100 }
    );
  });

  it('should prioritize saved physics config over defaults', () => {
    fc.assert(
      fc.property(physicsConfigArb, (savedPhysics) => {
        // 设置 localStorage 中的保存配置
        const savedConfig = { physics: savedPhysics };
        localStorage.getItem.mockReturnValue(JSON.stringify(savedConfig));
        
        // 调用 initConfig
        const config = initConfig();
        
        // 验证：保存的值应优先于默认值
        expect(config.physics.penType).toBe(savedPhysics.penType);
        expect(config.physics.strokeDistortion).toBe(savedPhysics.strokeDistortion);
        expect(config.physics.inkFlow).toBe(savedPhysics.inkFlow);
        expect(config.physics.inkFlowVariance).toBe(savedPhysics.inkFlowVariance);
        expect(config.physics.inkBleed).toBe(savedPhysics.inkBleed);
        expect(config.physics.inkPooling).toBe(savedPhysics.inkPooling);
        expect(config.physics.edgeRoughness).toBe(savedPhysics.edgeRoughness);
      }),
      { numRuns: 100 }
    );
  });

  it('should prioritize saved basic config over defaults', () => {
    fc.assert(
      fc.property(basicConfigArb, (savedBasic) => {
        // 设置 localStorage 中的保存配置
        const savedConfig = { basic: savedBasic };
        localStorage.getItem.mockReturnValue(JSON.stringify(savedConfig));
        
        // 调用 initConfig
        const config = initConfig();
        
        // 验证：保存的值应优先于默认值
        expect(config.basic.text).toBe(savedBasic.text);
        expect(config.basic.fontSource).toBe(savedBasic.fontSource);
        expect(config.basic.fontPreset).toBe(savedBasic.fontPreset);
        expect(config.basic.fontSize).toBe(savedBasic.fontSize);
        expect(config.basic.inkColor.r).toBe(savedBasic.inkColor.r);
        expect(config.basic.inkColor.g).toBe(savedBasic.inkColor.g);
        expect(config.basic.inkColor.b).toBe(savedBasic.inkColor.b);
        expect(config.basic.inkColor.a).toBe(savedBasic.inkColor.a);
      }),
      { numRuns: 100 }
    );
  });

  it('should use defaults when no saved config exists', () => {
    // 设置 localStorage 返回 null
    localStorage.getItem.mockReturnValue(null);
    
    // 调用 initConfig
    const config = initConfig();
    
    // 验证：应使用默认值
    expect(config.dynamics.motionChaos).toBe(DEFAULT_CONFIG.dynamics.motionChaos);
    expect(config.dynamics.baselineNoiseAmp).toBe(DEFAULT_CONFIG.dynamics.baselineNoiseAmp);
    expect(config.dynamics.rotationJitter).toBe(DEFAULT_CONFIG.dynamics.rotationJitter);
  });

  it('should merge partial saved config with defaults', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 100 }),
        fc.float({ min: 0, max: 20, noNaN: true }),
        (motionChaos, baselineNoiseAmp) => {
          // 只保存部分配置
          const partialConfig = {
            dynamics: { motionChaos, baselineNoiseAmp }
          };
          localStorage.getItem.mockReturnValue(JSON.stringify(partialConfig));
          
          // 调用 initConfig
          const config = initConfig();
          
          // 验证：保存的值应优先
          expect(config.dynamics.motionChaos).toBe(motionChaos);
          expect(config.dynamics.baselineNoiseAmp).toBe(baselineNoiseAmp);
          
          // 验证：未保存的值应使用默认值
          expect(config.dynamics.fatigueFactor).toBe(DEFAULT_CONFIG.dynamics.fatigueFactor);
          expect(config.basic.fontSize).toBe(DEFAULT_CONFIG.basic.fontSize);
        }
      ),
      { numRuns: 100 }
    );
  });
});


// ═══════════════════════════════════════════════════════════
// Property 3: 配置验证边界约束
// ═══════════════════════════════════════════════════════════

describe('Property 3: 配置验证边界约束', () => {
  /**
   * **Feature: local-cleanup, Property 3: 配置验证边界约束**
   * **验证: 需求 10.1, 10.2, 10.3**
   * 
   * *对于任意* 超出有效范围的配置值，validateConfig 函数应将其限制在有效范围内：
   * - 若 value < min，则 result = min
   * - 若 value > max，则 result = max
   * - 若 min <= value <= max，则 result = value
   */

  // 生成任意数值（包括超出范围的值）
  // 使用 map 将 -0 转换为 +0，避免 JavaScript 中 -0 vs +0 的特殊行为
  const anyNumberArb = fc.float({ min: -1000, max: 1000, noNaN: true }).map(v => v === 0 ? 0 : v);

  it('should clamp values below minimum to minimum', () => {
    fc.assert(
      fc.property(anyNumberArb, (value) => {
        // 测试 basic.fontSize (min: 20, max: 120)
        const config = JSON.parse(JSON.stringify(DEFAULT_CONFIG));
        config.basic.fontSize = value;
        
        const validated = validateConfig(config);
        const range = CONFIG_RANGES['basic.fontSize'];
        
        if (value < range.min) {
          expect(validated.basic.fontSize).toBe(range.min);
        } else if (value > range.max) {
          expect(validated.basic.fontSize).toBe(range.max);
        } else {
          expect(validated.basic.fontSize).toBe(value);
        }
      }),
      { numRuns: 100 }
    );
  });

  it('should clamp dynamics.motionChaos to valid range', () => {
    fc.assert(
      fc.property(anyNumberArb, (value) => {
        const config = JSON.parse(JSON.stringify(DEFAULT_CONFIG));
        config.dynamics.motionChaos = value;
        
        const validated = validateConfig(config);
        const range = CONFIG_RANGES['dynamics.motionChaos'];
        
        if (value < range.min) {
          expect(validated.dynamics.motionChaos).toBe(range.min);
        } else if (value > range.max) {
          expect(validated.dynamics.motionChaos).toBe(range.max);
        } else {
          expect(validated.dynamics.motionChaos).toBe(value);
        }
      }),
      { numRuns: 100 }
    );
  });

  it('should clamp dynamics.baselineNoiseAmp to valid range', () => {
    fc.assert(
      fc.property(anyNumberArb, (value) => {
        const config = JSON.parse(JSON.stringify(DEFAULT_CONFIG));
        config.dynamics.baselineNoiseAmp = value;
        
        const validated = validateConfig(config);
        const range = CONFIG_RANGES['dynamics.baselineNoiseAmp'];
        
        // 使用 + 运算符将 -0 转换为 +0，避免 Object.is 比较问题
        const normalizedValue = +validated.dynamics.baselineNoiseAmp;
        const normalizedInput = +value;
        
        if (normalizedInput < range.min) {
          expect(normalizedValue).toBe(range.min);
        } else if (normalizedInput > range.max) {
          expect(normalizedValue).toBe(range.max);
        } else {
          expect(normalizedValue).toBe(normalizedInput);
        }
      }),
      { numRuns: 100 }
    );
  });

  it('should clamp dynamics.rotationJitter to valid range', () => {
    fc.assert(
      fc.property(anyNumberArb, (value) => {
        const config = JSON.parse(JSON.stringify(DEFAULT_CONFIG));
        config.dynamics.rotationJitter = value;
        
        const validated = validateConfig(config);
        const range = CONFIG_RANGES['dynamics.rotationJitter'];
        
        if (value < range.min) {
          expect(validated.dynamics.rotationJitter).toBe(range.min);
        } else if (value > range.max) {
          expect(validated.dynamics.rotationJitter).toBe(range.max);
        } else {
          expect(validated.dynamics.rotationJitter).toBe(value);
        }
      }),
      { numRuns: 100 }
    );
  });

  it('should clamp physics.inkFlow to valid range', () => {
    fc.assert(
      fc.property(anyNumberArb, (value) => {
        const config = JSON.parse(JSON.stringify(DEFAULT_CONFIG));
        config.physics.inkFlow = value;
        
        const validated = validateConfig(config);
        const range = CONFIG_RANGES['physics.inkFlow'];
        
        if (value < range.min) {
          expect(validated.physics.inkFlow).toBe(range.min);
        } else if (value > range.max) {
          expect(validated.physics.inkFlow).toBe(range.max);
        } else {
          expect(validated.physics.inkFlow).toBe(value);
        }
      }),
      { numRuns: 100 }
    );
  });

  it('should clamp layout.charSpacingRatio to valid range', () => {
    fc.assert(
      fc.property(anyNumberArb, (value) => {
        const config = JSON.parse(JSON.stringify(DEFAULT_CONFIG));
        config.layout.charSpacingRatio = value;
        
        const validated = validateConfig(config);
        const range = CONFIG_RANGES['layout.charSpacingRatio'];
        
        // 使用 + 运算符将 -0 转换为 +0，避免 Object.is 比较问题
        const normalizedValue = +validated.layout.charSpacingRatio;
        const normalizedInput = +value;
        
        if (normalizedInput < range.min) {
          expect(normalizedValue).toBe(range.min);
        } else if (normalizedInput > range.max) {
          expect(normalizedValue).toBe(range.max);
        } else {
          expect(normalizedValue).toBe(normalizedInput);
        }
      }),
      { numRuns: 100 }
    );
  });

  it('should validate all CONFIG_RANGES parameters correctly', () => {
    // 对每个定义的范围进行测试
    for (const [path, range] of Object.entries(CONFIG_RANGES)) {
      fc.assert(
        fc.property(anyNumberArb, (value) => {
          const config = JSON.parse(JSON.stringify(DEFAULT_CONFIG));
          const keys = path.split('.');
          
          // 设置值
          let obj = config;
          for (let i = 0; i < keys.length - 1; i++) {
            obj = obj[keys[i]];
          }
          obj[keys[keys.length - 1]] = value;
          
          // 验证
          const validated = validateConfig(config);
          
          // 获取验证后的值
          let validatedObj = validated;
          for (let i = 0; i < keys.length - 1; i++) {
            validatedObj = validatedObj[keys[i]];
          }
          const validatedValue = +validatedObj[keys[keys.length - 1]];
          
          // 使用 + 运算符将 -0 转换为 +0，避免 Object.is 比较问题
          const normalizedInput = +value;
          
          // 检查边界约束
          if (normalizedInput < range.min) {
            expect(validatedValue).toBe(range.min);
          } else if (normalizedInput > range.max) {
            expect(validatedValue).toBe(range.max);
          } else {
            expect(validatedValue).toBe(normalizedInput);
          }
        }),
        { numRuns: 50 }
      );
    }
  });

  it('should preserve valid values unchanged', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 20, max: 120 }),
        fc.integer({ min: 0, max: 100 }),
        fc.float({ min: 0, max: 20, noNaN: true }),
        fc.float({ min: Math.fround(0.3), max: 1, noNaN: true }),
        (fontSize, motionChaos, baselineNoiseAmp, inkFlow) => {
          const config = JSON.parse(JSON.stringify(DEFAULT_CONFIG));
          config.basic.fontSize = fontSize;
          config.dynamics.motionChaos = motionChaos;
          config.dynamics.baselineNoiseAmp = baselineNoiseAmp;
          config.physics.inkFlow = inkFlow;
          
          const validated = validateConfig(config);
          
          // 有效值应保持不变（使用 toEqual 避免 -0 vs +0 问题）
          expect(validated.basic.fontSize).toEqual(fontSize);
          expect(validated.dynamics.motionChaos).toEqual(motionChaos);
          expect(validated.dynamics.baselineNoiseAmp).toEqual(baselineNoiseAmp);
          expect(validated.physics.inkFlow).toEqual(inkFlow);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should handle missing nested properties gracefully', () => {
    // 测试缺少嵌套属性时不会崩溃
    const partialConfig = {
      basic: { fontSize: 50 },
      // 缺少 dynamics, physics, layout 等
    };
    
    // 不应抛出异常
    expect(() => validateConfig(partialConfig)).not.toThrow();
    
    const validated = validateConfig(partialConfig);
    expect(validated.basic.fontSize).toBe(50);
  });
});
