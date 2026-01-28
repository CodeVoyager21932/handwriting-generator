<template>
  <div class="home-new">
    <!-- 顶部工具栏 - Notion 风格 -->
    <header class="toolbar">
      <div class="toolbar-left">
        <h1>{{ $t('message.appTitle') }}</h1>
        <span class="subtitle">{{ $t('message.appSubtitle') }}</span>
      </div>
      <div class="toolbar-actions">
        <!-- 预设选择器 -->
        <div class="preset-selector">
          <button 
            v-for="preset in presetOptions" 
            :key="preset.key"
            :class="['preset-btn', { active: currentPreset === preset.key }]"
            @click="applyPreset(preset.key)"
            :title="preset.desc"
          >
            {{ preset.label }}
          </button>
        </div>
        
        <div class="action-divider"></div>
        
        <button class="btn-secondary" @click="generatePreview" :disabled="isGenerating">
          {{ isGenerating ? $t('message.generating') : $t('message.preview') }}
        </button>
        <button class="btn-primary" @click="generateExport" :disabled="isGenerating">
          {{ $t('message.exportPng') }}
        </button>
        <button class="btn-ghost" @click="generatePdf" :disabled="isGenerating">
          {{ $t('message.exportPdf') }}
        </button>
        
        <!-- 语言切换 -->
        <button class="btn-icon" @click="toggleLocale" :title="currentLocale === 'cn' ? 'English' : '中文'">
          {{ currentLocale === 'cn' ? 'EN' : '中' }}
        </button>
        
      </div>
    </header>

    <main class="main-content">
      <!-- 左侧：文本输入 + 配置面板 -->
      <aside class="sidebar">
        <!-- 文本输入区 -->
        <section class="panel text-panel">
          <div class="panel-header">
            <h2>{{ $t('message.inputText') }}</h2>
            <div class="char-count">{{ config?.basic?.text?.length || 0 }} 字</div>
          </div>
          <textarea 
            v-model="config.basic.text"
            :placeholder="$t('message.textPlaceholder')"
            rows="10"
            class="text-input"
          ></textarea>
          
          <div class="file-upload">
            <button class="upload-btn" @click="triggerFileInput">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                <polyline points="17 8 12 3 7 8"/>
                <line x1="12" y1="3" x2="12" y2="15"/>
              </svg>
              {{ $t('message.uploadDocument') }}
            </button>
            <input 
              type="file" 
              ref="fileInput" 
              @change="handleFileUpload"
              accept=".txt,.docx,.pdf"
              style="display: none"
            />
            <span v-if="uploadedFileName" class="file-name">{{ uploadedFileName }}</span>
          </div>
        </section>

        <!-- 配置面板 -->
        <ConfigPanel :fontList="fontList" />
      </aside>

      <!-- 右侧：Canvas 预览 -->
      <section class="preview-section">
        <div class="preview-header">
          <h2>{{ $t('message.preview') }}</h2>
          <div class="preview-actions">
            <button class="btn-icon-sm" @click="zoomOut" title="缩小">−</button>
            <span class="zoom-level">{{ Math.round(zoomLevel * 100) }}%</span>
            <button class="btn-icon-sm" @click="zoomIn" title="放大">+</button>
            <button class="btn-icon-sm" @click="resetZoom" title="重置">⟲</button>
          </div>
        </div>
        <CanvasPreview :zoom="zoomLevel" />
      </section>
    </main>

    <!-- 底部状态栏 -->
    <footer class="status-bar">
      <div class="status-left">
        <span class="status-item">
          {{ $t('message.projectAddress') }}: 
          <a href="https://github.com/CodeVoyager21932/shouxieti" target="_blank">GitHub</a>
        </span>
      </div>
      <div class="status-right">
        <span class="status-hint">{{ $t('message.freeprompt') }}</span>
      </div>
    </footer>

    <!-- Toast 消息 -->
    <transition name="toast">
      <div v-if="message" class="toast" :class="messageType">
        <span class="toast-icon">
          {{ messageType === 'success' ? '✓' : messageType === 'error' ? '✕' : 'ℹ' }}
        </span>
        {{ message }}
      </div>
    </transition>
  </div>
</template>

<script>
import { ref, computed, onMounted } from 'vue';
import { useI18n } from 'vue-i18n';
import { useHandwritingConfig } from '@/composables/useHandwritingConfig';
// eslint-disable-next-line no-unused-vars
import { PRESETS } from '@/config/handwritingConfig';
import ConfigPanel from '@/components/ConfigPanel.vue';
import CanvasPreview from '@/components/CanvasPreview.vue';
import axios from 'axios';

export default {
  name: 'HomeViewNew',
  
  components: {
    ConfigPanel,
    CanvasPreview,
  },

  setup() {
    const { locale } = useI18n();
    const { config, applyPreset: applyConfigPreset, toApiFormat } = useHandwritingConfig();
    
    const fontList = ref([]);
    const isGenerating = ref(false);
    const message = ref('');
    const messageType = ref('info');
    const uploadedFileName = ref('');
    const fileInput = ref(null);
    const currentPreset = ref('casual');
    const zoomLevel = ref(0.5);
    
    const currentLocale = computed(() => locale.value);
    
    // 预设选项
    const presetOptions = computed(() => [
      { key: 'formal', label: locale.value === 'cn' ? '公文' : 'Formal', desc: locale.value === 'cn' ? '整洁专业' : 'Clean and professional' },
      { key: 'casual', label: locale.value === 'cn' ? '日常' : 'Casual', desc: locale.value === 'cn' ? '自然随意' : 'Natural daily notes' },
      { key: 'messy', label: locale.value === 'cn' ? '草稿' : 'Messy', desc: locale.value === 'cn' ? '快速潦草' : 'Quick draft style' },
    ]);

    // 切换语言
    function toggleLocale() {
      locale.value = locale.value === 'cn' ? 'en' : 'cn';
    }

    // 应用预设
    function applyPreset(presetKey) {
      currentPreset.value = presetKey;
      applyConfigPreset(presetKey);
      showMessage(locale.value === 'cn' ? `已应用「${presetOptions.value.find(p => p.key === presetKey)?.label}」预设` : `Applied "${presetKey}" preset`, 'success');
    }

    // 缩放控制
    function zoomIn() {
      zoomLevel.value = Math.min(2, zoomLevel.value + 0.1);
    }
    
    function zoomOut() {
      zoomLevel.value = Math.max(0.2, zoomLevel.value - 0.1);
    }
    
    function resetZoom() {
      zoomLevel.value = 0.5;
    }

    // 加载字体列表
    async function loadFonts() {
      try {
        const response = await axios.get('/api/fonts_info');
        fontList.value = response.data;
      } catch (error) {
        console.error('Failed to load fonts:', error);
      }
    }

    // 生成预览（前端本地渲染，不调用后端）
    function generatePreview() {
      if (!config.basic.text) {
        showMessage(locale.value === 'cn' ? '请输入文本' : 'Please enter text', 'error');
        return;
      }
      // 预览由 CanvasPreview 组件自动响应 config 变化进行渲染
      // 不显示提示，因为预览是自动更新的
      // showMessage(locale.value === 'cn' ? '预览已更新' : 'Preview updated', 'success');
    }

    // 导出 PNG
    async function generateExport() {
      await generate(false);
    }

    // 导出 PDF
    async function generatePdf() {
      await generate(true);
    }

    // 通用生成函数（仅用于导出，不用于预览）
    async function generate(pdf) {
      if (!config.basic.text) {
        showMessage(locale.value === 'cn' ? '请输入文本' : 'Please enter text', 'error');
        return;
      }

      isGenerating.value = true;
      showMessage(locale.value === 'cn' ? '正在生成...' : 'Generating...', 'info');

      try {
        // 获取新版 API 格式的配置
        const apiConfig = toApiFormat();
        
        // 设置输出格式
        if (pdf) {
          apiConfig.advanced.output_format = 'pdf';
        } else {
          apiConfig.advanced.output_format = 'png';
        }

        // 调用新版 API（导出模式）
        const response = await axios.post('/api/v2/generate', apiConfig, {
          headers: { 'Content-Type': 'application/json' },
          responseType: 'blob',
        });

        const contentType = response.headers['content-type'] || '';
        
        // 导出模式：下载文件
        const url = URL.createObjectURL(response.data);
        const link = document.createElement('a');
        link.href = url;
        
        // 根据内容类型确定文件名
        if (contentType.includes('application/pdf')) {
          link.download = 'handwriting.pdf';
        } else {
          link.download = 'handwriting.png';
        }
        
        link.click();
        URL.revokeObjectURL(url);
        
        // 更明确的成功提示
        const fileName = pdf ? 'handwriting.pdf' : 'handwriting.png';
        showMessage(
          locale.value === 'cn' 
            ? `✓ ${fileName} 已下载到浏览器默认下载文件夹` 
            : `✓ ${fileName} downloaded to your default download folder`, 
          'success'
        );
      } catch (error) {
        console.error('Generate failed:', error);
        // 处理不同类型的错误
        let errorMessage = locale.value === 'cn' ? '生成失败，请重试' : 'Generation failed, please retry';
        
        if (error.response) {
          // 尝试从 blob 响应中解析 JSON 错误信息
          if (error.response.data instanceof Blob) {
            try {
              const text = await error.response.data.text();
              const json = JSON.parse(text);
              if (json.message) {
                errorMessage = json.message;
              }
            } catch {
              // 无法解析 JSON，使用默认错误消息
            }
          }
          
          // 根据状态码设置默认错误消息
          if (error.response.status === 429) {
            errorMessage = locale.value === 'cn' ? 'CPU 负载过高，请稍后重试' : 'CPU usage too high, please retry later';
          } else if (error.response.status === 401) {
            errorMessage = locale.value === 'cn' ? '请先登录' : 'Please login first';
          } else if (error.response.status === 400) {
            errorMessage = locale.value === 'cn' ? '配置无效，请检查参数' : 'Invalid config, please check parameters';
          }
        }
        showMessage(errorMessage, 'error');
      } finally {
        isGenerating.value = false;
      }
    }

    // 文件上传
    function triggerFileInput() {
      fileInput.value?.click();
    }

    async function handleFileUpload(event) {
      const file = event.target.files[0];
      if (!file) return;

      uploadedFileName.value = file.name;
      
      const formData = new FormData();
      formData.append('file', file);

      try {
        const response = await axios.post('/api/textfileprocess', formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        config.basic.text = response.data.text;
        showMessage(locale.value === 'cn' ? '文件已导入' : 'File imported', 'success');
      } catch (error) {
        console.error('File upload failed:', error);
        showMessage(locale.value === 'cn' ? '文件导入失败' : 'File import failed', 'error');
      }
    }

    function showMessage(msg, type = 'info') {
      message.value = msg;
      messageType.value = type;
      setTimeout(() => { message.value = ''; }, 3000);
    }

    onMounted(() => {
      loadFonts();
    });

    return {
      config,
      fontList,
      isGenerating,
      message,
      messageType,
      uploadedFileName,
      fileInput,
      currentPreset,
      currentLocale,
      presetOptions,
      zoomLevel,
      toggleLocale,
      applyPreset,
      zoomIn,
      zoomOut,
      resetZoom,
      generatePreview,
      generateExport,
      generatePdf,
      triggerFileInput,
      handleFileUpload,
    };
  }
};
</script>

<style scoped>
/* ═══════════════════════════════════════════════════════════
   Notion/Vercel 风格设计系统
   ═══════════════════════════════════════════════════════════ */

.home-new {
  /* CSS 变量定义在组件根元素上 */
  --color-bg: #ffffff;
  --color-bg-secondary: #f7f7f7;
  --color-border: #e5e5e5;
  --color-text: #1a1a1a;
  --color-text-secondary: #6b6b6b;
  --color-primary: #0070f3;
  --color-primary-hover: #0060df;
  --color-success: #0cce6b;
  --color-error: #e00;
  --radius-sm: 4px;
  --radius-md: 8px;
  --radius-lg: 12px;
  --shadow-sm: 0 1px 2px rgba(0,0,0,0.04);
  --shadow-md: 0 4px 12px rgba(0,0,0,0.08);
  --transition: 0.15s ease;
  
  /* 覆盖父级样式 */
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  min-height: 100vh;
  background: var(--color-bg-secondary);
  display: flex;
  flex-direction: column;
  text-align: left;
  z-index: 1000;
}

/* ═══════════════════════════════════════════════════════════
   工具栏
   ═══════════════════════════════════════════════════════════ */

.toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 20px;
  background: var(--color-bg);
  border-bottom: 1px solid var(--color-border);
  position: sticky;
  top: 0;
  z-index: 100;
}

.toolbar-left {
  display: flex;
  align-items: baseline;
  gap: 12px;
}

.toolbar h1 {
  font-size: 16px;
  font-weight: 600;
  margin: 0;
  color: var(--color-text);
}

.subtitle {
  font-size: 13px;
  color: var(--color-text-secondary);
}

.toolbar-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

/* 预设选择器 */
.preset-selector {
  display: flex;
  background: var(--color-bg-secondary);
  border-radius: var(--radius-md);
  padding: 2px;
}

.preset-btn {
  padding: 6px 12px;
  background: transparent;
  border: none;
  border-radius: var(--radius-sm);
  font-size: 13px;
  color: var(--color-text-secondary);
  cursor: pointer;
  transition: all var(--transition);
}

.preset-btn:hover {
  color: var(--color-text);
}

.preset-btn.active {
  background: var(--color-bg);
  color: var(--color-text);
  box-shadow: var(--shadow-sm);
}

.action-divider {
  width: 1px;
  height: 24px;
  background: var(--color-border);
  margin: 0 8px;
}

/* 按钮样式 */
.btn-primary {
  padding: 8px 16px;
  background: var(--color-text);
  color: white;
  border: none;
  border-radius: var(--radius-md);
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  transition: all var(--transition);
}

.btn-primary:hover:not(:disabled) {
  background: #333;
}

.btn-primary:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.btn-secondary {
  padding: 8px 16px;
  background: var(--color-bg);
  color: var(--color-text);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  transition: all var(--transition);
}

.btn-secondary:hover:not(:disabled) {
  background: var(--color-bg-secondary);
  border-color: #ccc;
}

.btn-ghost {
  padding: 8px 16px;
  background: transparent;
  color: var(--color-text-secondary);
  border: none;
  border-radius: var(--radius-md);
  font-size: 13px;
  cursor: pointer;
  transition: all var(--transition);
}

.btn-ghost:hover:not(:disabled) {
  background: var(--color-bg-secondary);
  color: var(--color-text);
}

.btn-icon {
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: transparent;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  font-size: 12px;
  font-weight: 600;
  color: var(--color-text-secondary);
  cursor: pointer;
  transition: all var(--transition);
}

.btn-icon:hover {
  background: var(--color-bg-secondary);
  color: var(--color-text);
}

.btn-link {
  padding: 8px 12px;
  color: var(--color-text-secondary);
  text-decoration: none;
  font-size: 13px;
  transition: color var(--transition);
}

.btn-link:hover {
  color: var(--color-text);
}

/* ═══════════════════════════════════════════════════════════
   主内容区
   ═══════════════════════════════════════════════════════════ */

.main-content {
  display: grid;
  grid-template-columns: 400px 1fr;
  flex: 1;
  min-height: 0;
}

.sidebar {
  background: var(--color-bg);
  border-right: 1px solid var(--color-border);
  overflow-y: auto;
  display: flex;
  flex-direction: column;
}

/* 面板样式 */
.panel {
  padding: 16px;
  border-bottom: 1px solid var(--color-border);
}

.panel-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}

.panel-header h2 {
  font-size: 13px;
  font-weight: 600;
  color: var(--color-text);
  margin: 0;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.char-count {
  font-size: 12px;
  color: var(--color-text-secondary);
}

/* 文本输入 */
.text-input {
  width: 100%;
  padding: 12px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  font-size: 14px;
  font-family: inherit;
  resize: vertical;
  min-height: 150px;
  transition: border-color var(--transition);
}

.text-input:focus {
  outline: none;
  border-color: var(--color-text);
}

.text-input::placeholder {
  color: #aaa;
}

/* 文件上传 */
.file-upload {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 12px;
}

.upload-btn {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 12px;
  background: var(--color-bg-secondary);
  border: 1px dashed var(--color-border);
  border-radius: var(--radius-md);
  font-size: 13px;
  color: var(--color-text-secondary);
  cursor: pointer;
  transition: all var(--transition);
}

.upload-btn:hover {
  background: #f0f0f0;
  border-color: #ccc;
  color: var(--color-text);
}

.file-name {
  font-size: 12px;
  color: var(--color-text-secondary);
  max-width: 180px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* ═══════════════════════════════════════════════════════════
   预览区
   ═══════════════════════════════════════════════════════════ */

.preview-section {
  display: flex;
  flex-direction: column;
  background: var(--color-bg-secondary);
  overflow: hidden;
  flex: 1;
  min-height: 0; /* 允许 flex 子元素收缩 */
}

.preview-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 20px;
  background: var(--color-bg);
  border-bottom: 1px solid var(--color-border);
}

.preview-header h2 {
  font-size: 13px;
  font-weight: 600;
  color: var(--color-text);
  margin: 0;
}

.preview-actions {
  display: flex;
  align-items: center;
  gap: 4px;
}

.btn-icon-sm {
  width: 28px;
  height: 28px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: transparent;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  font-size: 14px;
  color: var(--color-text-secondary);
  cursor: pointer;
  transition: all var(--transition);
}

.btn-icon-sm:hover {
  background: var(--color-bg-secondary);
  color: var(--color-text);
}

.zoom-level {
  font-size: 12px;
  color: var(--color-text-secondary);
  min-width: 40px;
  text-align: center;
}

/* ═══════════════════════════════════════════════════════════
   状态栏
   ═══════════════════════════════════════════════════════════ */

.status-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 8px 20px;
  background: var(--color-bg);
  border-top: 1px solid var(--color-border);
  font-size: 12px;
  color: var(--color-text-secondary);
}

.status-item a {
  color: var(--color-primary);
  text-decoration: none;
}

.status-item a:hover {
  text-decoration: underline;
}

.status-hint {
  opacity: 0.7;
}

/* ═══════════════════════════════════════════════════════════
   Toast 消息
   ═══════════════════════════════════════════════════════════ */

.toast {
  position: fixed;
  bottom: 60px;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 20px;
  background: var(--color-text);
  color: white;
  border-radius: var(--radius-lg);
  font-size: 14px;
  box-shadow: var(--shadow-md);
  z-index: 1000;
}

.toast.success {
  background: var(--color-success);
}

.toast.error {
  background: var(--color-error);
}

.toast-icon {
  font-size: 16px;
}

.toast-enter-active,
.toast-leave-active {
  transition: all 0.3s ease;
}

.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translateX(-50%) translateY(20px);
}

/* ═══════════════════════════════════════════════════════════
   响应式
   ═══════════════════════════════════════════════════════════ */

@media (max-width: 1024px) {
  .main-content {
    grid-template-columns: 1fr;
  }
  
  .sidebar {
    border-right: none;
    border-bottom: 1px solid var(--color-border);
    max-height: 50vh;
  }
  
  .preset-selector {
    display: none;
  }
}

@media (max-width: 640px) {
  .toolbar {
    flex-direction: column;
    gap: 12px;
    padding: 12px;
  }
  
  .toolbar-left {
    width: 100%;
    justify-content: center;
  }
  
  .toolbar-actions {
    width: 100%;
    justify-content: center;
    flex-wrap: wrap;
  }
  
  .action-divider {
    display: none;
  }
}
</style>
