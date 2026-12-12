# 谁会用这个工具

## 需求来自哪些实际任务

- **做文献综述的人。** 当论文只提供图形时，研究者需要估计图中数值，并决定哪些值有条件纳入分析。[有关系统综述中图形估读的研究](https://pubmed.ncbi.nlm.nih.gov/28268241/) 讨论过这个过程。使用场景是真实存在的，样本中的估读表现不能直接推广到本工具。
- **准备课件和报告的人。** [pdf-extract-svg](https://github.com/mbrukman/pdf-extract-svg) 专门处理框选 PDF 并导出 SVG，说明仅仅“放大后依然清晰”已经是一项独立任务。保持可追溯的页码和原图能减少之后核对版本的成本。
- **负责批量处理的开发者。** [pdf2plot](https://github.com/adamkucharski/pdf2plot) 已展示通过 Agent 提取 PDF 路径与刻度并输出 CSV 的使用方式。[WebPlotDigitizer 的对数轴问题讨论](https://github.com/automeris-io/WebPlotDigitizer/issues/317) 则给出了具体的坐标解释风险。不同采样约定会影响导出的横坐标，需要明确单位、轴型和插值策略。

这些资料能说明任务和错误模式确实存在。没有对职业群体做频率调查，没有可验证的市场规模、留存率或本项目活跃用户数。

## 与已有工具配合

| 需求 | 已有选择 | 在 PlotWeave 中怎样处理 |
|---|---|---|
| 在论文中找图表 | [PDFFigures 2.0](https://github.com/allenai/pdffigures2) | 接收 PDF 绘图与文字图元，用 MoonBit 合并选区，可在工作台调整，也可由 CLI 明确指定。 |
| 框选并保留原有几何 | [pdf-extract-svg](https://github.com/mbrukman/pdf-extract-svg) | 从图表候选批量输出，标明位图与跨界对象，同时提供回渲差异文件。 |
| 手动标定和图像取数 | [WebPlotDigitizer](https://automeris.io/docs/digitize/) | 当前集中在单值 XY 曲线，检测三档取色的分歧，手工点和自动读数独立保存。需要极坐标、三元图时可优先用前者。 |
| 从矢量表意图元取数 | [ChartDetective](https://damienmasson.com/ChartDetective/home.html) 与 [CHI 2023 论文](https://doi.org/10.1145/3544548.3581113) | 检查选中描边与页面实际可见的像素。复杂柱形、散点和箱形图的语义还原优先考虑专门工具。 |
| 让 Agent 直接提取 | [pdf2plot](https://github.com/adamkucharski/pdf2plot) | 使用结构化返回、明确的停止条件、带缺口的曲线图层、可重算的复核包和原件比对。 |

## 希望用户得到的差别

以组会上常见的追问为例。原图能否放进幻灯片，图上某个位置能否给出数值，另一位同学能否验证，这三个问题对应不同的输出。即使两个工具都能获得同一条底层曲线，只有同时检查页面外观，才有机会发现后绘制的白块挡住了蓝线。用户仍应判断这个白块代表数据缺失、排版遮挡，还是其他图例。

项目的贡献集中在这条可检查的工作流和可复用实现。以上比较基于公开功能说明，没有对其他产品做统一实测或宣称全球首创。[目测重画对照](WHY.md) 单独列出了输入差异、原始记录及限制。
