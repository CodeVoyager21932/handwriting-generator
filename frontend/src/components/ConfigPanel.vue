<template>
  <div class="config-panel">
    <!-- 基础设置 -->
    <section class="config-section">
      <h3>{{ $t('message.basicSettings') }}</h3>
      
      <div class="field">
        <label>{{ $t('message.fontSize') }}</label>
        <input 
          type="range" 
          v-model.number="config.basic.fontSize" 
          min="20" max="120" step="1"
        />
        <span class="value">{{ config.basic.fontSize }}px</span>
      </div>

      <div class="field">
        <label>{{ $t('message.fontPreset') }}</label>
        <select v-model="config.basic.fontPreset">
          <option v-for="font in fontList" :key="font.filename || font" :value="font.filename || font">
            {{ font.displayName || (typeof font === 'string' ? font.replace('.ttf', '') : font.filename?.replace('.ttf', '')) }}
          </option>
        </select>
      </div>

      <div class="field">
        <label>{{ $t('message.inkColor') }}</label>
        <input 
          type="color" 
          :value="inkColorHex" 
          @input="updateInkColor"
        />
        <input 
          type="range" 
          v-model.number="config.basic.inkColor.a" 
          min="0.3" max="1" step="0.05"
          :title="$t('message.inkFlow')"
        />
      </div>
    </section>

    <!-- 布局设置 -->
    <section class="config-section">
      <h3>{{ $t('message.layoutSettings') }}</h3>
      
      <!-- 页面尺寸显示和重置 -->
      <div class="field page-size-field">
        <label>{{ $t('message.pageSize') }}</label>
        <span class="page-size-info">{{ config.layout.pageSize.width }} × {{ config.layout.pageSize.height }}</span>
        <button class="btn-reset-size" @click="resetPageSize" title="重置为 A4">↺ A4</button>
      </div>
      
      <div class="field">
        <label>{{ $t('message.lineHeightRatio') }}</label>
        <input 
          type="range" 
          v-model.number="config.layout.lineHeightRatio" 
          min="1.2" max="3" step="0.1"
        />
        <span class="value">{{ config.layout.lineHeightRatio.toFixed(1) }}x</span>
      </div>

      <div class="field-group">
        <div class="field">
          <label>{{ $t('message.topMargin') }}</label>
          <input type="number" v-model.number="config.layout.margins.top" min="0" />
        </div>
        <div class="field">
          <label>{{ $t('message.bottomMargin') }}</label>
          <input type="number" v-model.number="config.layout.margins.bottom" min="0" />
        </div>
        <div class="field">
          <label>{{ $t('message.leftMargin') }}</label>
          <input type="number" v-model.number="config.layout.margins.left" min="0" />
        </div>
        <div class="field">
          <label>{{ $t('message.rightMargin') }}</label>
          <input type="number" v-model.number="config.layout.margins.right" min="0" />
        </div>
      </div>

      <div class="field">
        <label>{{ $t('message.paperType') }}</label>
        <select v-model="config.layout.paper.type">
          <option value="blank">{{ $t('message.paperBlank') }}</option>
          <option value="lined">{{ $t('message.paperLined') }}</option>
          <option value="grid">{{ $t('message.paperGrid') }}</option>
          <option value="custom">{{ $t('message.paperCustom') }}</option>
        </select>
      </div>

      <!-- 背景图片上传 -->
      <div class="field" v-if="config.layout.paper.type === 'custom'">
        <label>{{ $t('message.backgroundImage') }}</label>
        <div class="upload-area">
          <button class="upload-btn" @click="triggerBgInput">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
              <polyline points="17 8 12 3 7 8"/>
              <line x1="12" y1="3" x2="12" y2="15"/>
            </svg>
            {{ backgroundImageName || $t('message.chooseFile') }}
          </button>
          <input 
            type="file" 
            ref="bgInput" 
            @change="handleBgUpload"
            accept="image/*"
            style="display: none"
          />
          <button v-if="backgroundImageName" class="clear-btn" @click="clearBgImage" title="清除">×</button>
        </div>
      </div>

      <!-- 自动识别边距 -->
      <div class="field" v-if="config.layout.paper.type === 'custom' && backgroundImageName">
        <button class="btn-auto-detect" @click="autoDetectMargins" :disabled="isDetecting">
          {{ isDetecting ? $t('message.detecting') : $t('message.autoDetectMargins') }}
        </button>
      </div>
    </section>

    <!-- 动力学设置 -->
    <section class="config-section">
      <h3>{{ $t('message.dynamicsSettings') }}</h3>
      
      <!-- 参数说明 -->
      <DynamicsParamsInfo />
      
      <div class="field" :title="$t('message.motionChaosDesc')">
        <label>{{ $t('message.motionChaos') }}</label>
        <input 
          type="range" 
          v-model.number="config.dynamics.motionChaos" 
          min="0" max="100" step="5"
        />
        <span class="value">{{ config.dynamics.motionChaos }}%</span>
      </div>

      <div class="field" :title="$t('message.rhythmFluctuationDesc')">
        <label>{{ $t('message.rhythmFluctuation') }}</label>
        <input 
          type="range" 
          v-model.number="config.dynamics.rhythmFluctuation" 
          min="0" max="1" step="0.05"
        />
        <span class="value">{{ (config.dynamics.rhythmFluctuation * 100).toFixed(0) }}%</span>
      </div>

      <div class="field" :title="$t('message.fatigueFactorDesc')">
        <label>{{ $t('message.fatigueFactor') }}</label>
        <input 
          type="range" 
          v-model.number="config.dynamics.fatigueFactor" 
          min="0" max="0.2" step="0.01"
        />
        <span class="value">{{ (config.dynamics.fatigueFactor * 100).toFixed(0) }}%</span>
      </div>

      <div class="field" :title="$t('message.globalSlantDesc')">
        <label>{{ $t('message.globalSlant') }}</label>
        <input 
          type="range" 
          v-model.number="config.dynamics.globalSlantAngle" 
          min="-20" max="20" step="1"
        />
        <span class="value">{{ config.dynamics.globalSlantAngle }}°</span>
      </div>

      <div class="field" :title="$t('message.charSpacingDesc')">
        <label>{{ $t('message.charSpacing') }}</label>
        <input 
          type="range" 
          v-model.number="config.layout.charSpacingRatio" 
          min="0" max="0.3" step="0.02"
        />
        <span class="value">{{ (config.layout.charSpacingRatio * 100).toFixed(0) }}%</span>
      </div>

      <div class="field" :title="$t('message.baselineNoiseDesc')">
        <label>{{ $t('message.baselineNoise') }}</label>
        <input 
          type="range" 
          v-model.number="config.dynamics.baselineNoiseAmp" 
          min="0" max="20" step="1"
        />
        <span class="value">{{ config.dynamics.baselineNoiseAmp }}px</span>
      </div>

      <div class="field" :title="$t('message.rotationJitterDesc')">
        <label>{{ $t('message.rotationJitter') }}</label>
        <input 
          type="range" 
          v-model.number="config.dynamics.rotationJitter" 
          min="0" max="15" step="1"
        />
        <span class="value">{{ config.dynamics.rotationJitter }}°</span>
      </div>
    </section>

    <!-- 物理渲染设置 -->
    <section class="config-section collapsible" :class="{ expanded: showPhysics }">
      <h3 @click="showPhysics = !showPhysics">
        {{ $t('message.physicsSettings') }}
        <span class="toggle">{{ showPhysics ? '−' : '+' }}</span>
      </h3>
      
      <div v-show="showPhysics" class="section-content">
        <!-- 参数说明 -->
        <PhysicsParamsInfo />
        
        <div class="field">
          <label>{{ $t('message.penType') }}</label>
          <select v-model="config.physics.penType">
            <option value="fountain">{{ $t('message.penFountain') }}</option>
            <option value="ballpoint">{{ $t('message.penBallpoint') }}</option>
            <option value="pencil">{{ $t('message.penPencil') }}</option>
            <option value="brush">{{ $t('message.penBrush') }}</option>
          </select>
        </div>

        <div class="field" :title="$t('message.strokeDistortionDesc')">
          <label>{{ $t('message.strokeDistortion') }}</label>
          <input 
            type="range" 
            v-model.number="config.physics.strokeDistortion" 
            min="0" max="1" step="0.05"
          />
          <span class="value">{{ (config.physics.strokeDistortion * 100).toFixed(0) }}%</span>
        </div>

        <div class="field" :title="$t('message.inkFlowDesc')">
          <label>{{ $t('message.inkFlow') }}</label>
          <input 
            type="range" 
            v-model.number="config.physics.inkFlow" 
            min="0.3" max="1" step="0.05"
          />
          <span class="value">{{ (config.physics.inkFlow * 100).toFixed(0) }}%</span>
        </div>

        <div class="field" :title="$t('message.inkBleedDesc')">
          <label>{{ $t('message.inkBleed') }}</label>
          <input 
            type="range" 
            v-model.number="config.physics.inkBleed" 
            min="0" max="1" step="0.05"
          />
          <span class="value">{{ (config.physics.inkBleed * 100).toFixed(0) }}%</span>
        </div>

        <div class="field" :title="$t('message.inkPoolingDesc')">
          <label>{{ $t('message.inkPooling') }}</label>
          <input 
            type="range" 
            v-model.number="config.physics.inkPooling" 
            min="0" max="1" step="0.05"
          />
          <span class="value">{{ (config.physics.inkPooling * 100).toFixed(0) }}%</span>
        </div>
      </div>
    </section>

    <!-- 操作按钮 -->
    <div class="actions">
      <button class="btn-secondary" @click="reset">{{ $t('message.resetSettings') }}</button>
      <button class="btn-secondary" @click="exportSettings">{{ $t('message.saveSettings') }}</button>
    </div>
  </div>
</template>

<script>
import { ref, computed } from 'vue';
import { useHandwritingConfig } from '@/composables/useHandwritingConfig';
import PhysicsParamsInfo from './PhysicsParamsInfo.vue';
import DynamicsParamsInfo from './DynamicsParamsInfo.vue';
import axios from 'axios';

export default {
  name: 'ConfigPanel',
  
  components: {
    PhysicsParamsInfo,
    DynamicsParamsInfo,
  },
  
  props: {
    fontList: {
      type: Array,
      default: () => []
    }
  },

  emits: ['background-change'],

  setup(props, { emit }) {
    const { config, reset, exportConfig, setBackgroundImage } = useHandwritingConfig();
    
    const showPhysics = ref(true);  // 默认展开物理渲染设置
    const bgInput = ref(null);
    const backgroundImageName = ref('');
    const backgroundImageFile = ref(null);
    const isDetecting = ref(false);

    // 墨水颜色转 hex
    const inkColorHex = computed(() => {
      const { r, g, b } = config.basic.inkColor;
      return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
    });

    function updateInkColor(e) {
      const hex = e.target.value;
      config.basic.inkColor.r = parseInt(hex.slice(1, 3), 16);
      config.basic.inkColor.g = parseInt(hex.slice(3, 5), 16);
      config.basic.inkColor.b = parseInt(hex.slice(5, 7), 16);
    }

    function exportSettings() {
      const json = exportConfig();
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'handwriting-config.json';
      a.click();
      URL.revokeObjectURL(url);
    }

    // 背景图片上传
    function triggerBgInput() {
      bgInput.value?.click();
    }

    function handleBgUpload(e) {
      const file = e.target.files[0];
      if (!file) return;
      
      backgroundImageName.value = file.name;
      backgroundImageFile.value = file;
      
      // 读取图片尺寸，但不自动更新页面大小（避免竖版图片导致文字竖排）
      // 用户可以通过"自动识别边距"来获取正确的参数
      const img = new Image();
      img.onload = () => {
        // 只有当图片是合理的纸张比例时才更新尺寸
        // 横版或接近 A4 比例 (宽高比 > 0.5)
        const aspectRatio = img.width / img.height;
        if (aspectRatio > 0.5) {
          config.layout.pageSize.width = img.width;
          config.layout.pageSize.height = img.height;
        }
        // 否则保持默认 A4 尺寸，让图片自适应
        URL.revokeObjectURL(img.src);
      };
      img.src = URL.createObjectURL(file);
      
      setBackgroundImage(file);
      emit('background-change', file);
    }

    function clearBgImage() {
      backgroundImageName.value = '';
      backgroundImageFile.value = null;
      config.layout.paper.type = 'lined';
      setBackgroundImage(null);
      emit('background-change', null);
    }

    // 自动识别边距
    async function autoDetectMargins() {
      if (!backgroundImageFile.value) return;
      
      isDetecting.value = true;
      try {
        const formData = new FormData();
        formData.append('file', backgroundImageFile.value);
        
        const response = await axios.post('/api/imagefileprocess', formData, {
          headers: { 'Content-Type': 'multipart/form-data' }
        });
        
        const { marginLeft, marginRight, marginTop, marginBottom, lineSpacing } = response.data;
        config.layout.margins.left = marginLeft;
        config.layout.margins.right = marginRight;
        config.layout.margins.top = marginTop;
        config.layout.margins.bottom = marginBottom;
        
        // 根据行间距计算行高比例
        if (lineSpacing && config.basic.fontSize) {
          config.layout.lineHeightRatio = lineSpacing / config.basic.fontSize;
        }
      } catch (error) {
        console.error('Auto detect failed:', error);
        alert(error.response?.data?.error || '识别失败');
      } finally {
        isDetecting.value = false;
      }
    }

    // 重置页面尺寸为 A4
    function resetPageSize() {
      config.layout.pageSize.width = 2481;  // A4 @300dpi
      config.layout.pageSize.height = 3507;
    }

    return {
      config,
      showPhysics,
      inkColorHex,
      updateInkColor,
      reset,
      exportSettings,
      bgInput,
      backgroundImageName,
      triggerBgInput,
      handleBgUpload,
      clearBgImage,
      autoDetectMargins,
      isDetecting,
      resetPageSize,
    };
  }
};
</script>

<style scoped>
.config-panel {
  padding: 16px;
  background: #fafafa;
  overflow-y: auto;
}

.config-section {
  margin-bottom: 20px;
  padding: 12px;
  background: white;
  border-radius: 6px;
  border: 1px solid #eee;
}

.config-section h3 {
  margin: 0 0 12px 0;
  font-size: 14px;
  font-weight: 600;
  color: #333;
}

.collapsible h3 {
  cursor: pointer;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.toggle {
  font-size: 18px;
  color: #666;
}

.field {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}

.field:last-child {
  margin-bottom: 0;
}

.field label {
  min-width: 80px;
  font-size: 13px;
  color: #555;
}

.field input[type="range"] {
  flex: 1;
  height: 4px;
  -webkit-appearance: none;
  background: #e0e0e0;
  border-radius: 2px;
}

.field input[type="range"]::-webkit-slider-thumb {
  -webkit-appearance: none;
  width: 16px;
  height: 16px;
  background: #007bff;
  border-radius: 50%;
  cursor: pointer;
}

.field input[type="number"] {
  width: 70px;
  padding: 6px 8px;
  border: 1px solid #ddd;
  border-radius: 4px;
  font-size: 13px;
}

.field select {
  flex: 1;
  padding: 6px 8px;
  border: 1px solid #ddd;
  border-radius: 4px;
  font-size: 13px;
  background: white;
}

.field .value {
  min-width: 50px;
  font-size: 12px;
  color: #666;
  text-align: right;
}

.field-group {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}

.field-group .field {
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
}

.field-group .field input {
  width: 100%;
}

.actions {
  display: flex;
  gap: 8px;
  margin-top: 16px;
}

.btn-secondary {
  flex: 1;
  padding: 8px 12px;
  border: 1px solid #ddd;
  border-radius: 6px;
  background: white;
  cursor: pointer;
  font-size: 13px;
  transition: all 0.2s;
}

.btn-secondary:hover {
  background: #f5f5f5;
  border-color: #ccc;
}

/* 背景图片上传 */
.upload-area {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 1;
}

.upload-btn {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  background: #f5f5f5;
  border: 1px dashed #ccc;
  border-radius: 4px;
  font-size: 12px;
  color: #666;
  cursor: pointer;
  transition: all 0.2s;
  max-width: 180px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.upload-btn:hover {
  background: #eee;
  border-color: #999;
}

.clear-btn {
  width: 24px;
  height: 24px;
  padding: 0;
  border: none;
  border-radius: 50%;
  background: #ff4d4f;
  color: white;
  font-size: 14px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
}

.clear-btn:hover {
  background: #ff7875;
}

.btn-auto-detect {
  width: 100%;
  padding: 8px 12px;
  background: #e6f7ff;
  border: 1px solid #91d5ff;
  border-radius: 4px;
  color: #1890ff;
  font-size: 13px;
  cursor: pointer;
  transition: all 0.2s;
}

.btn-auto-detect:hover:not(:disabled) {
  background: #bae7ff;
}

.btn-auto-detect:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

/* 页面尺寸 */
.page-size-field {
  flex-wrap: wrap;
}

.page-size-info {
  font-size: 12px;
  color: #666;
  flex: 1;
}

.btn-reset-size {
  padding: 4px 8px;
  background: #f0f0f0;
  border: 1px solid #ddd;
  border-radius: 4px;
  font-size: 11px;
  color: #666;
  cursor: pointer;
  transition: all 0.2s;
}

.btn-reset-size:hover {
  background: #e0e0e0;
  color: #333;
}
</style>
