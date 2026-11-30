# lunarXiv

**「超かぐや姫！」** 的粉丝向静态论文归档站，沿用 arXiv 风格，收录作品世界观内的虚构论文。首页按论文日期倒序显示全量列表，可按编号、标题、作者或其他元数据搜索。每篇论文都有独立详情页与 PDF 下载链接。

A static, arXiv-style archive of fictional papers from the world of **「超かぐや姫！」** (Cosmic Princess Kaguya).

[访问 lunarXiv](https://takko9ei.github.io/lunarXiv/)

## 本地构建

需要 Node.js 24 和 npm。Linux x64 使用 npm 依赖自带的无头 Chromium。PDF 需要系统有可用中文字体，推荐 Noto Serif CJK SC。在 Debian 或 Ubuntu 上可通过 `sudo apt-get install fonts-noto-cjk` 安装。

```sh
npm ci
npm run build
python3 -m http.server --directory dist 8000
```

打开 <http://localhost:8000/> 预览。依赖、浏览器运行库和字体准备好后，构建及预览可在断网环境中运行。macOS、Windows、Linux ARM64 或需要自定义浏览器的环境，可通过 `LUNARXIV_CHROMIUM_PATH` 指定本机 Chrome 或 Chromium 可执行文件的绝对路径。

- `npm run validate` 检查论文元数据、网站预览和 PDF 全文，并列出全文缺失或篇幅不足的警告。
- `npm run build -- --skip-pdf` 生成静态站并省略 PDF 下载链接，适合快速预览和 CI。
- `npm run build` 生成完整站点，含每篇论文的 IEEE conference 风格 PDF。构建报告见 `dist/build-report.json`。

## 目录

| 路径 | 用途 |
| --- | --- |
| `content/papers/<id>/index.md` | 论文的 YAML 元数据和网站预览 |
| `content/papers/<id>/full.md` | PDF 使用的 Markdown 全文 |
| `scripts/` | 校验、渲染、PDF 生成和投稿脚手架 |
| `css/`、`assets/image/`、`js/` | 站点样式、静态图片、搜索和页脚交互 |
| `dist/` | 可部署的首页、独立详情页、PDF、元数据索引和 sitemap，已加入 Git 忽略列表 |
| `.github/workflows/` | CI 和 GitHub Pages 发布工作流 |

详见 [架构与数据流](docs/architecture.md)和[写作规范](docs/writing-guide.md)。

## 投稿

```sh
npm run new-paper
npm run new-paper -- --date 2046-03-21
npm run new-paper -- --date 2046-03-21 --id 4603.00442
```

编号格式为 `YYMM.序号`，前四位取论文日期中的两位年份和月份。序号为五位数字，从 `00001` 开始。同月自动编号取已有最大序号加一，最大为 `99999`。日期默认为 UTC 当天，指定 `--id` 时编号月份需与日期一致。已有目录会保留原样。

在生成的 `index.md` 填写 YAML 中的 `title`、`authors`、`keywords` 和 `doi`，并在 Markdown 正文写摘要和预览。在同目录的 `full.md` 写 PDF 用的摘要、完整正文和参考文献。提交稿件前运行 `npm run validate`，并用 `npm run build` 查看双栏 PDF。

也可将排版后的稿件发送到 [lzh310@outlook.com](mailto:lzh310@outlook.com)，由站主审核发布。

## GitHub Pages 发布

1. 由仓库管理员在 GitHub 打开 **Settings → Pages → Build and deployment → Source**，手动选择 **GitHub Actions**。这一步需要仓库设置配合。[GitHub Pages 发布源说明](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site#publishing-with-a-custom-github-actions-workflow)
2. 分支推送和 PR 由 `ci.yml` 校验并构建静态站。推送到 `main` 时，`deploy.yml` 生成含 PDF 的完整站点，将 `dist/` 上传为 Pages artifact，并部署到 `github-pages` 环境。
3. 在 GitHub **Actions** 查看部署结果和站点地址。

## Fictional Content Disclaimer / 虚构内容声明

This site is a **fanwork** by **ameato9ei**. All articles, research data, and conclusions published here are **creative or fictional** and are **not** real scientific research. This site and its contents are **not** affiliated with any real academic institution, government, company, or research organization. Please distinguish clearly between fictional content and real science.

本站为 **ameato9ei** 的 **粉丝作品**。本站发表的所有文章、研究数据及结论均为 **创作或想象产物**，**并非**真实的科学研究报告。本站及站内内容与现实中任何真实的学术机构、政府、公司或科研组织 **均无关联**。请读者务必区分虚构内容与现实科学。

## 联系方式

- QQ 2575639107
- 小红书 hifianatomia0107
- Twitter ameato9ei
- 邮箱 lzh310@outlook.com

## About Updates / 关于更新

I plan to **keep updating** this project: adding new papers, improving the layout, and fixing issues as needed. The repository will be updated periodically. Star or watch the repo if you want to stay in the loop.

我会 **持续更新** 本项目：补充新论文、优化页面与交互、修复问题等。仓库会不定期更新，如需关注可 Star 或 Watch 本仓库。

计划添加英文适配，并将站点迁移至 lunarXiv168 同名组织的 GitHub Pages。

[GitHub 仓库](https://github.com/takko9ei/lunarXiv)
