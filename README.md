# 日报 + Issue 管理系统 MVP

一个团队协作系统，核心能力类似 GitHub/GitLab 的 Issue 看板，结合 AI 自动日报生成。

## 快速开始

### 环境要求

- Node.js 18+
- pnpm 8+

### 安装与启动

```bash
# 1. 安装依赖
pnpm install

# 2. 初始化数据库（首次运行）
pnpm db:push

# 3. 生成 Prisma Client
pnpm db:generate

# 4. 导入种子数据
pnpm db:seed

# 5. 启动开发服务器
pnpm dev
```

打开 http://localhost:3222 即可使用。

### 首次体验

系统预置了 4 个用户和 8 个 Issue，打开页面后会自动以第一个用户（陈管理）身份进入：

| 用户 | 角色 | 邮箱 |
|------|------|------|
| 陈管理 | admin | admin@example.com |
| 王经理 | manager | manager@example.com |
| 张开发 | member | zhang@example.com |
| 李设计 | member | li@example.com |

在左下角可以切换当前用户。

## 功能概览

### 🏠 今日（首页）

- 按日期展示当前用户的工作概览
- 今日计划、今日更新、已完成、阻塞项四个视图
- 快速添加进度更新
- 快速变更 Issue 状态

### 📋 Issue 看板

- 四列看板：待处理、进行中、阻塞、已完成
- 拖拽改变 Issue 状态
- 搜索和按负责人筛选
- 新建 Issue（标题、描述、优先级、负责人、标签、日期）
- 点击 Issue 打开右侧详情抽屉
- 详情抽屉内：编辑信息、添加评论、添加进度、查看活动时间线
- 状态流转验证（防止非法状态转换）

### 📝 日报

- 个人日报：基于当日 Issue 进度自动生成 AI 草稿
- 团队日报：汇总所有成员当日进展
- 支持编辑、保存、重新生成、确认日报
- 同一用户同一天只有一份个人日报（upsert）

### 👥 团队总览

- 今日完成/进行中/阻塞/待处理统计
- 成员负载分布
- 阻塞项列表
- 风险项（高优先级进行中 + 逾期 Issue）

### ⚙️ 设置

- 成员管理：查看团队成员
- 标签管理：创建/删除标签
- AI 配置：配置 OpenAI/Anthropic 兼容的 AI Provider

## AI Provider 配置

### 配置步骤

1. 进入「设置」→「AI 配置」
2. 点击「新建 Provider」
3. 填写配置信息

### OpenAI 兼容（如 OpenAI、DeepSeek、通义千问等）

| 字段 | 示例值 |
|------|--------|
| 名称 | OpenAI GPT-4o |
| 协议类型 | openai |
| Base URL | https://api.openai.com/v1 |
| API Key | sk-xxxx |
| 模型名称 | gpt-4o |

### Anthropic 兼容

| 字段 | 示例值 |
|------|--------|
| 名称 | Claude Sonnet |
| 协议类型 | anthropic |
| Base URL | https://api.anthropic.com |
| API Key | sk-ant-xxxx |
| 模型名称 | claude-sonnet-4-20250514 |

### DeepSeek 示例

| 字段 | 示例值 |
|------|--------|
| 名称 | DeepSeek Chat |
| 协议类型 | openai |
| Base URL | https://api.deepseek.com/v1 |
| API Key | sk-xxxx |
| 模型名称 | deepseek-chat |

配置完成后，点击「测试连接」验证。设为默认后，日报页面即可使用 AI 生成功能。

## 数据库

MVP 使用 SQLite 嵌入式数据库，数据文件位于 `prisma/dev.db`。

### 常用命令

```bash
# 重置数据库（清除所有数据）
pnpm db:push --force-reset

# 重新导入种子数据
pnpm db:seed

# 查看 Prisma Studio（数据库可视化管理）
pnpm db:studio
```

## 数据模型

核心实体及关系：

```
User ──┬── Membership ──── Workspace
       ├── Issue (creator)
       ├── Issue (assignee)
       ├── IssueUpdate
       ├── IssueComment
       ├── IssueActivity
       └── DailyReport

Workspace ──┬── Issue
            ├── Tag
            └── DailyReport

Issue ──┬── IssueTag ──── Tag
        ├── IssueUpdate
        ├── IssueComment
        ├── IssueActivity
        └── DailyReportIssue ──── DailyReport

AiProvider ──── AiGenerationLog
```

所有核心业务表预留 `tenantId` 和 `workspaceId` 字段，便于后续多租户扩展。

## 项目结构

```
src/
├── app/
│   ├── api/                    # API 路由
│   │   ├── issues/             # Issue CRUD
│   │   ├── reports/            # 日报 CRUD + AI 生成
│   │   ├── ai-providers/       # AI Provider 配置
│   │   ├── tags/               # 标签管理
│   │   ├── users/              # 用户列表
│   │   └── workspaces/         # 工作空间
│   ├── today/                  # 今日页面
│   ├── issues/                 # Issue 看板
│   ├── reports/                # 日报
│   ├── dashboard/              # 团队总览
│   ├── settings/               # 设置
│   └── layout.tsx              # 根布局
├── components/
│   ├── ui/                     # 基础 UI 组件（Radix UI 封装）
│   ├── layout/                 # 布局组件（侧边栏、应用布局）
│   ├── issue-detail-drawer.tsx # Issue 详情抽屉
│   └── user-switcher.tsx       # 用户切换器
├── lib/
│   ├── ai/
│   │   ├── adapter.ts          # AI 统一适配器（OpenAI/Anthropic）
│   │   └── report-generator.ts # 日报生成器
│   ├── services/
│   │   ├── issue-service.ts    # Issue 业务逻辑
│   │   ├── report-service.ts   # 日报业务逻辑
│   │   ├── ai-provider-service.ts # AI Provider 管理
│   │   ├── workspace-service.ts   # 工作空间统计
│   │   ├── tag-service.ts      # 标签管理
│   │   └── user-service.ts     # 用户查询
│   ├── auth-context.tsx        # 认证上下文（MVP: 用户切换）
│   ├── db.ts                   # Prisma 客户端单例
│   ├── types.ts                # TypeScript 类型定义
│   └── utils.ts                # 工具函数
└── generated/
    └── prisma/                 # Prisma 生成的客户端代码
```

## 技术栈

| 类别 | 技术 |
|------|------|
| 框架 | Next.js 16 (App Router) |
| 语言 | TypeScript |
| UI | React 19 + Tailwind CSS v4 + Radix UI |
| 拖拽 | @dnd-kit |
| 表单 | Zod |
| 数据库 | SQLite (Prisma ORM) |
| 图标 | lucide-react |
| 日期 | date-fns |

## 状态流转规则

```
待处理 ──→ 进行中
待处理 ──→ 阻塞
进行中 ──→ 阻塞
进行中 ──→ 已完成
阻塞   ──→ 进行中
阻塞   ──→ 已完成
已完成 ──→ 进行中
```

- 进入阻塞状态时，鼓励填写阻塞原因
- 进入已完成状态时，自动记录完成时间
- 所有状态变化自动写入活动记录

## MVP 限制与后续升级

### 当前限制

| 限制 | 说明 |
|------|------|
| 认证 | 使用「选择用户进入系统」模式，无真实登录 |
| API Key 存储 | 明文存储在 SQLite，非加密 |
| 单工作空间 | 所有用户共享同一工作空间 |
| 无实时协作 | 不支持 WebSocket 实时推送 |
| 无文件上传 | 不支持附件 |
| 无通知系统 | 不支持站内信/邮件通知 |

### 升级路径

| 目标 | 方案 |
|------|------|
| PostgreSQL | 替换 `datasource db` provider 为 `postgresql`，更新连接字符串，运行 `prisma migrate` |
| 真实认证 | 替换 `auth-context.tsx`，接入 NextAuth.js 或自定义 JWT |
| API Key 加密 | 使用 `ENCRYPTION_KEY` 环境变量 + AES-256 加密存储 |
| 多租户 | 利用预留的 `tenantId` 字段，添加租户隔离中间件 |
| 实时协作 | 引入 Redis + WebSocket (Socket.io) |
| 文件存储 | 引入 MinIO 或 S3 兼容对象存储 |
| 后台任务 | 引入 BullMQ + Redis 处理 AI 生成等异步任务 |

## NPM Scripts

```bash
pnpm dev          # 启动开发服务器
pnpm build        # 生产构建
pnpm start        # 启动生产服务器
pnpm db:push      # 同步数据库 schema
pnpm db:generate  # 生成 Prisma Client
pnpm db:seed      # 导入种子数据
pnpm db:studio    # 打开 Prisma Studio
```

## License

MIT
