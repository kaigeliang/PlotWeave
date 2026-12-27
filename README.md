# PlotWeave

**从论文 PDF 提取 SVG，核对曲线读数，把看不见的部分留空。**

[下载离线版](https://github.com/kaigeliang/PlotWeave/releases/latest) · [观看 94 秒中文演示](https://github.com/kaigeliang/PlotWeave/releases/download/v0.1.0/PlotWeave-demo.mp4) · [Agent 使用示例](#让-agent-来做) · [评测与复现](docs/EVALUATION.md) · [MoonBit 核心库](https://mooncakes.io/docs/kaigeliang/plotweave)

**明早组会，只收到一份 PDF。** 导师问“图一的蓝线在 6.5 和 7.5 小时都超过 70 了吗？”你需要把原图放进幻灯片，还得让同学能复核这两个读数。

[![合成案例。从导师的问题出发，提取原图，发现遮挡，核实两个时刻的读数，交付一页组会报告](docs/images/studio.gif)](docs/DEMO.md)

[跟做一遍](docs/DEMO.md) · [下载组会案例和证据](https://github.com/kaigeliang/PlotWeave/releases/download/v0.1.0/TideLab-case.zip) · [查看最终组会页](docs/images/meeting.png) · [下载可编辑 PPT](https://github.com/kaigeliang/PlotWeave/releases/download/v0.1.0/TideLab.pptx)

**7.5 小时能确认，6.5 小时要留空。** 前者从 PDF 路径读到 74.72，从可见像素估读到 74.64。后者的路径虽然还在，白色的 N/A 注释却把蓝线遮住了。案例数据由项目生成。

## 你能从一份 PDF 得到什么

- **提取原图**　打开 PDF，自动定位图表，也可手动框选。导出原有曲线和字形轮廓，列出仍含位图的 SVG。用原图、回渲图和差异图检查细线、公式与图例。
- **转换图片**　黑白线稿可描摹成带孔洞的路径。彩色图按色层拆分，渐变会近似。原始素材是位图时，保留原图往往更清楚。
- **核对数据**　对单值 XY 曲线，同时检查 PDF 描边路径和页面上可见的像素。导出带状态的 CSV、只含通过区段的透明 SVG 和可在另一台电脑复算的 ZIP。

## 让 Agent 来做

> 用 $plotweave 把 TideLab.pdf 的图都导出为 SVG，标出哪些含位图。图一蓝线在 6.5 和 7.5 小时都超过 70 了吗？请附上可以复核的文件。

[![Agent 逐步选择蓝色路径、导出五张 SVG、查询横坐标并用原件验证复核包](docs/images/agent.gif)](docs/AGENT.md)

Agent 取出五张 SVG，标出两张含位图的文件。6.5 小时两侧，路径读数为 70.64 和 70.87，核对状态都是 `path_only`。CSV 的 `value` 保持空白，导出的曲线在此处断开。复核人拿到原 PDF 和对应 ZIP，可以自己查询另一个时刻。

上面是实际 CLI 调用和输出的节选。用 [相同 PDF](examples/TideLab.pdf) 和 [四步脚本](examples/agent.mjs) 可以离线重跑，对照 [这次的记录](examples/trace.json)。脚本不需要模型密钥。想了解它和让 Agent 看图重画的差异，见 [六张图的直接对照](docs/WHY.md)。

**换成真实图表呢？** 在 [NASA 气温图的复核案例](docs/GISTEMP.md) 里，Agent 先发现默认选区漏掉了纵轴单位，随后查出红线是平滑趋势。2020 年的黑色年均值未通过读图核对，最终从原始配套表查得。案例附实际命令、覆盖率和失败记录。

## 立即试用

下载 [PlotWeave 0.1.0 完整包](https://github.com/kaigeliang/PlotWeave/releases/download/v0.1.0/PlotWeave-0.1.0.zip)，解压后进入包含本 README 的目录。想先看结果，可以直接打开 `examples/TideLab/Report.pdf`，按[案例指引](examples/CASE.md)对照原件。

| 想做什么 | 如何开始 |
|---|---|
| 在浏览器试用 | 双击 `dist/PlotWeave.html`。内置两页合成 PDF，无需服务器、账户或联网。建议使用桌面 Chrome。 |
| 重跑 Agent 案例 | 安装 Node.js 22 或更高版本，执行 `node examples/agent.mjs`，结果写入新的 `dist/agent-…` 目录。 |
| 交给 Codex 或其他 Agent | macOS / Linux 上运行 `bash scripts/install-agent.sh`，将 `~/.local/bin` 加入 PATH。在新会话里使用 `$plotweave`。其他工具可直接调用 CLI。 |
| 复用 MoonBit 算法 | 执行 `moon add kaigeliang/plotweave@0.1.0`，参考 [库用法](README.mbt.md) 和 [可运行示例](src/example/main.mbt)。 |

### 命令行

已安装 CLI 时，在项目根目录执行以下命令。也可以把 `plotweave` 换成 `node dist/plotweave/scripts/plotweave.mjs`。每次选择一个新的输出目录。

```sh
plotweave inspect examples/TideLab.pdf --page 1
plotweave extract examples/TideLab.pdf --out figures --check
plotweave audit examples/TideLab.pdf --page 1 --figure 1 --path 21 --at 6.5 --out blue
plotweave verify blue/review.zip --source examples/TideLab.pdf --at 7.5
```

路径编号 21 只适用于这张示例图。处理新论文时先看 `inspect`，确认曲线、坐标方向、对数轴和标定范围。`--check` 会额外写出三张 PNG。想让流水线在特定条件下停下来，可用 `--require-vector`、`--max-mae` 和 `--require-complete`。[完整命令和状态码](docs/AGENT.md)

### 从源码构建

GitHub 自动生成的 Source code 压缩包不含编译产物。以下命令会在独立缓存中安装 MoonBit（固定为 `moonc 1.0.0-rc3+59b6157b9`），保留系统工具链。应用构建需要 Node.js 22+。运行原生测试还需要 C 工具链。

```sh
git clone https://github.com/kaigeliang/PlotWeave.git
cd PlotWeave
bash scripts/bootstrap.sh
npm ci --ignore-scripts --no-audit --no-fund
npm run build
node examples/agent.mjs
```

```sh
# 在已有 Chrome 的开发机上
npm test

# 或安装 Playwright 自带的 Chromium 再测试
npx --no-install playwright install chromium
CHANNEL=bundled npm test

# 只检查发布到 Mooncakes 的内容
source scripts/toolchain.sh
moon run --target native src/example
python3 scripts/check-package.py
```

[持续集成](https://github.com/kaigeliang/PlotWeave/actions/workflows/ci.yml) 对 native、JS、Wasm、Wasm GC 执行检查、构建、单测和示例，随后验证离线网页、命令行、复核包与实际发布清单。

## 做过哪些验证

| 问题 | 结果 | 能说明什么 |
|---|---|---|
| 自动框选能找到多少图表？ | 100 篇公开论文，50 篇开发、50 篇留出。留出集 217 个图表匹配 201 个，额外检测 19 个。IoU ≥ 0.5 时 F1 为 **0.920** | 衡量区域定位。按图和表合并计数。 |
| 导出的 SVG 能显示吗？ | 在 430 个候选区域上，Chrome 和命令行回渲均非空。127 个 SVG 含位图 | 非空仍可能存在裁切或字体差异。 |
| 看截图重画是否一样准？ | 6 张合成折线图的蓝线平均交并比，读取 PDF 对象 **98.32%**，开发助手目测截图后重画 **94.78%** | 输入信息不同。仅是一次受控案例，其他 Agent 也可以直接解析 PDF。 |
| 会把遮挡误报成数据吗？ | 72 条新合成曲线上通过 93.70% 的列。配对干扰样本中，遮挡内部 10,440 列均未自动填值 | 合成测试，只覆盖指定干扰。通过率不代表准确率。 |

[评测方法、逐项结果与失败案例](docs/EVALUATION.md) · [离线交互对照](https://github.com/kaigeliang/PlotWeave/releases/download/v0.1.0/Accuracy.html) · [精度对照实验](docs/WHY.md) · [真实需求与相关工具](docs/LANDSCAPE.md) · [算法和限制](docs/METHODS.md)

## 项目结构与边界

[MoonBit 核心](src/) 实现区域定位、刻度推断、矢量采样、像素跟踪、冲突判断、坐标查询和分色轮廓。MuPDF 负责解析 PDF、光栅化和原生 SVG 输出。浏览器和 CLI 共用 [MoonBit 应用层](src/browser/)，负责 PDF 坐标与刻度解析、候选路径排序、像素合成、选区裁剪、手动修正、导出判定与复核包比对。JavaScript 连接 MuPDF、浏览器和文件系统。[评测计算](src/browser/evaluation/) 单独编译，参考数据不进入应用。CLI 用独立的 resvg 检查导出结果。

没有 OCR。扫描图需要手动标定。原生导出将文字转成字形轮廓，交叉裁剪边界的对象可能保留框外内容。**请勿用裁剪做脱敏。** 复核包含图像、参数和图形数据。使用者应确认素材授权，分享前检查内容。本地运行的工具不会上传文件，上层 Agent 的文件处理方式取决于它的配置。

核心库采用 [MIT](LICENSE)，集成应用、CLI 和 Skill 采用 [AGPL-3.0-or-later](licenses/AGPL-3.0.txt)。本项目使用 AI 辅助开发。第三方组件、源码位置和修改说明见 [NOTICE](NOTICE.md)。
