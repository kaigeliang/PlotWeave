# PlotWeave

Recover visible XY samples from RGBA charts, compare them with PDF stroke geometry,
locate figure candidates and trace flat illustrations to SVG. This portable MIT
module has no external runtime dependencies. The optional PDF decoder, standalone
agent CLI and browser studio are in the [full repository](https://github.com/kaigeliang/PlotWeave).

## Try it

With MoonBit 1.0 RC1 or newer, run these commands from a checkout.

```sh
moon run --target native src/example
moon test --target wasm-gc
```

For use from another MoonBit module, add the published version with
`moon add kaigeliang/plotweave@0.1.0`. Import `"kaigeliang/plotweave"` and,
for contour tracing, `"kaigeliang/plotweave/ink"` in your package's `moon.pkg`.

## A covered point keeps the original evidence

The example uses a single row of blue pixels on a white background.
The middle column of the blue stroke is covered by a white annotation.

```mbt check
///|
test "verify a gap without inventing a value" {
  let data = Bytes::makei(5 * 3 * 4, fn(i) {
    let x = i / 4 % 5
    let y = i / 4 / 5
    if y == 1 && x != 2 && i % 4 < 2 { 0 } else { 255 }
  })
  let frame : @plotweave.Frame = {
    left: 0, top: 0, right: 4, bottom: 2,
    x0: 0, x1: 4, y0: 0, y1: 10, log_x: false, log_y: false,
  }
  let cfg : @plotweave.Settings = {
    frame, color: 0x0000ff, tolerance: 55, anchors: [], masks: [],
  }
  let a = @plotweave.audit(
    data, 5, 3, cfg, segments=[[0.0, 1.0, 4.0, 1.0]],
  )
  assert_eq(a.accepted, 4)
  assert_eq(a.samples[2].vector, Some(5.0))
  assert_eq(a.samples[2].value, None)
  assert_eq(a.samples[2].status, "path_only")
  assert_eq(a.query(4.5).status, "unsupported")
}
```

## Contracts

- Input bytes are row-major straight-alpha RGBA, interpreted on white. Origin is top left. Bounds in `Frame` are inclusive. X increases toward `x1` on the right, Y toward `y1` at the top. Reversed axes are valid. Both endpoints of logarithmic axes must be positive.
- Supply segments as `[x0,y0,x1,y1]` or cubic `[x0,y0,c1x,c1y,c2x,c2y,x1,y1]` in the same pixel space. Omitting them enables pixel-only stability checks. These recover drawn geometry, never the underlying measurements.
- `Audit::csv` separates the selected value, raw observations, manual notes and reason for abstention. Missing or ambiguous values remain empty. Never interpret the acceptance rate as a statistical confidence score.
- `Audit::query` returns the exact sample or both immediate neighbors in ascending X order. A withheld neighbor is preserved. Only a supported exact match gets a value.
- `Audit::curve_svg` draws a transparent path for each accepted interval. `Audit::ranges` orders the unsupported intervals by length for review.
- `locate` consumes top-left page marks with exclusive right and bottom. Kinds 0 to 4 denote graphics, images, text, figure captions and table captions. It returns region proposals. The host provides the page primitives.
- `@ink.trace_fitted` outputs vector contours with an explicit maximum grid size. One color selects threshold tracing. Two to sixteen select palette layers. Use `level = -1` to choose Otsu. Smoothing is optional.
- `compare_pixels` and `difference_map` compare opaque, equally sized RGBA surfaces. The difference score depends on the renderer and resolution.

See [methods and limitations](https://github.com/kaigeliang/PlotWeave/blob/main/docs/METHODS.md)
and [reproducible experiments](https://github.com/kaigeliang/PlotWeave/blob/main/docs/EVALUATION.md).
