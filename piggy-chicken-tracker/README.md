# 猪猪养鸡 - 实时基金估值追踪系统

一个实时显示基金估值和持仓收益的Web应用。

## 功能特性

- 实时基金估值查询（数据来自天天基金网）
- 持仓管理与收益计算
- 基金收藏功能
- 每分钟自动刷新数据
- 数据持久化存储（SQLite数据库）

## 技术栈

### 前端
- Vue 3
- Vite
- Axios

### 后端
- Node.js
- Express
- SQLite3

## 安装与运行

### 1. 安装依赖
```bash
npm install
```

### 2. 启动后端服务器
```bash
npm run server
```

后端服务器将在 3001 端口运行。

### 3. 启动前端开发服务器
```bash
npm run dev
```

前端开发服务器将在 5173 端口运行。

### 4. 生产构建
```bash
npm run build
```

构建后的文件将输出到 `dist` 目录。

## API接口

### 查询基金信息
```
GET /api/fund/:code
```

### 持仓管理
```
POST   /api/positions  添加持仓
GET    /api/positions  获取持仓列表
DELETE /api/positions/:id  删除持仓
```

### 收藏管理
```
POST   /api/favorites  添加收藏
GET    /api/favorites  获取收藏列表
DELETE /api/favorites/:code  删除收藏
```

### 获取组合信息
```
GET /api/portfolio
```

## 数据说明

- 基金估值数据来自天天基金网API
- 数据每60秒自动刷新
- 持仓数据存储在本地SQLite数据库中

## 注意事项

- 基金代码请输入正确的6位代码
- 持仓份额和成本单价请保留相应小数位
- 估值数据为实时估算，实际净值以交易日确认为准
