<template>
  <div class="canvas-preview" ref="container">
    <!-- 加载状态指示器 -->
    <div v-if="isLoading" class="loading-overlay">
      <div class="loading-spinner"></div>
      <div class="loading-text">{{ loadingText }}</div>
    </div>
    
    <canvas 
      ref="canvas"
      :width="canvasWidth"
      :height="canvasHeight"
      :class="{ 'loading': isLoading }"
    ></canvas>
  </div>
</template>

<script>
import { ref, watch, onMounted, onUnmounted, computed, toRef } from 'vue';
import { useHandwritingConfig } from '@/composables/useHandwritingConfig';
import { CanvasPreviewRenderer } from '@/renderers/CanvasPreviewRenderer';

export default {
  name: 'CanvasPreview',
  
  props: {
    zoom: {
      type: Number,
      default: 0.3,
    },
  },
  
  setup(props) {
    const { config, getBackgroundImage } = useHandwritingConfig();
    
    const container = ref(null);
    const canvas = ref(null);
    const renderer = ref(null);
    const isLoading = ref(false);
    const loadingText = ref('');
    
    // 将 prop 转为 ref 以便监听
    const zoomRef = toRef(props, 'zoom');
    
    // 防抖渲染
    let renderTimeout = null;
    
    const canvasWidth = computed(() => {
      return Math.round(config.layout.pageSize.width * zoomRef.value);
    });
    
    const canvasHeight = computed(() => {
      return Math.round(config.layout.pageSize.height * zoomRef.value);
    });

    // 获取背景图片 ref
    const backgroundImageRef = getBackgroundImage();

    function render() {
      if (!renderer.value || !canvas.value) return;
      
      renderer.value.setConfig(config);
      // 更新背景图片（从 ref 中获取值）
      renderer.value.setBackgroundImage(backgroundImageRef.value);
      renderer.value.render();
    }

    function debouncedRender() {
      clearTimeout(renderTimeout);
      renderTimeout = setTimeout(render, 50);
    }

    onMounted(async () => {
      if (canvas.value) {
        isLoading.value = true;
        loadingText.value = '初始化渲染器...';
        
        renderer.value = new CanvasPreviewRenderer(canvas.value, config);
        
        // 注册字体加载完成回调（用于首次加载新字体）
        renderer.value.onFontLoaded(() => {
          console.log('[CanvasPreview] Font loaded callback triggered');
          isLoading.value = false;
          render();
        });
        
        // 等待字体加载完成后再渲染
        loadingText.value = '加载字体...';
        const fontLoaded = await renderer.value.ensureFontLoaded();
        
        if (fontLoaded) {
          loadingText.value = '渲染中...';
        }
        
        render();
        
        // 渲染完成，关闭加载状态
        setTimeout(() => {
          isLoading.value = false;
        }, 100);
      }
    });

    onUnmounted(() => {
      clearTimeout(renderTimeout);
    });

    // 监听字体变化（精确监听，避免 watch 不触发的问题）
    watch(
      () => config.basic.fontPreset,
      async (newFont, oldFont) => {
        if (!renderer.value) return;
        
        // 如果字体确实变化了
        if (oldFont !== newFont && newFont?.endsWith('.ttf')) {
          console.log('[CanvasPreview] Font changed:', oldFont, '->', newFont);
          isLoading.value = true;
          loadingText.value = '加载字体...';
          
          // 先更新配置（触发字体加载）
          renderer.value.setConfig(config);
          
          // 等待字体加载完成（这一步很关键！）
          const fontLoaded = await renderer.value.ensureFontLoaded();
          
          if (fontLoaded) {
            loadingText.value = '渲染中...';
            console.log('[CanvasPreview] Font loaded, current font:', renderer.value.loadedFontName);
          }
          
          // 字体加载完成后再渲染
          render();
          
          // 渲染完成，关闭加载状态
          setTimeout(() => {
            isLoading.value = false;
          }, 100);
        }
      }
    );

    // 监听其他配置变化（除了字体）
    watch(
      () => ({
        text: config.basic.text,
        fontSize: config.basic.fontSize,
        inkColor: config.basic.inkColor,
        layout: config.layout,
        physics: config.physics,
        dynamics: config.dynamics,
      }),
      () => {
        debouncedRender();
      },
      { deep: true }
    );

    // 监听背景图片变化
    watch(backgroundImageRef, debouncedRender);

    // 监听缩放变化（来自父组件的 prop）
    watch(zoomRef, () => {
      // 等待 canvas 尺寸更新后再渲染
      setTimeout(render, 10);
    });

    return {
      container,
      canvas,
      canvasWidth,
      canvasHeight,
      isLoading,
      loadingText,
      render,  // 暴露 render 方法供外部调用
    };
  }
};
</script>

<style scoped>
.canvas-preview {
  position: relative;
  background: #f0f0f0;
  border-radius: 8px;
  overflow: auto;
  max-height: 80vh;
  flex: 1;
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding: 20px;
}

canvas {
  display: block;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.15);
  background: white;
  transition: opacity 0.3s;
}

canvas.loading {
  opacity: 0.5;
}

.loading-overlay {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  z-index: 10;
  background: rgba(255, 255, 255, 0.95);
  padding: 24px 32px;
  border-radius: 12px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
}

.loading-spinner {
  width: 40px;
  height: 40px;
  border: 4px solid #f3f3f3;
  border-top: 4px solid #0070f3;
  border-radius: 50%;
  animation: spin 1s linear infinite;
}

@keyframes spin {
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
}

.loading-text {
  font-size: 14px;
  color: #666;
  font-weight: 500;
}
</style>
