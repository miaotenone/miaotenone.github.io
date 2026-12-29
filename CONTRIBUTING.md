# 投稿与发布指南

## 写文章或更新文档

在 `src/content/blog/<id>/index.md` 新建文章。文档放在 `src/content/docs/<id>/index.md`，分类填「文档」。例如 `src/content/blog/night-walk/index.md`：

```md
---
id: night-walk
title: 晚上去桥边
date: "2026-12-20"
category: 生活随笔
tags: [散步, 摄影]
cover: night
summary: 从家里出发，沿河走到听澜桥。
---

## 桥边的灯

天刚黑，水车旁的灯先亮了。
```

- 博客分类用「技术笔记」「生活随笔」或「折腾记录」。`category` 决定文章走 `blog/` 还是 `docs/` 路径，日期按 `YYYY-MM-DD` 填写并加引号。
- `tags` 是标签列表。每个标签直接用作 `tag/<标签>/` 的一段路径，不能为空，只能包含文字、数字、下划线或短横线，例如 `摄影`、`FFmpeg`、`前端_2026-01`。
- 文章和文档共用一套唯一 ID，项目有独立的一套。ID 和封面名只用小写英文字母、数字和连字符。`cover: night` 对应 `public/covers/night.webp`。
- 更新时直接改原文件，保留 ID 和原来的博客或文档路径，以免旧链接失效。用二、三级标题组织正文。列表、目录、搜索索引和岛内阅读内容在构建时生成。放进内容目录的文章会公开，草稿和备份请放在仓库之外。

## 关联项目

在 `src/content/projects.json` 数组中新增对象，或修改已有对象并保留其 `id`：

```json
{
  "id": "night-map",
  "title": "散步地图",
  "summary": "标记夜游路线和拍照地点。",
  "tag": "地图",
  "cover": "night",
  "postId": "night-walk"
}
```

`postId` 填文章或文档的 ID，与数组位置无关。删除文章前先更新相关项目。预览时从项目页点进关联文章，再在岛内打开同一项目核对内容。

## 素材与署名

只提交有权公开分发的内容。引入图片、模型、音视频、字体或代码时，请附作者、来源链接、授权范围、修改说明及所需许可文件。`public/` 会复制进发布目录，里面只放线上需要的资源和声明。不要提交密钥、设计源稿或本地备份。

请保留 [Three.js](public/assets/island/three-LICENSE.txt)、[meshoptimizer 文件头](public/assets/island/meshopt.module.js)、[Outfit](public/media/OFL.txt) 和 [Lucide](public/media/lucide-LICENSE.txt) 的声明。其他作品的使用权限请向相应权利人确认；仓库公开不代表授予统一的再使用许可。

## 提交前检查

使用 Node.js 22.23.4+（22.x），在仓库根目录运行：

```sh
npm ci
npx playwright install --with-deps chromium
npm test
npm run build
BASE_PATH=/ npx playwright test --workers=1
BASE_PATH=/rickym.github.io/ npx playwright test --workers=1
BASE_PATH=/rickym.github.io/ npm run preview
```

Playwright 每次都会重新构建并启动预览，请留出端口 4381。软件渲染可能耗时数分钟。聊天检查用模拟响应，无需提供密钥。最后一条命令用于手动检查子路径：在预览地址后加 `/rickym.github.io/`，试一下直达文章、刷新、搜索、进出岛和手机窄屏布局。从根路径预览前请重新构建。

## GitHub Pages 发布与回滚

1. 在仓库 **Settings → Pages → Build and deployment → Source** 选择 **GitHub Actions**。未启用或仍从分支发布时，工作流会在运行摘要中说明跳过原因。完成设置后，到 **Actions → Pages → Run workflow** 选择 `main` 重新运行。
2. 拉取请求只做检查。推送到 `main` 或在 `main` 手动运行时，两种路径的检查都通过后才会按 Pages 配置构建并上传 `dist/`。如需覆盖部署路径，在 **Settings → Secrets and variables → Actions → Variables** 设置仓库变量 `BASE_PATH`，例如 `/` 或 `/rickym.github.io/`。通常留空即可。
3. 在 Actions 查看部署结果，打开部署报告给出的地址，核对文章直达链接、搜索、模型和相册。检查通过与发布成功是两个步骤。
4. 需要回滚时，从最新 `main` 新建分支，运行 `git revert <引入问题的提交>`，本地复测后提交拉取请求。合并回 `main` 后确认新部署成功，并在原网址刷新复查。若只是部署服务临时失败，确认配置后手动重跑 `main` 即可。
