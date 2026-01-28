<template>
  <div class="physics-info">
    <div class="info-header" @click="expanded = !expanded">
      <span class="icon">💡</span>
      <span>物理参数说明</span>
      <span class="toggle">{{ expanded ? '▼' : '▶' }}</span>
    </div>
    
    <div v-show="expanded" class="info-content">
      <div class="param-item">
        <strong>笔类型 (Pen Type)</strong>
        <p>控制笔的类型，影响墨水流动和笔画粗细。</p>
        <ul>
          <li><strong>钢笔 (fountain)</strong>：墨水流畅，笔画均匀</li>
          <li><strong>圆珠笔 (ballpoint)</strong>：墨水较少，笔画细腻</li>
          <li><strong>铅笔 (pencil)</strong>：边缘粗糙，颜色较浅</li>
          <li><strong>毛笔 (brush)</strong>：笔画粗细变化大</li>
        </ul>
        <p class="preview-note">前端预览：不支持</p>
        <p class="export-note">导出效果：完整实现</p>
        <p class="warning-text">注意：切换笔类型后，需要导出 PNG 才能看到效果！</p>
      </div>
      
      <div class="param-item">
        <strong>笔画变形 (Stroke Distortion)</strong>
        <p>模拟手写时笔画的不规则性。</p>
        <p class="preview-note">前端预览：字符数 ≤ 200 时可见</p>
        <p class="export-note">导出效果：完整实现</p>
      </div>
      
      <div class="param-item">
        <strong>墨水流量 (Ink Flow)</strong>
        <p>控制整体墨水浓度，影响字体颜色深浅。</p>
        <p class="preview-note">前端预览：实时可见</p>
        <p class="export-note">导出效果：完整实现</p>
      </div>
      
      <div class="param-item">
        <strong>墨水洇染 (Ink Bleed)</strong>
        <p>模拟墨水在纸张上的扩散效果。</p>
        <p class="preview-note">前端预览：简化版（字符数 &lt; 200）</p>
        <p class="export-note">导出效果：完整实现（边缘扩散）</p>
      </div>
      
      <div class="param-item">
        <strong>墨水积墨 (Ink Pooling)</strong>
        <p>模拟笔画交叉处的墨水堆积。</p>
        <p class="preview-note">前端预览：不支持</p>
        <p class="export-note">导出效果：完整实现</p>
      </div>
      
      <div class="param-item">
        <strong>边缘粗糙度 (Edge Roughness)</strong>
        <p>模拟笔画边缘的不平整感。</p>
        <p class="preview-note">前端预览：不支持</p>
        <p class="export-note">导出效果：完整实现</p>
      </div>
      
      <div class="tip">
        <strong>提示：</strong>
        <p>前端预览为了性能进行了简化，<strong>导出 PNG 时会应用完整的物理效果</strong>。</p>
        <p>建议：调整参数后导出 PNG 查看完整效果。</p>
      </div>
    </div>
  </div>
</template>

<script>
import { ref } from 'vue';

export default {
  name: 'PhysicsParamsInfo',
  setup() {
    const expanded = ref(false);
    return { expanded };
  }
};
</script>

<style scoped>
.physics-info {
  margin: 10px 0;
  border: 1px solid #e0e0e0;
  border-radius: 6px;
  overflow: hidden;
}

.info-header {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  background: #f8f9fa;
  cursor: pointer;
  user-select: none;
  transition: background 0.2s;
}

.info-header:hover {
  background: #e9ecef;
}

.icon {
  font-size: 16px;
}

.toggle {
  margin-left: auto;
  font-size: 12px;
  color: #666;
}

.info-content {
  padding: 12px;
  background: white;
}

.param-item {
  margin-bottom: 16px;
  padding-bottom: 12px;
  border-bottom: 1px solid #f0f0f0;
}

.param-item:last-of-type {
  border-bottom: none;
}

.param-item strong {
  display: block;
  margin-bottom: 4px;
  color: #333;
  font-size: 13px;
}

.param-item p {
  margin: 4px 0;
  font-size: 12px;
  color: #666;
  line-height: 1.5;
}

.preview-note {
  color: #0066cc !important;
}

.export-note {
  color: #28a745 !important;
}

.preview-note::before,
.export-note::before {
  content: '• ';
}

.warning-text {
  color: #ff6b6b !important;
  font-weight: 500;
  background: #fff3cd;
  padding: 4px 8px;
  border-radius: 4px;
  margin-top: 4px;
  display: inline-block;
}

.tip {
  margin-top: 12px;
  padding: 12px;
  background: #fff3cd;
  border: 1px solid #ffc107;
  border-radius: 4px;
}

.tip strong {
  display: block;
  margin-bottom: 6px;
  color: #856404;
}

.tip p {
  margin: 4px 0;
  font-size: 12px;
  color: #856404;
  line-height: 1.5;
}
</style>
