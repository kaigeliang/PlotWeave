# 两种演示方式

[完整无声字幕视频](https://github.com/kaigeliang/PlotWeave/releases/download/v0.1.0/PlotWeave-demo.mp4) · [下载离线包](https://github.com/kaigeliang/PlotWeave/releases/download/v0.1.0/PlotWeave-0.1.0.zip) · [合成样本](../examples/TideLab.pdf)

## 打开 PDF 看图

1. 双击 `dist/PlotWeave.html`。工作台会打开两页示例。点击第一张图，切到「SVG 转换」。这张图有 87 个路径元素，0 个图像元素。路径数包含字形和裁剪对象。
2. 切换「原图」「回渲」「差异」。点击「下载 SVG」保留原生对象。点「整份 PDF 导出 SVG」会得到五张图和清单。
3. 选中图二。原图包含位图，可以保留渐变，也可以选「彩色分层描摹」，将色层上限设为 8。注意轮廓可编辑后，原有渐变会变成色块。
4. 回到图一，打开「曲线核对」。检查蓝色路径 21 的横轴 0–12、纵轴 0–100。切换「只看原图」，观察 N/A 白块下面的橙色虚线。横坐标约 6.496 时有路径读数、没有可见读数。
5. 点击「导出已核对曲线 SVG」。结果是两段蓝线，遮挡处保留缺口。将复核包 ZIP 交给另一位同学，后者可以拖回工作台重新计算，在需要处单独记录手工点。

## 让 Agent 交付可核对的结果

执行 `node examples/agent.mjs`。输出目录里的 `figures/manifest.json` 记录哪些图含位图。`blue/samples.csv` 保存可见、路径、手工及最终读数，`blue/review.zip` 可在工作台直接打开。对照 [四条命令和返回结果](AGENT.md)。

## 重制首页媒体

媒体采用离线版实际截图、真实下载件、CLI 输出和解说文字。鼠标标记及打字节奏在剪辑时添加。图形和数值来自随仓库提供的样本，演示时长经过剪辑，不用于性能计时。

在已构建的源码目录中，使用桌面 Chrome、FFmpeg、含中文的系统字体和可选的 Gifsicle。`dist/scene` 应为新目录。使用 Playwright 自带浏览器时，为相应命令设置 `CHANNEL=bundled`。

```sh
node examples/agent.mjs dist/scene
node scripts/showcase/capture.mjs
node scripts/showcase/render.mjs
```

脚本会校验两种入口的 CSV 一致，检查导出文件及复核包，再生成首页的两段动图和 `dist/PlotWeave-demo.mp4`。不同操作系统的字体和光栅化细节可能略有区别。
