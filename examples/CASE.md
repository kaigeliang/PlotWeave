# 一份 PDF，两处读数

明早组会。你只拿到 `TideLab.pdf`。图一蓝线在 6.5 和 7.5 小时都超过了 70 吗？这是一个为演示制作的合成案例，数据没有对应的真实实验。

**先看原件**　放大 `TideLab.pdf` 第一页。注意蓝线中间的 N/A 白块。打开 `figures/p1-f1.svg`，对照同目录的原图 `-reference.png`、回渲 `-render.png` 和差异图 `-diff.png`。另外四张候选图也在这个目录。

**再查两个时刻**　查看 `blue/samples.csv`。6.5 小时两侧的路径读数都大于 70，但原件中这一段被遮住，`status` 为 `path_only`，`value` 留空。7.5 小时的路径读数为 74.72，可见像素估读为 74.64。`blue/accepted.svg` 只画出核对通过的区间。

**交给同学**　`Report.pdf` 可以直接展示。`TideLab.pptx` 中的标题、标注和结论可编辑。`trace.json` 记录了生成证据的四条命令和输出节选。用 [PlotWeave](https://github.com/kaigeliang/PlotWeave/releases/tag/v0.1.0) 打开 `blue/review.zip`，也可以在有 CLI 的电脑上，从包含本案例原件的目录执行下列命令。

```sh
plotweave verify blue/review.zip --source TideLab.pdf --at 6.5
plotweave verify blue/review.zip --source TideLab.pdf --at 7.5
```

第一条的复核包可以通过验证，查询本身仍会返回 `unsupported`。这表示复算结果一致，但图上没有足够证据回答 6.5 小时的问题。第二条的查询返回 `exact`，表示落在采样列上。图上读取的近似值不能代替作者的原始数据。

[图解与制作方式](https://github.com/kaigeliang/PlotWeave/blob/v0.1.0/docs/DEMO.md) · [源代码与许可说明](https://github.com/kaigeliang/PlotWeave/blob/v0.1.0/NOTICE.md)
