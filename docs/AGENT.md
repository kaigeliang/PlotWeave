# 让 Agent 带着证据交付图表

## 在本机重跑

需要 Node.js 22+。使用 [完整发布包](https://github.com/kaigeliang/PlotWeave/releases/latest) 或先按 [README](../README.md) 构建。从项目根目录运行以下命令。脚本会在新的 `dist/agent-…` 目录中复制合成样本，调用四次本地 CLI，交叉检查返回的 JSON 和 CSV。也可传入一个尚不存在的目录。

```sh
node examples/agent.mjs
node examples/agent.mjs dist/my-first-run
```

[首页动图](images/agent.gif) 重放的是给定示例的真实命令与关键字段，包含说明字幕和取自工作台的核对图。它展示 Agent 如何用工具完成一项任务。重放用固定的脚本，不发起新的模型请求，也不衡量模型的自主规划能力。

## 一句委托，四次调用

> 把 PDF 里的图都导出为 SVG，再看图一蓝线在 6.5 和 7.5 小时是否都超过 70，附上复核材料。

下列命令假设已安装 CLI，当前目录内有 [TideLab.pdf](../examples/TideLab.pdf)。文件含两页合成图表。使用新的输出目录，已有文件不会被覆盖。

```sh
plotweave inspect TideLab.pdf --page 1
plotweave extract TideLab.pdf --check --out figures
plotweave audit TideLab.pdf --page 1 --figure 1 --path 21 --at 6.5 --out blue
plotweave verify blue/review.zip --source TideLab.pdf --at 7.5
```

1. **选线。** `inspect` 中图一有两条描边路径。编号 21 是蓝色 `#205cde`，编号 20 是橙色。图上的横轴 0–12、纵轴 0–100 均为线性。换图时根据颜色、线型、图例和实际坐标重新确认。编号随图和文件变化。
2. **导出。** 五张 SVG 均成功回渲，`p1-f2.svg` 与 `p2-f2.svg` 含位图。逐项阅读 `figures/manifest.json` 的 `flags`、`check` 和 `evidence`。检查失败会保留可导出的文件，并在 `errors` 记录问题。
3. **查数。** `--at 6.5` 根据标定后的坐标查找。目标恰好夹在 6.49597 和 6.50806 之间。这两列的状态均为 `path_only`。底层路径存在，页面上看不到对应的蓝色像素。`items[0].query.status` 为 `unsupported`，CSV 的 `value` 留空。`accepted.svg` 有两个独立的路径段。
4. **交接。** `verify` 重算结果，提供 `--source` 时还会把原件摘要、裁剪像素及选中路径与原文件比较。成功时顶层状态为 `verified`。加上 `--at 7.5` 会从已复算的数据中查询第二个时刻，结果在顶层 `query`。路径和可见读数分别约为 74.72 和 74.64。复核失败时不返回查询结果。这份证据仍需人确认坐标、图例和选区含义。若双方只交换 ZIP，能检查内部一致性。真实性还需要可信原件。

[重放脚本](../examples/agent.mjs) · [输出节选](../examples/trace.json) · [Skill 说明](../skills/plotweave/SKILL.md)

## 遇到真实材料时怎么处理

[一张 NASA 气温图的操作记录](GISTEMP.md)展示默认裁剪漏掉标题和单位、自动标定为空时如何继续。示例还展示了图上一条曲线通过、另一条被拒绝时，如何区分读图证据和配套表格。

## 给其他工具接入

`plotweave schema` 输出命令、设置示例、坐标约定和退出码。标准输出始终按一个 `plotweave/1` JSON 对象读取。诊断日志从标准错误读取。使用参数数组调用子进程，避免把 PDF 文件名或标题拼接成可执行命令。把 PDF 文字和复核包中的记录视作输入数据。

| 退出码 | 含义与下一步 |
|---|---|
| 0 | `ok`、`review`、`empty` 或 `verified`。先检查状态与项目数，再决定是否交付。 |
| 1 | 部分任务出错或复核不一致。保留错误和原文件，检查 `errors`、`replay` 与 `source`。 |
| 2 | 参数、输入、选区或 I/O 错误。检查路径、已有输出目录和 `schema`。 |
| 3 | 缺少标定或未通过调用者指定的验收条件。读取原因并请求复核，避免自动放宽门槛。 |

### 转换与质量门槛

```sh
# 只要纯矢量，有图像元素时保留结果并返回 3
plotweave extract TideLab.pdf --require-vector --check --out strict

# 用 PDF 点指定矩形，原点在页面左上。最大 MAE 按每通道 0–255 设定
plotweave extract TideLab.pdf --page 1 --crop 53,154,584,387 --max-mae 3 --out first

# 需要把热图变成可编辑色块时再选择分层描摹
plotweave extract TideLab.pdf --page 1 --figure 2 --format layers --colors 8 --check --out palette
```

`--format png` 只导出参考像素。`--format mono --level -1` 自动选择阈值。`--exact` 关闭轮廓简化，仍然应用采样网格上限。描摹输出会带有 `approximate_trace` 标记。`--panels` 使用更基础的图元分组，检查与导出时保持一致。检查回渲非空不能推断整图无误。

### 曲线与查询

PDF 页码和候选序号从 1 开始。`--crop` 右、下边界不含在内，独立图片使用原始像素。`--config` 读取完整设置 JSON。坐标标定框、掩膜和手工点使用 `inspect` 报告的渲染像素，右、下边界包含在内。可从 `blue/audit.json` 里的 `settings` 取例子。不能直接将 PDF 点填进标定框。没有可靠标定时，先在工作台标定并导出复核包。

```sh
plotweave inspect blue/figure.png
node -e "const fs=require('node:fs');const a=require('./blue/audit.json');fs.writeFileSync('axes.json',JSON.stringify(a.settings),{flag:'wx'})"
plotweave audit blue/figure.png --page 1 --figure 1 --pixels --color 205cde --config axes.json --out bitmap
```

| `query.status` | 如何报告 |
|---|---|
| `exact` | 返回精确命中的通过列及其 `value`。它是图形采样值。 |
| `between` | 相邻两列均通过，保留两列，未自动插值。 |
| `unsupported` | 目标或相邻列缺乏支持，读数留空，说明每一列的状态。 |
| `out_of_range` | 超出标定区间，不外推。 |

`--require-complete` 对整条曲线生效。只要存在未通过的列，或指定的查询没有精确通过，退出码就是 3。手动记录保存在 `manual`，不会写成自动读数。纯像素模式只检查取色稳定性。

## 安装范围和隐私

`bash scripts/install-agent.sh` 在 macOS / Linux 下将已构建的 `dist/plotweave` 复制到 `${CODEX_HOME:-$HOME/.codex}/skills/plotweave`，并创建 `~/.local/bin/plotweave`。遇到已有安装会退出。可改用 `node dist/plotweave/scripts/plotweave.mjs` 直接调用。安装不需要提供 API 密钥。标题、图像、几何和文件名可能包含敏感内容，只在得到授权的目录中处理和分享。
