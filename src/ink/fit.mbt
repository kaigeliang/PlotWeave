///|
/// Reduce an image by integrating its area over the new grid. Use integer
/// boundaries in units of 1/dw and 1/dh, so even subpixel lines contribute.
/// White-compositing before pooling avoids a halo around transparent art.
fn area_reduce(
  data : Bytes,
  w : Int32,
  h : Int32,
  dw : Int32,
  dh : Int32,
) -> Bytes {
  let out : FixedArray[Byte] = FixedArray::make(dw * dh * 4, 255)
  let total = (w * h).to_double()
  for y in 0..<dh {
    let top = y * h
    let bottom = top + h
    let end_y = (bottom + dh - 1) / dh
    for x in 0..<dw {
      let left = x * w
      let right = left + w
      let end_x = (right + dw - 1) / dw
      let mut red = 0.0
      let mut green = 0.0
      let mut blue = 0.0
      for sy in (top / dh)..<end_y {
        let dy = @cmp.minimum((sy + 1) * dh, bottom) -
          @cmp.maximum(sy * dh, top)
        for sx in (left / dw)..<end_x {
          let dx = @cmp.minimum((sx + 1) * dw, right) -
            @cmp.maximum(sx * dw, left)
          let weight = (dx * dy).to_double()
          let (r, g, b) = rgb(data, sy * w + sx)
          red += weight * r.to_double()
          green += weight * g.to_double()
          blue += weight * b.to_double()
        }
      }
      let base = 4 * (y * dw + x)
      out[base] = (red / total + 0.5).to_int().to_byte()
      out[base + 1] = (green / total + 0.5).to_int().to_byte()
      out[base + 2] = (blue / total + 0.5).to_int().to_byte()
    }
  }
  Bytes::makei(out.length(), i => out[i])
}

///|
/// Trace within a caller-selected maximum side, without upscaling. Disclose
/// the grid used for tracing in the SVG viewBox. Keep raw audit pixels intact.
pub fn trace_fitted(
  data : Bytes,
  w : Int32,
  h : Int32,
  colors : Int32,
  level : Int32,
  smooth : Bool,
  max_side : Int32,
) -> String raise PaperError {
  guard w > 0 &&
    h > 0 &&
    w <= 8192 &&
    h <= 8192 &&
    w * h <= 12000000 &&
    data.length() == w * h * 4 &&
    max_side >= 1 &&
    max_side <= 1536 else {
    raise BadSize
  }
  let span = @cmp.maximum(w, h)
  if span <= max_side {
    return trace(data, w, h, colors, level, smooth)
  }
  let dw = @cmp.maximum(1, (w * max_side + span / 2) / span)
  let dh = @cmp.maximum(1, (h * max_side + span / 2) / span)
  trace(area_reduce(data, w, h, dw, dh), dw, dh, colors, level, smooth)
}
