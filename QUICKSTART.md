# 快速开始（Windows）⚡

## 1. 克隆项目

```bash
git clone https://github.com/your-username/handwriting-generator.git
cd handwriting-generator
```

## 2. 启动后端

```bash
cd backend
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
python app.py
```

## 3. 启动前端

打开新的命令行窗口：

```bash
cd frontend
npm install
npm run serve
```

## 4. 访问

打开浏览器: http://localhost:8080

---

## 添加字体

将 `.ttf` 文件放入 `backend/font_assets/` 目录，刷新浏览器。

---

## 常见问题

**端口被占用?**

修改 `backend/app.py` 和 `frontend/vue.config.js` 中的端口号。

**依赖安装失败?**

确保已安装 Python 3.10+ 和 Node.js 16+

---

完整文档: [README.md](README.md)
