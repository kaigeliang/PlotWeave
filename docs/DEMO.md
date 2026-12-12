# 组会前一晚

明早轮到你做组会汇报。导师发来一份 PDF，问图一里的蓝线在 **6.5 和 7.5 小时是否都超过 70**。你需要一张放大后清晰的原图，也要能说明结论从何而来。整个案例使用随项目提供的合成图表。

[观看 94 秒中文演示](https://github.com/kaigeliang/PlotWeave/releases/download/v0.1.0/PlotWeave-demo.mp4) · [下载组会案例](https://github.com/kaigeliang/PlotWeave/releases/download/v0.1.0/TideLab-case.zip) · [可编辑 PPT](https://github.com/kaigeliang/PlotWeave/releases/download/v0.1.0/TideLab.pptx) · [完整离线工具](https://github.com/kaigeliang/PlotWeave/releases/download/v0.1.0/PlotWeave-0.1.0.zip)

## 如果明天是你的组会

1. **原图从哪里来？** 双击 `dist/PlotWeave.html`，会看到 [TideLab.pdf](../examples/TideLab.pdf)。选「SVG 转换」，图一有 87 个路径元素，0 张位图。比较原图、回渲与差异，再下载。整篇导出共五张 SVG，其中两张含位图。
2. **两个路径读数都超过 70，为什么还要停下来？** 回到「曲线核对」，选中蓝色路径 21。核实横轴 0–12 小时、纵轴 0–100。勾选「只看原图」，会看到 N/A 白块。取消勾选，下面是一段橙色虚线。它表示 PDF 中的隐藏路径。6.5 小时两侧，文件里的路径值约为 70.64 和 70.87。图上无法据此确认是否超过 70。
3. **另一位同学怎么确认？** 打开案例中的 `blue/review.zip`，也可由 CLI 对照原件，再查 7.5 小时。该列路径读数 74.72，可见像素估读 74.64，两者均高于 70。导出的 `blue/accepted.svg` 保留中间的缺口，`blue/samples.csv` 记录被拒绝的原因。
4. **最后交付什么？** 打开 `TideLab.pptx`。标题、标记和结论可编辑，图形对象保留原生 SVG，并嵌入一张 PNG 作为兼容预览。报告由随仓库提供的示例脚本生成。它专门针对 TideLab 这页图，通用 CLI 不会自动替每篇论文下结论。

![组会页，7.5 小时的图上读数约为 74.7，6.5 小时无法确认](images/meeting.png)

## 复现本次任务

完整包里的 `examples/TideLab/` 和单独下载的案例包内容一致。[随包说明](../examples/CASE.md)列出每个文件的用法。

在完整发布包的根目录直接运行 `node examples/agent.mjs`。若需重新生成 PPT，请在源码目录安装开发依赖并构建，然后执行下列命令。输出目录 `dist/meeting` 应当尚不存在。使用其他目录时保持两个命令的参数一致。

```sh
node examples/agent.mjs dist/meeting
node examples/meeting.mjs dist/meeting
```

第一步真实执行四次命令，第二步重新比对两个时刻的证据后才生成幻灯片。在 `dist/meeting` 目录内也可单独运行以下命令。没有安装 CLI 时，请将 `plotweave` 换成 `node ../plotweave/scripts/plotweave.mjs`。

```sh
plotweave verify blue/review.zip --source TideLab.pdf --at 6.5
plotweave verify blue/review.zip --source TideLab.pdf --at 7.5
```

## 媒体的制作方式

首页短片和长片是合成情境演示。人物、组会和委托属于示例情节，未记录真实对话。视频使用应用实际截图、真实输出和一页汇报材料。为说明遮挡，先用选中路径的 240 段直线绘制局部，再切回同一坐标的原图。鼠标、文字输入、缩放和时间经过剪辑。时长不代表性能计时。命令重放使用固定脚本，不调用新模型。旁白为本地 [Kokoro v1.1 中文语音](https://huggingface.co/hexgrad/Kokoro-82M-v1.1-zh) 合成。

重制需要 Chrome、FFmpeg、中文字体、可选的 Gifsicle，以及支持中文字体的 PowerPoint 或 LibreOffice。先按上文生成组会文件。将 [sherpa-onnx 的 kokoro-multi-lang-v1_1](https://k2-fsa.github.io/sherpa/onnx/tts/all/Chinese-English/kokoro-multi-lang-v1_1.html) 模型目录保存在仓库外。运行示例时使用临时 Python 环境，保持 `dist/meeting/TideLab.pdf` 原文不被覆盖。

```sh
node scripts/showcase/capture.mjs
mkdir -p dist/walk/slide
soffice --headless --convert-to pdf --outdir dist/walk/slide dist/meeting/TideLab.pptx
pdftoppm -scale-to 1600 -png -singlefile dist/walk/slide/TideLab.pdf dist/walk/presentation
python -m pip install sherpa-onnx==2.0.4 soundfile numpy
python scripts/showcase/narrate.py /path/to/kokoro-multi-lang-v1_1
node scripts/showcase/render.mjs
```

不同系统上的字体和光栅化效果可能略有区别。分享前应检查幻灯片中的中文是否完整。

## 构建发布包

先完成上面的材料与[重画对照实验](EVALUATION.md)，将汇报页 PDF 另存为 `dist/meeting/Report.pdf`，保留原件 `TideLab.pdf`。将定稿视频及字幕置于 `dist/PlotWeave-demo.mp4` 与 `dist/PlotWeave-demo.zh.srt`。核实工作树和生成文件后，在项目根目录执行以下命令。

```sh
node bench/redraw/check.mjs
python3 scripts/release.py
```

打包脚本从当前 Git 提交读取源文件。浏览器工具、CLI、视频、交互实验和案例材料按文件清单加入。脚本在本机生成完整包、案例包和下载文件的 SHA-256 清单，同名生成物会被替换。它不会向远程服务发送文件。
