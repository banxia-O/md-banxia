# 半夏笔记｜日常内容维护指南（给归澜与半夏）

本站已从 Docsify 升级为 VitePress 静态站点，**零外部 CDN 依赖、所有页面和中文检索索引构建期预编译**。日常维护依然只需编辑 GitHub 仓库里的 Markdown 文件。

---

## 1. 日常改稿（与原来完全一样）

直接修改 `notes/` 下对应的 `.md` 文件并推送到 `main` 分支：

- `notes/技能考试/*.md`
- `notes/理论考试/*.md`

推送后，GitHub Actions 会在约 1 分钟内自动重新构建并更新 `https://md-banxia.cn`，无需手动改 HTML、侧边栏或部署命令。

## 2. 新增文章或新增专题

- **在已有分类下新增文章**：直接把新 `.md` 文件放进 `notes/理论考试/` 或 `notes/技能考试/`，推送后会自动出现在侧边栏和首页目录。
- **新增全新一级专题**（如核药笔记、临床速查）：在 `notes/` 下新建一个子目录（例如 `notes/核药笔记/`），放入 `.md` 文件并推送，顶部导航、侧边栏和首页卡片均会自动识别新增专题。
- **自定义显示顺序与短标题（可选）**：编辑 [notes/_order.json](notes/_order.json) 即可调整分类排序、简介和文章显示名称。未写入 `_order.json` 的新目录或新文章仍会自动展示在末尾。

## 3. 写作兼容提示

- **表格**：正常写标准 Markdown 表格或带 `rowspan`/`colspan` 的 HTML `<table>` 即可，前端会自动套上手机横滑、冻结首列（自动避开首列合并单元格）和全屏看表功能。
- **数学与剂量符号**：直接写 Unicode 符号（`α/β`、`Gy₁₀`、`cm³`、`⁶⁰Co`、`≤`、`≥`）与小于号（如 `Dmax < 45 Gy`、`<T3`），构建器已对非 HTML 的 `<` 自动转义保护，不会触发构建报错。
- **不公开文件**：`pdf/` 目录、根目录 `CLAUDE-FABLE-5.md` 与 `MAINTAIN.md` 已在 `.vitepress/config.mts` 中排除，不会生成网页或公开下载入口。

## 4. 本地预览与上线切换

```bash
pnpm install
pnpm docs:dev      # 本地实时预览
pnpm docs:build    # 构建检查（输出到 .vitepress/dist，自动携带 CNAME）
pnpm docs:preview  # 预览构建产物
```

首次从旧 Docsify 切换上线时，在 GitHub 仓库 `Settings -> Pages -> Build and deployment -> Source` 中将来源由 `Deploy from a branch` 改为 **`GitHub Actions`** 即可。
