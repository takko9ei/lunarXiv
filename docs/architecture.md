# lunarXiv 架构

## 内容与校验

每篇论文目录有两层 Markdown 内容。现有 12 篇的元数据和网站内容沿用从 `data/papers.json` 迁移得到的 `index.md`。

| 文件 | 内容与用途 |
| --- | --- |
| `content/papers/<id>/index.md` | 唯一的 YAML 元数据来源。首页取此处的摘要节选，详情页展示此处的摘要及预览小节 |
| `content/papers/<id>/full.md` | PDF 专用 Markdown，从摘要开始。PDF 的标题、作者和关键词继续读取 `index.md` |

| YAML 字段 | 要求 |
| --- | --- |
| `id` | 必填字符串。用引号包起编号，例如 `"4603.00442"`。格式为 `YYMM.五位序号`，月份为 `01–12`，序号为 `00001–99999`。与目录名一致且全站唯一 |
| `title` | 必填非空字符串 |
| `authors` | 必填非空字符串数组，顺序即发表时的署名顺序 |
| `date` | 必填，`YYYY-MM-DD` 格式的有效日期。建议加引号 |
| `keywords` | 必填字符串数组，可写 `[]` |
| `subjects` | 可选字符串数组，可写 `[]` |
| `doi` | 必填，支持 DOI 编号或 HTTP(S) URL。保留原始 DOI 文本 |
| `status` | 可选非空字符串，例如 `submitted` 或 `accepted` |

`index.md` 的 YAML 由一对 `---` 界定。两份 Markdown 正文均从有内容的 `## 摘要` 开始，接至少一个有内容的二级正文小节，最后以 `## 参考文献` 收尾。迁移稿的预览沿用 `## 正文` 和空参考文献小节。两种输出都省略空参考文献小节。Markdown 的原始 HTML 按文本处理。

`npm run new-paper` 在新目录中同时创建 `index.md` 和 `full.md`。编号前四位取论文日期的两位年份和月份。同月从 `00001` 起，后续取当前已有最大序号加一，不复用空号。使用 `--date` 指定故事内日期，使用 `--id` 选择同月的空闲编号。脚手架通过独占创建目录避免覆盖已有稿件。

### 全文警告与构建报告

全文篇幅阈值为 **2,400 个 Unicode 字母或数字**，每个汉字计一字。计数涵盖 Markdown 中摘要与正文的行内可见文字，包括标题和表格单元格，排除标点、空白、围栏代码块和参考文献。该值用于提示两页篇幅风险，实际页数取决于标题、分栏、图表及字体，以生成的 PDF 为准。

| 警告代码 | 触发条件 | PDF 正文来源 |
| --- | --- | --- |
| `missing-full-text` | 全文文件缺失 | `index.md` 的预览 |
| `short-full-text` | 全文字数低于阈值 | 有效全文仍用 `full.md`，空文件使用预览 |
| `invalid-full-text` | 非空全文的 Markdown 章节结构未通过校验 | `index.md` 的预览 |

校验命令和两种构建模式均在终端输出全文警告。成功的构建将报告写入 `dist/build-report.json`，包含阈值、PDF 开关及逐篇记录的 PDF 内容来源、可解析的全文字符数和警告。跳过 PDF 时，报告中的来源指下一次启用 PDF 时将使用的文件。

## 构建与访问

1. Node.js 读取并校验 YAML 字段、有效日期、目录名、全局编号唯一性与 Markdown 章节结构。失败时以非零状态退出，错误指出对应文件。
2. 论文按日期倒序排列，同日按编号倒序。首页生成含摘要节选的全量静态列表，详情生成静态预览 HTML。首页搜索读取轻量的 `papers-index.json`，按全部元数据做分词匹配，再筛选已有列表项。详情预览和未筛选列表可在禁用 JavaScript 时阅读。
3. 构建拷贝原有 CSS 和图片，并生成 `sitemap.xml`。网页内路径使用站点相对链接，可托管到 `/lunarXiv/` 或本地服务器根目录。规范链接和 sitemap 默认指向现有 Pages 地址，可用 `SITE_URL` 覆盖。旧 `detail.html?id=<id>` 由构建生成兼容页，有效编号跳转到 `papers/<id>/`。
4. 启用 PDF 时，构建在临时目录渲染独立的 IEEE conference 打印 HTML，由 `puppeteer-core` 驱动无头 Chromium 生成 `assets/pdf/<id>.pdf`，沿用原有下载路径。
5. 构建成功后将完整产物放入 `dist/`。校验或打印失败时保留上次成功构建的产物。GitHub Actions 的 CI 走省略 PDF 的构建路径，Pages 工作流则上传包含每篇论文 PDF 的完整站点。

## PDF 排版

采用独立的 HTML 模板和 `scripts/ieee.css`。现有 Markdown 渲染器和 Chromium 打印管线可直接处理中文和分页，继续使用锁定的 npm 依赖。Linux x64 从 npm 包解压浏览器到构建临时目录，其他平台使用 `LUNARXIV_CHROMIUM_PATH` 指定本机 Chrome 或 Chromium。

US Letter 纸张使用 3.5 英寸正文栏和 0.25 英寸栏距，标题、署名和站内单位 Yachiyo University 通栏居中。Abstract、Index Terms 和 References 使用英文标签，标题、作者姓名和正文保留原文，正文可在中文标题旁配英文，如 `## INTRODUCTION / 引言`。英文字形优先使用 Times New Roman 或 Liberation Serif，中文回退到 Noto Serif CJK SC，部署环境安装 `fonts-noto-cjk`。排版自动添加罗马数字章节号、方括号参考文献编号和页脚页码。尺寸参考 [IEEE 双栏会议论文示例](https://ewh.ieee.org/conf/ius_2012/fileadmin/downloads/Forms/IEEE_conf_examplepaper.pdf)。

打印时禁用页面脚本，资源限制为本次构建内的文件和内联数据。图表、公式及引用的 Markdown 约定见[写作规范](writing-guide.md)。

### 旧版 PDF

仓库原先的三份独立排版英文稿可从迁移前的 Git 版本查阅。
