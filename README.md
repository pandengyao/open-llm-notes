# 开源大模型笔记 · Open LLM Notes

[English](README.en.md) · [贡献指南](CONTRIBUTING.md) · [审阅记录](docs/review.md)

一个从选题开始写的技术笔记站。可以从首页图解、栏目或术语搜索进入同一个选题，不必按顺序学习。

当前目录有 **64 个选题，0 篇已发布文章**。`ToDo` 表示还没有可公开阅读的正文。缩略图只用于辨认选题，不代表模型配置或实验结果。`knowledge.json` 只包含已审核发布的文章，不收录题名占位。

| 栏目 | 选题 | 入口 |
| --- | ---: | --- |
| 热门模型 | 8 | `models/` |
| 模型结构 | 18 | `structure/` |
| 工程实现 | 13 | `systems/` |
| 后训练 | 7 | `post-training/` |
| Agent | 18 | `agent/` |

首页按 19 个分组展示 56 张技术选题图卡，模型结构从 Transformer 开始。8 个模型题名只在「热门模型」中单列，尚无可对比的已发布档案。34 个兼容地址不单独计数：33 个指向合并后的选题（如 `vit/` 跳转至 `vlm/`），`models/files/` 返回模型总览。英文入口 `/en/` 只列独立完成审核的英文稿件。

## 浏览与搜索

首页的栏目名和图标可直接进入栏目；窄屏点右上角「目录」展开侧栏。通过首页图卡进入选题时，返回链接会指向原图卡。按 `/` 或 `Ctrl/⌘ + K` 搜索，方向键选择、回车打开；仅在当前标签页保留最近一次查询，可随时清空。右上角主题按钮左侧的 `EN` / `中文` 可切换同篇文章的语言版本；没有对应英文稿时，`EN` 打开英文首页。至少两份有配置依据的模型档案正式发布后，模型页才显示对比入口。

## 在本地运行

使用 Node.js 24 或更高版本、npm 和 Python 3.10 或更高版本。站点基路径为 `/open-llm-notes/`，在开发和构建预览中均保留。

```sh
npm ci
npm run dev -- --host 127.0.0.1 --port 4491
```

打开 [本地首页](http://127.0.0.1:4491/open-llm-notes/)。切换试读开关前先停止原开发服务器；如果正在后台运行，使用 `npm run dev -- stop`。

## 写第一篇

准备视频时，从第一步就一起设计画面和口播。每篇配一段 2–5 分钟的短视频，图文沿用同一条推导线，也能独立阅读。见[声画制作指南与 Tokenizer 验证示例](docs/video.md)。

1. 在 [目录](src/data/catalog.ts) 找到选题 ID。中文正文放在 `src/content/topics/zh/<id>.mdx`，中文标题与短导航名由目录提供；英文稿放在 `src/content/topics/en/<id>.mdx`。
2. 按[模板与审稿说明](CONTRIBUTING.md)设置 `state: draft`，用 `NOTES_PREVIEW=1 npm run dev -- --host 127.0.0.1 --port 4491` 在本机试读。支持 MDX、SVG、Svelte、KaTeX、代码、来源和页内目录。
3. 送审时改成 `review`。只有对应该语言、该版本的人工审阅记录和 `published` 状态同时具备时，正文才进入站点与索引。构建不会因为试读开关而收录草稿。不要把非公开文件放在 `public/`。

## 验证

```sh
npm run check
npm test
npm run build
python3 scripts/check-pages.py
npm run preview -- --host 127.0.0.1 --port 4492
```

[本地构建预览](http://127.0.0.1:4492/open-llm-notes/)使用 `dist/`。可选浏览器检查见[贡献指南](CONTRIBUTING.md)。[Pages 工作流](.github/workflows/deploy.yml)对 `main` 推送或手动触发执行检查和部署，本地命令不会发布。

**维护与署名：** [项目仓库](https://github.com/pandengyao/open-llm-notes) · [资产与第三方声明](NOTICE.md)
