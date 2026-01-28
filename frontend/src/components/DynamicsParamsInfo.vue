<template>
  <div class="dynamics-info">
    <div class="info-header" @click="expanded = !expanded">
      <span class="icon">💡</span>
      <span>动力学参数说明</span>
      <span class="toggle">{{ expanded ? '▼' : '▶' }}</span>
    </div>
    
    <div v-show="expanded" class="info-content">
      <div class="param-item">
        <strong>混乱度 (Motion Chaos)</strong>
        <p>范围：0-100，默认：40</p>
        <p>控制整体书写的随意程度，影响所有动态效果的强度。</p>
        <ul>
          <li><strong>0-20</strong>：非常整齐（公文模式）</li>
          <li><strong>40</strong>：自然随意（日常笔记）</li>
          <li><strong>70+</strong>：非常潦草（草稿模式）</li>
        </ul>
        <p class="preview-note">前端预览：完整支持</p>
      </div>
      
      <div class="param-item">
        <strong>节奏波动 (Rhythm Fluctuation)</strong>
        <p>范围：0-1，默认：0.5</p>
        <p>控制字间距的随机变化，模拟书写节奏的不均匀。</p>
        <ul>
          <li><strong>0</strong>：字间距完全均匀</li>
          <li><strong>0.5</strong>：自然的节奏变化</li>
          <li><strong>1.0</strong>：字间距变化很大</li>
        </ul>
        <p class="preview-note">前端预览：完整支持</p>
      </div>
      
      <div class="param-item">
        <strong>疲劳系数 (Fatigue Factor)</strong>
        <p>范围：0-0.2，默认：0.08</p>
        <p>模拟长时间书写后的疲劳效果，字体会逐渐变小、倾斜。</p>
        <ul>
          <li><strong>0</strong>：无疲劳效果</li>
          <li><strong>0.08</strong>：轻微疲劳（自然）</li>
          <li><strong>0.15+</strong>：明显疲劳（越写越乱）</li>
        </ul>
        <p class="preview-note">前端预览：完整支持</p>
        <p class="tip-text">效果：文本越往后，字体越小、越斜</p>
      </div>
      
      <div class="param-item">
        <strong>整体倾斜 (Global Slant)</strong>
        <p>范围：-20° 到 20°，默认：2°</p>
        <p>控制整体书写的倾斜角度。</p>
        <ul>
          <li><strong>负值</strong>：向左倾斜</li>
          <li><strong>0</strong>：完全垂直</li>
          <li><strong>正值</strong>：向右倾斜（常见）</li>
        </ul>
        <p class="preview-note">前端预览：完整支持</p>
      </div>
      
      <div class="param-item">
        <strong>字间距 (Char Spacing)</strong>
        <p>范围：0-30%，默认：10%</p>
        <p>控制字符之间的基础间距（相对于字号）。</p>
        <ul>
          <li><strong>0%</strong>：字符紧密排列</li>
          <li><strong>10%</strong>：正常间距</li>
          <li><strong>20%+</strong>：字符间距较大</li>
        </ul>
        <p class="preview-note">前端预览：完整支持</p>
      </div>
      
      <div class="param-item">
        <strong>基线波动 (Baseline Noise)</strong>
        <p>范围：0-20px，默认：6px</p>
        <p>控制字符基线的上下波动幅度，模拟手写时的不稳定。</p>
        <ul>
          <li><strong>0</strong>：基线完全水平</li>
          <li><strong>6</strong>：自然的轻微波动</li>
          <li><strong>15+</strong>：明显的上下起伏</li>
        </ul>
        <p class="preview-note">前端预览：完整支持</p>
        <p class="tip-text">效果：字符会沿着波浪线排列</p>
      </div>
      
      <div class="param-item">
        <strong>旋转扰动 (Rotation Jitter)</strong>
        <p>范围：0-15°，默认：3°</p>
        <p>控制每个字符的随机旋转角度。</p>
        <ul>
          <li><strong>0</strong>：字符完全不旋转</li>
          <li><strong>3</strong>：轻微旋转（自然）</li>
          <li><strong>10+</strong>：明显旋转（潦草）</li>
        </ul>
        <p class="preview-note">前端预览：完整支持</p>
        <p class="tip-text">效果：每个字都有轻微的倾斜角度</p>
      </div>
      
      <div class="tip">
        <strong>提示：</strong>
        <p>动力学参数主要影响字符的<strong>位置、角度、大小</strong>，在前端预览中都能实时看到效果。</p>
        <p>建议：从默认值开始，根据需要微调。混乱度是最重要的参数，它会影响其他所有效果的强度。</p>
      </div>
    </div>
  </div>
</template>

<script>
import { ref } from 'vue';

export default {
  name: 'DynamicsParamsInfo',
  setup() {
    const expanded = ref(false);
    return { expanded };
  }
};
</script>

<style scoped>
.dynamics-info {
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
  max-height: 400px;
  overflow-y: auto;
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

.param-item ul {
  margin: 8px 0;
  padding-left: 20px;
}

.param-item li {
  font-size: 12px;
  color: #666;
  line-height: 1.6;
  margin: 4px 0;
}

.param-item li strong {
  display: inline;
  color: #0066cc;
  font-size: 12px;
}

.preview-note {
  color: #28a745 !important;
  font-weight: 500;
}

.tip-text {
  color: #856404 !important;
  font-style: italic;
}

.preview-note::before {
  content: '✓ ';
}

.tip {
  margin-top: 12px;
  padding: 12px;
  background: #e7f3ff;
  border: 1px solid #2196f3;
  border-radius: 4px;
}

.tip strong {
  display: block;
  margin-bottom: 6px;
  color: #0d47a1;
}

.tip p {
  margin: 4px 0;
  font-size: 12px;
  color: #0d47a1;
  line-height: 1.5;
}
</style>
