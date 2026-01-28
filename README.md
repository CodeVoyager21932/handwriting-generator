# 手写文字生成器 ✍️

基于物理渲染引擎的手写文字生成工具，通过弹性网格变形、墨水洇染等技术模拟真实手写效果。

![效果预览](image.png)

## ✨ 特性

- **物理渲染引擎** - 弹性网格变形、墨水洇染、积墨效果
- **智能参数** - 混乱度、疲劳系数、节奏波动、笔类型
- **预设风格** - 公文/日常/草稿模式
- **多种输出** - PNG/PDF 导出

---

## 🚀 本地部署

### 环境要求

- Python 3.10+
- Node.js 16+

### 1. 克隆项目

```bash
git clone https://github.com/CodeVoyager21932/handwriting-generator.git
cd handwriting-generator
```

### 2. 启动后端

```bash
cd backend

# 创建虚拟环境（推荐）
python -m venv venv
venv\Scripts\activate

# 安装依赖
pip install -r requirements.txt

# 启动
python app.py
```

后端运行在 http://localhost:5000

### 3. 启动前端

新开命令行窗口：

```bash
cd frontend

# 安装依赖
npm install

# 启动
npm run serve
```

前端运行在 http://localhost:8080

### 4. 访问

打开浏览器: http://localhost:8080

---

## 🎨 添加字体

将 `.ttf` 字体文件放入 `backend/font_assets/` 目录，刷新浏览器即可。

项目已包含 6 个示例字体。

---

## � 常见问题

### 端口被占用

**后端 5000 端口被占用：**

编辑 `backend/app.py` 最后一行：
```python
app.run(debug=True, host="0.0.0.0", port=5001)  # 改为 5001
```

同时修改 `frontend/vue.config.js`：
```javascript
proxy: {
  "/api": {
    target: "http://127.0.0.1:5001",  // 改为 5001
  }
}
```

**前端 8080 端口被占用：**

编辑 `frontend/vue.config.js`：
```javascript
devServer: {
  port: 8081,  // 改为其他端口
}
```

---

## 📄 许可证

MIT License

---