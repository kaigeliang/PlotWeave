# 给真实图表加一句图注

> 把这张气温图原样放进分享材料。2020 年红线大约在 0.96，我能把它标成那一年的年均值吗？

**红线对应平滑趋势，年均值要看黑色方块。** 我们在 2026 年 12 月 12 日（UTC）从 [NASA GISS 图表页](https://data.giss.nasa.gov/gistemp/graphs_v4/) 下载了同一张图的 [PDF](https://data.giss.nasa.gov/gistemp/graphs_v4/graph_data/Global_Mean_Estimates_based_on_Land_and_Ocean_Data/graph.pdf) 和 [CSV](https://data.giss.nasa.gov/gistemp/graphs_v4/graph_data/Global_Mean_Estimates_based_on_Land_and_Ocean_Data/graph.csv)。先用 PlotWeave 0.1.0 读图，记录两条曲线输出的摘要，再取表对照。两个数值都是相对 1951–1980 年的温度距平。

| 2020 年 | 从 PDF 核对 | 随图发布的表格 |
|---|---|---|
| 红线，平滑趋势 | 0.961 °C，状态 `exact` | `Lowess(5)` 为 0.96 °C |
| 黑线，年均值 | 查询返回 `unsupported`，`value` 留空 | `No_Smoothing` 为 1.01 °C |

可以把图注写成“按 NASA GISTEMP v4 配套数据，2020 年全球年平均温度距平为 1.01 °C，同年平滑趋势值为 0.96 °C”。这里的 **1.01 来自表格**。如果用户只提供 PDF，助手应指出缺口，不能把红线读数改名当作年均值。图例和单位由读图的人或 Agent 判断。工具负责取图、采样和报告证据。

## 这次 Agent 做了什么

1. **看图边界。** 默认选区保留了图例和数字，漏掉了标题和纵轴单位。对照原文后改用 `--page 1 --crop 0,0,813,432`，只在最右边留出 0.6 PDF 点空白。`extract --check --require-vector` 给出 544 个路径元素、0 个嵌入位图。检查导出的 `page/p1-f1-reference.png` 与 `page/p1-f1-render.png` 时，应特别看左侧单位、负号和图例。
2. **认清图例。** `inspect` 找到四条候选路径。灰色还可能属于置信区间或图例边框。此版黑色长路径为 18，红色长路径为 165。按颜色及线段数筛选后，每条只剩一个候选。
3. **补上标定。** 自动标定返回 `null`。在 1540 × 819 的参考图上，按印刷刻度手动对齐。横轴 1880、2020 对应像素列 240、1435，纵轴 1.25、−0.5 对应行 120、688。两个坐标轴均为线性。只分析刻度覆盖的 1880–2020 区间。两条线均沿用默认颜色容差 65。
4. **查数并交接。** 首次 `audit --at 2000` 时，红线的两个相邻采样点约为 (1999.9665, 0.4993) 和 (2000.0837, 0.5023)。`between` 保留这两个点。对照原 PDF，分别对两个复核包运行 `verify --at 2020`。两份文件均可复算，只有红线的这一列通过了读数核对。

## 没通过的部分有多大

| 1880–2020 区间 | 通过列数 | 覆盖率 | 通过列的平均绝对差 | 通过列的最大绝对差 |
|---|---:|---:|---:|---:|
| 红色平滑线 | 1,173 / 1,196 | 98.08% | 0.00228 °C | 0.00788 °C |
| 黑色年均线 | 66 / 1,196 | 5.52% | 0.00229 °C | 0.00696 °C |

黑线带有密集的黑色方块，许多列还遇到黑色图例或边框。847 列的路径和像素不一致，282 列存在歧义，1 列只有像素。**这张图的黑线不适合用当前默认流程自动取数。** 仅比较已通过列的误差会掩盖这一点。

只对非空的 `value` 计误差。为比较图上两年之间的几何位置，评分脚本将参考表的相邻年度条目用直线连接到每个实际横坐标，未填补工具的任何空白。表格只保留两位小数，标定也取整到像素。差异衡量图与表的相符程度，不能用来表示气温测量精度。相邻像素高度相关，这里只有一张图、两条曲线。算法开发中用过同一绘图软件生成的合成示例。

## 把表格放到最后再打开

[脚本](../bench/gistemp.py) 使用 Python 3.10+ 标准库、Node.js 22+ 和 0.1.0 的打包 CLI。请在当前仓库构建后执行，也可把[脚本](../bench/gistemp.py)和[结果](../bench/results/gistemp.json)按相同的相对路径放进 0.1.0 完整包。先读 PDF。脚本第一步没有 CSV 输入，也不发起网络请求。

```sh
D="$(mktemp -d)"
URL="https://data.giss.nasa.gov/gistemp/graphs_v4/graph_data/Global_Mean_Estimates_based_on_Land_and_Ocean_Data/graph"
curl -fsSL "$URL.pdf" -o "$D/graph.pdf"
python3 bench/gistemp.py audit "$D/graph.pdf" "$D/check"
```

接着下载 CSV，比较结果，并从保留的黑线复核包单独检查 2020 年。

```sh
curl -fsSL "$URL.csv" -o "$D/graph.csv"
python3 bench/gistemp.py compare "$D/graph.csv" "$D/check"
cmp "$D/check/comparison.json" bench/results/gistemp.json
node dist/plotweave/scripts/plotweave.mjs verify "$D/check/annual/review.zip" --source "$D/graph.pdf" --at 2020
```

[原始版本及结果摘要](../bench/results/gistemp.json) 记录 PDF、参考表、两份采样 CSV 的 SHA-256。NASA 会更新文件。默认情况下，版本变化会中止复现。对新版本重新核实坐标、尺寸、图例和颜色后可在第一步加 `--checked-layout`，确认对应表版本后在第二步加 `--checked-pair`。此时得到的是一次新实验，应另存结果，不能期待 `cmp` 通过。仓库只存代码和派生摘要，不转存原图或整张表。

数据来源为 [GISTEMP Team, 2026. GISS Surface Temperature Analysis, version 4. NASA Goddard Institute for Space Studies](https://data.giss.nasa.gov/gistemp/)，访问于 2026 年 12 月 12 日 UTC。数据方法见 [Lenssen 等，2024，A GISTEMPv4 observational uncertainty ensemble](https://doi.org/10.1029/2023JD040179)。本例为 PlotWeave 自测。
