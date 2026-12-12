# 哪些结果可以复现

定位到一个图表、显示正确的 SVG、读准某个坐标，是三个不同的任务。下面的数字来自项目自测。实际失败也计入统计。没有用人工用户评价或跨模型排行榜来替代这些检查。

## 一、真实论文中的图表定位

从 [AllenAI PDFFigures 2.0 的 conference 数据集](https://github.com/allenai/pdffigures2/tree/3d7ad46753d4a315cccd1c2bcab398380e88c534/evaluation/datasets/conference) 取公开论文地址与标注。本次可复核的两个来源是 ICML 和 NeurIPS（标注中记作 nips），共 100 篇。另 50 篇 AAAI 未取得匹配的 PDF，没有纳入。数据有年代和领域偏差，不能外推到所有论文、商业报告或扫描档案。

按文档 ID 末段分组，1 到 5 用于开发，6 到 10 留出。100 个文件的 SHA-256 互不相同。使用开发集迭代后，在 [0ccb1f2](https://github.com/kaigeliang/PlotWeave/commit/0ccb1f20527e282a778415414208951c5e37101b) 固定定位逻辑，随后记录留出集预测。后续对导出与回渲的修改会使用整个集合检查。**回渲检查属于回归测试，不能称为未见数据上的盲测。**

对所有标注页计数，包含没有图的标注页。按标签 DPI 将矩形换算至每英寸 72 点，与同页预测框计算交并比 IoU。在阈值上用二分图最大匹配，一对一计数，避免一个大框同时命中多张图。按所有页汇总精确率、召回率和 F1。图与表合并计分，不要求分类。基线是项目内的 `locate_basic` 简单分组，未运行其他软件作为基线。

| 集合 | 标注页 | 标注数 | 预测数 | IoU ≥ 0.5 命中 | 精确率 | 召回率 | F1 @ 0.5 | F1 @ 0.8 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| 开发 50 篇 | 445 | 214 | 210 | 202 | 0.9619 | 0.9439 | 0.9528 | 0.8726 |
| 留出 50 篇 | 435 | 217 | 220 | 201 | 0.9136 | 0.9263 | **0.9199** | **0.8375** |

留出集中，IoU ≥ 0.5 时图命中 144 / 154，表命中 57 / 63。多报 19 个，漏掉 16 个。基础分组的 F1 分别为 0.3815 与 0.2738。固定随机种子 43169，以 50 篇文档为单位有放回重采样 10,000 次，每次重新汇总 TP、框数和标注数。留出 F1 的 2.5%–97.5% 百分位区间分别为 0.8815–0.9553、0.7778–0.8955。区间只反映这组文档的抽样波动。

[开发集预测](../bench/results/dev.json) · [留出集预测](../bench/results/test.json) · [汇总与配对区间](../bench/results/summary.json) · [匹配代码](../bench/score.py)

## 二、同一批选区的 SVG 回渲

对上一步所有 430 个预测框做原生导出，包含额外候选。按页边界限制后向外对齐到整数点。渲染倍率取 `min(2, 1400 / 长边点数)`，在白底上比较 RGB 通道绝对差，按每个选区平均后再取中位数。常规 CLI 会按选区选不同倍率，不能直接拿它的数值替换这里的分数。

| 渲染器和集合 | 输出非空 | 含位图 | 至少一个图像或文字对象跨边界 | RGB MAE 中位数 / 255 | MAE > 10 |
|---|---:|---:|---:|---:|---:|
| [Chrome 开发](../bench/results/dev-render.jsonl) | 210 / 210 | 66 | 85 | 3.306 | 10 |
| [Chrome 留出](../bench/results/test-render.jsonl) | 220 / 220 | 61 | 91 | 3.561 | 16 |
| [CLI 开发](../bench/results/dev-agent.jsonl) | 210 / 210 | 66 | 85 | 3.030 | 13 |
| [CLI 留出](../bench/results/test-agent.jsonl) | 220 / 220 | 61 | 91 | 3.212 | 18 |

- Chrome 版本为 158.0.8127.108。另一次用主回渲器 @resvg/resvg-wasm 2.6.2，开发集 `nips10_4` 第 8 页的一个纯矢量裁剪组触发备用 resvg-wasm 0.5.0。清单中保留了原因。
- 任何一个 RGB 通道低于 240 即计入着墨像素。非空只表示存在着墨像素。127 张扫描或混合 SVG 含 image 元素。保留矢量图元不能把这些位图变成矢量。
- Chrome 留出集最差的选区为 `icml10_6` 第 6 页第一个候选，MAE 为 24.10。请检查原文和差异图。边界告警只表示某个绘图对象与边缘相交，不能直接断言它裁坏了文字。
- 留出集在定位规则冻结后仍用于回渲调试。这些结果不衡量真实论文的数值提取误差。

## 三、已知图形真值

| 试验 | 设计及结果 |
|---|---|
| [TideLab](../bench/results/fixture.json) | 第一张图共 993 列，907 列通过，86 列只有路径。白块内侧抽查的 74 列全部留空。已通过列对生成函数的平均绝对误差为 0.00891。第二页对数图 990 / 993 列通过。 |
| [48 张受控图](../bench/results/curves.json) | 包含线宽、颜色、线型、遮挡、对数和反向轴变化。自动标定独立检查 48 / 48 通过，数值测试使用给定标定。23,334 / 27,696 列通过。检查的 1,040 个遮挡列均未输出读数。 |
| [六图重画及遮挡](WHY.md) | 同一助手一次目测重画，六张图的蓝线平均交并比为 94.78%，直接保留 PDF 图元为 98.32%。两个方法的可用输入不同。详见 [协议](../bench/redraw/PROTOCOL.md)。 |
| [斜率复验](../bench/results/slopes.json) | 在 `ca4c29c` 固定陡坡规则后生成 72 条新折线和 72 个干扰版本。未遮挡时 64,834 / 69,192 列通过。白块和同色干扰各取 5,220 个内部采样列，均未自动放行。 |

这些曲线都来自程序生成的图形。严谨的做法是同时说明通过率、通过列上的误差和缺失区域的误报。没有用合成几何精度去估计论文背后的实验测量误差。

## 四、一张有公开配套表的真实图

[用 NASA GISTEMP v4 图表核对两条线](GISTEMP.md)。同一张图、同一组人工刻度和颜色容差，红色平滑线放行 1,173 / 1,196 列，黑色年均线仅 66 / 1,196 列。两者通过列的平均绝对差均约为 0.0023 °C。配套表只保留两位小数。覆盖率差别很大，不能只报通过列的误差。[派生统计](../bench/results/gistemp.json)

## 复现

先从源码执行 README 的构建步骤。公开文档使用 Python 3、curl 和 Node.js。绘图部分使用 Python 3.14、Matplotlib 3.11.2 和 NumPy 2.5.5。图形生成不依赖外部模型。论文链接可能失效，检查 SHA-256 及成功下载的文档数。只在有权处理时下载，并选择新的外部目录保存论文和缓存。

```sh
DATA="$(mktemp -d)"
python3 bench/fetch.py "$DATA" 'icml|nips'
for SPLIT in dev test; do
  node bench/scan.mjs "$DATA" "$SPLIT" "dist/$SPLIT.json"
  python3 bench/score.py "$DATA" "dist/$SPLIT.json"
  cmp "dist/$SPLIT.json" "bench/results/$SPLIT.json"
  node bench/render.cjs "$DATA" "$SPLIT" "dist/$SPLIT-render.jsonl"
  node bench/render.cjs "$DATA" "$SPLIT" "dist/$SPLIT-agent.jsonl" resvg
done
python3 bench/report.py "$DATA" > dist/summary.json
cmp dist/summary.json bench/results/summary.json
```

`bench/scan.mjs` 缓存在数据目录内。修改适配层后用新的目录独立重建缓存。`render.cjs` 和 `report.py` 都使用仓库中已冻结的预测，前者检查原件摘要并重做回渲，后者验证已提交的逐图结果完整性。换 Chrome 版本时抗锯齿分数可能不同。

```sh
python3 -m venv .venv
source .venv/bin/activate
python -m pip install matplotlib==3.11.2 numpy==2.5.5
node scripts/pdf_test.mjs
python bench/curves.py
node bench/curves.mjs
python bench/steep.py
node bench/steep.mjs
python bench/redraw/make.py
node bench/redraw/previews.mjs
node bench/redraw/score.mjs
node bench/redraw/compare.mjs
```

最后一条命令生成 `dist/Accuracy.html`，可以离线查看原图、两种输出和误差图。重放只会重新评分已有估计，无法产生一次新的独立目测。
