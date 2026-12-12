# PlotWeave · 源码、归属和许可

## 范围

- **MIT** 适用于独立 MoonBit 库和示例（`src/` 下除 `src/browser/` 以外的包）、`README.mbt.md`、`moon.mod`。许可原文见 [LICENSE](LICENSE)。Mooncakes 上的 `kaigeliang/plotweave` 只含这一部分，使用方提供页面图元、RGBA 像素或线段。
- **AGPL-3.0-or-later** 适用于本仓库其余第一方应用代码、浏览器适配、集成 CLI 与 Skill、构建脚本、演示和测试工具。Copyright © 2026 PlotWeave contributors。完整条款见 [licenses/AGPL-3.0.txt](licenses/AGPL-3.0.txt)。软件按现状提供，没有任何保证。此范围内打包的第三方组件保留各自的许可。
- 版本 0.1.0 的应用对应源码、修改和构建脚本可在 [版本源代码](https://github.com/kaigeliang/PlotWeave/tree/v0.1.0) 取得。从项目根目录执行 `npm ci --ignore-scripts`、`bash scripts/bootstrap.sh`、`npm run build` 即可生成本地网页和 CLI。具体版本在 `package-lock.json` 与 `scripts/toolchain.sh` 中。离线分发包也附有本项目源代码与这些说明。
- 页面区域合并、坐标标定、颜色跟踪、矢量采样、可见性核对、轮廓提取和像素比较在本项目内实现。分色轮廓模块从开发过程中的早期线稿原型扩展。开发过程使用 AI 协助设计、实现、测试和文档。评测中的一次目测重画也由开发助手完成，详见 [实验协议](bench/redraw/PROTOCOL.md)。

## 运行时第三方组件

| 组件 | 在本项目中的作用与源码 |
|---|---|
| MuPDF / MuPDF.js 1.28.6，Artifex Software, Inc. | AGPL-3.0-or-later。[相应源代码及子模块](https://github.com/ArtifexSoftware/mupdf/tree/da5f5eb890d7b3fb76903160b5f7f48ba1301492) 与 [WASM 构建](https://github.com/ArtifexSoftware/mupdf/tree/da5f5eb890d7b3fb76903160b5f7f48ba1301492/platform/wasm)。提供 PDF 解码、图元、渲染、图像编解码及原生 SVG 输出设备。2026-12-13 在 [构建适配](scripts/runtime.mjs) 中为借用的 shade 增加引用持有，并改写加载路径。没有修改上游 WASM 二进制。 |
| fflate 0.8.2 | [MIT](licenses/fflate.txt) · [源代码](https://github.com/101arrowz/fflate/tree/v0.8.2)。离线 ZIP 读写。 |
| @resvg/resvg-wasm 2.6.2 | [MPL-2.0](licenses/MPL-2.0.txt) · [对应源代码](https://github.com/thx/resvg-js/tree/9ca058462ac529120c8cc84ddcd6fef644cc5406)。CLI 的独立 SVG 回渲。 |
| resvg-wasm 0.5.0 | [MPL-2.0](licenses/MPL-2.0.txt) · [对应源代码](https://github.com/bpowers/resvg-wasm/tree/24346cd338a4aaf12c0d01b22da16e6efe4ada69)。主回渲器失败时仅对不含 image 元素的 SVG 尝试。两套 resvg 文件均未修改，只在打包时更改文件名。 |
| MoonBit core | 编译输出包含 MoonBit 标准库代码。[许可证](licenses/MoonBit-core-LICENSE) 和 [上游声明](licenses/MoonBit-core-NOTICE)。 |
| DejaVu Sans | [字体许可](licenses/DejaVu.txt)。合成 PDF 中嵌入了字形子集。 |

Playwright、PptxGenJS、Matplotlib、NumPy、FFmpeg 和可选的 Gifsicle 用于测试或制作示例，不随应用安装。`TideLab.pdf` 和重画对照曲线均为项目生成的合成数据。演示片使用 [Kokoro 中文模型](https://huggingface.co/hexgrad/Kokoro-82M-v1.1-zh) 与 [sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx) 在本地生成中文旁白，不分发模型文件。

## 研究材料

真实论文的版面评估使用 [AllenAI PDFFigures 2.0 conference 标注](https://github.com/allenai/pdffigures2/tree/3d7ad46753d4a315cccd1c2bcab398380e88c534/evaluation/datasets/conference)。仓库只分发自测预测、派生指标、公开地址和摘要，不分发这些论文的原文、截图或标注副本。请遵守各来源的使用条件和引用要求。
