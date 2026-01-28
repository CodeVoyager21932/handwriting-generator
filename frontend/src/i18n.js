import { createI18n } from "vue-i18n";

const messages = {
  en: {
    message: {
      // ═══════════════════════════════════════════════════════════
      // 通用
      // ═══════════════════════════════════════════════════════════
      hello: "Hello world",
      loading: "Loading",
      generating: "Generating...",
      success: "Success",
      error: "Error",
      
      // ═══════════════════════════════════════════════════════════
      // 新版 UI - 页面标题和操作
      // ═══════════════════════════════════════════════════════════
      appTitle: "Handwriting Generator",
      appSubtitle: "Transform text into natural handwriting",
      inputText: "Input Text",
      textPlaceholder: "Enter the text you want to convert...",
      uploadDocument: "Upload Document",
      fileImported: "File imported",
      fileImportFailed: "File import failed",
      
      // ═══════════════════════════════════════════════════════════
      // 操作按钮
      // ═══════════════════════════════════════════════════════════
      preview: "Preview",
      exportPng: "Export PNG",
      exportPdf: "Export PDF",
      loadSettings: "Load Settings",
      saveSettings: "Save Settings",
      resetSettings: "Reset Settings",
      generateFullHandwritingImage: "Generate Full Handwriting Image",
      generatePdf: "Generate PDF",
      previewImage: "Preview Handwrite Image",
      downloadComplete: "Download complete",
      previewGenerated: "Preview generated",
      generateFailed: "Generation failed, please retry",
      pleaseEnterText: "Please enter text",
      
      // ═══════════════════════════════════════════════════════════
      // 配置面板 - 基础设置
      // ═══════════════════════════════════════════════════════════
      basicSettings: "Basic Settings",
      fontFile: "Font File",
      fontPreset: "Font Preset",
      chooseFile: "Choose File",
      fontSize: "Font Size",
      inkColor: "Ink Color",
      
      // ═══════════════════════════════════════════════════════════
      // 配置面板 - 布局设置
      // ═══════════════════════════════════════════════════════════
      layoutSettings: "Layout Settings",
      pageSize: "Page Size",
      width: "Width",
      height: "Height",
      margins: "Margins",
      topMargin: "Top Margin",
      bottomMargin: "Bottom Margin",
      leftMargin: "Left Margin",
      rightMargin: "Right Margin",
      lineSpacing: "Line Spacing",
      lineHeightRatio: "Line Height Ratio",
      charSpacing: "Character Spacing",
      paperType: "Paper Type",
      paperBlank: "Blank",
      paperLined: "Lined",
      paperGrid: "Grid",
      paperCustom: "Custom Image",
      backgroundImage: "Background Image",
      backgroundImageFile: "Background Image File",
      autoDetectMargins: "Auto Detect Margins",
      detecting: "Detecting...",
      backgroundImageSpecified: "Background image is already specified",
      widthAndHeightSpecified: "Width and height are already specified",
      
      // ═══════════════════════════════════════════════════════════
      // 配置面板 - 动力学设置 (新增)
      // ═══════════════════════════════════════════════════════════
      dynamicsSettings: "Writing Dynamics",
      motionChaos: "Motion Chaos",
      motionChaosDesc: "Overall randomness level (0=neat, 100=messy)",
      rhythmFluctuation: "Rhythm Fluctuation",
      rhythmFluctuationDesc: "Spacing variation like breathing",
      fatigueFactor: "Fatigue Factor",
      fatigueFactorDesc: "Writing gets messier over time",
      globalSlant: "Global Slant",
      globalSlantDesc: "Overall tilt angle",
      baselineNoise: "Baseline Noise",
      baselineNoiseDesc: "Vertical fluctuation of text baseline",
      rotationJitter: "Rotation Jitter",
      rotationJitterDesc: "Random rotation angle for each character",
      charSpacingDesc: "Spacing ratio between characters",
      
      // ═══════════════════════════════════════════════════════════
      // 配置面板 - 物理渲染设置 (新增)
      // ═══════════════════════════════════════════════════════════
      physicsSettings: "Ink Physics",
      penType: "Pen Type",
      penFountain: "Fountain Pen",
      penBallpoint: "Ballpoint",
      penPencil: "Pencil",
      penBrush: "Brush",
      strokeDistortion: "Stroke Distortion",
      strokeDistortionDesc: "Elastic deformation to remove stamp-like feel",
      inkFlow: "Ink Flow",
      inkFlowDesc: "Overall ink density",
      inkBleed: "Ink Bleed",
      inkBleedDesc: "Edge spreading effect",
      inkPooling: "Ink Pooling",
      inkPoolingDesc: "Ink accumulation at stroke ends",
      edgeRoughness: "Edge Roughness",
      
      // ═══════════════════════════════════════════════════════════
      // 配置面板 - 高级设置
      // ═══════════════════════════════════════════════════════════
      advancedSettings: "Advanced Settings",
      expand: "expand",
      randomSeed: "Random Seed",
      enableStrikethrough: "Enable Strikethrough",
      strikethrough_probability: "Probability of a strikethrough occurring",
      strikethrough_length_sigma: "Standard deviation of the strikethrough length",
      strikethrough_width_sigma: "Standard deviation of the strikethrough width",
      strikethrough_angle_sigma: "Standard deviation of the strikethrough angle",
      strikethrough_width: "Width of strikethrough",
      
      // ═══════════════════════════════════════════════════════════
      // 配置面板 - 旧版兼容
      // ═══════════════════════════════════════════════════════════
      lineSpacingSigma: "Line Spacing Sigma",
      fontSizeSigma: "Font Size Sigma",
      wordSpacingSigma: "Word Spacing Sigma",
      perturbXSigma: "Perturb X Sigma",
      perturbYSigma: "Perturb Y Sigma",
      perturbThetaSigma: "Perturb Theta Sigma",
      wordSpacing: "Word Spacing",
      ink_depth_sigma: "Standard deviation of ink depth",
      enableEnglishSpacing: "Auto-adjust English spacing",
      
      // ═══════════════════════════════════════════════════════════
      // 预设
      // ═══════════════════════════════════════════════════════════
      presets: "Presets",
      presetFormal: "Formal",
      presetFormalDesc: "Clean and professional",
      presetCasual: "Casual",
      presetCasualDesc: "Natural daily notes",
      presetMessy: "Messy",
      presetMessyDesc: "Quick draft style",
      
      // ═══════════════════════════════════════════════════════════
      // 其他
      // ═══════════════════════════════════════════════════════════
      text: "Text",
      enterText: "Please enter the text to be converted",
      orUploadDocument: "or upload a document file",
      projectAddress: "Project Address",
      feedback: "Feedback",
      introduce: "Introduce",
      freeprompt: "This website is free. If you are charged, please refund.",
      suggest: "It is recommended to ask questions in GitHub issue and give error logs.",
      switchToClassic: "Switch to Classic",
      switchToNew: "Try New Version",
    },
  },
  cn: {
    message: {
      // ═══════════════════════════════════════════════════════════
      // 通用
      // ═══════════════════════════════════════════════════════════
      hello: "你好",
      loading: "加载中",
      generating: "生成中...",
      success: "成功",
      error: "错误",
      
      // ═══════════════════════════════════════════════════════════
      // 新版 UI - 页面标题和操作
      // ═══════════════════════════════════════════════════════════
      appTitle: "手写体生成器",
      appSubtitle: "将文字转换为自然手写效果",
      inputText: "输入文本",
      textPlaceholder: "请输入要转换的文字...",
      uploadDocument: "上传文档",
      fileImported: "文件已导入",
      fileImportFailed: "文件导入失败",
      
      // ═══════════════════════════════════════════════════════════
      // 操作按钮
      // ═══════════════════════════════════════════════════════════
      preview: "预览",
      exportPng: "导出 PNG",
      exportPdf: "导出 PDF",
      loadSettings: "载入设置",
      saveSettings: "保存设置",
      resetSettings: "重置设置",
      generateFullHandwritingImage: "生成完整手写图片",
      generatePdf: "生成 PDF",
      previewImage: "预览手写图像",
      downloadComplete: "下载完成",
      previewGenerated: "预览已生成",
      generateFailed: "生成失败，请重试",
      pleaseEnterText: "请输入文本",
      
      // ═══════════════════════════════════════════════════════════
      // 配置面板 - 基础设置
      // ═══════════════════════════════════════════════════════════
      basicSettings: "基础设置",
      fontFile: "字体文件",
      fontPreset: "预设字体",
      chooseFile: "选择文件",
      fontSize: "字体大小",
      inkColor: "墨水颜色",
      
      // ═══════════════════════════════════════════════════════════
      // 配置面板 - 布局设置
      // ═══════════════════════════════════════════════════════════
      layoutSettings: "布局设置",
      pageSize: "页面尺寸",
      width: "宽度",
      height: "高度",
      margins: "边距",
      topMargin: "上边距",
      bottomMargin: "下边距",
      leftMargin: "左边距",
      rightMargin: "右边距",
      lineSpacing: "行间距",
      lineHeightRatio: "行高倍率",
      charSpacing: "字间距",
      paperType: "纸张类型",
      paperBlank: "空白",
      paperLined: "横线",
      paperGrid: "方格",
      paperCustom: "自定义图片",
      backgroundImage: "背景图片",
      backgroundImageFile: "背景图片文件",
      autoDetectMargins: "自动识别边距",
      detecting: "识别中...",
      backgroundImageSpecified: "背景图片已经指定",
      widthAndHeightSpecified: "宽度和高度已经指定",
      
      // ═══════════════════════════════════════════════════════════
      // 配置面板 - 动力学设置 (新增)
      // ═══════════════════════════════════════════════════════════
      dynamicsSettings: "书写动力学",
      motionChaos: "混乱度",
      motionChaosDesc: "整体随机程度 (0=整齐, 100=潦草)",
      rhythmFluctuation: "节奏波动",
      rhythmFluctuationDesc: "字间距的呼吸感",
      fatigueFactor: "疲劳系数",
      fatigueFactorDesc: "越写越潦草",
      globalSlant: "整体倾斜",
      globalSlantDesc: "整体倾斜角度",
      baselineNoise: "基线波动",
      baselineNoiseDesc: "文字基线的上下浮动幅度",
      rotationJitter: "旋转扰动",
      rotationJitterDesc: "单个字符的随机旋转角度",
      charSpacingDesc: "字符之间的间距比例",
      
      // ═══════════════════════════════════════════════════════════
      // 配置面板 - 物理渲染设置 (新增)
      // ═══════════════════════════════════════════════════════════
      physicsSettings: "墨水物理",
      penType: "笔类型",
      penFountain: "钢笔",
      penBallpoint: "圆珠笔",
      penPencil: "铅笔",
      penBrush: "毛笔",
      strokeDistortion: "笔画变形",
      strokeDistortionDesc: "弹性变形消除印章感",
      inkFlow: "墨水流量",
      inkFlowDesc: "整体墨水浓度",
      inkBleed: "墨水洇染",
      inkBleedDesc: "边缘扩散效果",
      inkPooling: "积墨效果",
      inkPoolingDesc: "笔画末端墨水堆积",
      edgeRoughness: "边缘粗糙度",
      
      // ═══════════════════════════════════════════════════════════
      // 配置面板 - 高级设置
      // ═══════════════════════════════════════════════════════════
      advancedSettings: "高级设置",
      expand: "更多内容",
      randomSeed: "随机种子",
      enableStrikethrough: "启用删除线",
      strikethrough_probability: "涂改出现的几率",
      strikethrough_length_sigma: "涂改线长度的标准差",
      strikethrough_width_sigma: "涂改线宽度的标准差",
      strikethrough_angle_sigma: "涂改线角度的标准差",
      strikethrough_width: "涂改线宽度",
      
      // ═══════════════════════════════════════════════════════════
      // 配置面板 - 旧版兼容
      // ═══════════════════════════════════════════════════════════
      lineSpacingSigma: "行间距扰动",
      fontSizeSigma: "字体大小扰动",
      wordSpacingSigma: "字间距扰动",
      perturbXSigma: "笔画横向偏移",
      perturbYSigma: "笔画纵向偏移",
      perturbThetaSigma: "笔画旋转偏移",
      wordSpacing: "字间距",
      ink_depth_sigma: "墨汁深度标准差",
      enableEnglishSpacing: "增大英文单词间距",
      
      // ═══════════════════════════════════════════════════════════
      // 预设
      // ═══════════════════════════════════════════════════════════
      presets: "预设风格",
      presetFormal: "公文模式",
      presetFormalDesc: "整洁专业",
      presetCasual: "日常笔记",
      presetCasualDesc: "自然随意",
      presetMessy: "草稿模式",
      presetMessyDesc: "快速潦草",
      
      // ═══════════════════════════════════════════════════════════
      // 其他
      // ═══════════════════════════════════════════════════════════
      text: "文字",
      enterText: "请输入要转换的文字",
      orUploadDocument: "或者上传一个文档文件",
      projectAddress: "项目地址",
      feedback: "反馈",
      introduce: "介绍",
      freeprompt: "本网站是免费网站，如果你是付费访问的请退款",
      suggest: "推荐在GitHub issue中进行提问，并给出错误日志",
      switchToClassic: "切换到经典版",
      switchToNew: "体验新版",
    },
  },
};

const i18n = createI18n({
  legacy: false, // 使用 Composition API 模式
  locale: "cn", // 默认显示的语言
  messages,
});

export default i18n;
