///|
/// Reject invalid dimensions before multiplying, including on 32-bit
/// targets. A rendered strip may be one pixel wide. A source intended for
/// calibration must contain at least two pixel centers along each axis.
#export_name("image_fits")
pub fn image_fits(w : Int32, h : Int32, source : Bool) -> Bool {
  let minimum = if source { 2 } else { 1 }
  w >= minimum && h >= minimum && w <= 8192 && h <= 8192 && w * h <= 12000000
}

///|
/// MuPDF returns premultiplied process colors. Composite over white by
/// adding the uncovered component, without multiplying by alpha again.
/// The result owns its memory and is safe after the source Pixmap is freed.
#export_name("opaque_rgba")
pub fn opaque_rgba(
  data : Bytes,
  w : Int32,
  h : Int32,
  channels : Int32,
) -> FixedArray[Byte] {
  guard image_fits(w, h, false) &&
    (channels == 3 || channels == 4) &&
    data.length() == w * h * channels else {
    return []
  }
  let output : FixedArray[Byte] = FixedArray::make(w * h * 4, 255)
  for i in 0..<(w * h) {
    let src = i * channels
    let dst = i * 4
    if channels == 3 {
      output[dst] = data[src]
      output[dst + 1] = data[src + 1]
      output[dst + 2] = data[src + 2]
    } else {
      let white = 255 - data[src + 3].to_int()
      for k in 0..<3 {
        output[dst + k] = (data[src + k].to_int() + white).min(255).to_byte()
      }
    }
  }
  output
}

///|
/// Encode already composited evidence in MuPDF's RGB byte order.
#export_name("rgb_bytes")
pub fn rgb_bytes(data : Bytes, w : Int32, h : Int32) -> FixedArray[Byte] {
  guard image_fits(w, h, false) && data.length() == w * h * 4 else { return [] }
  let output : FixedArray[Byte] = FixedArray::make(w * h * 3, 0)
  for i in 0..<(w * h) {
    output[3 * i] = data[4 * i]
    output[3 * i + 1] = data[4 * i + 1]
    output[3 * i + 2] = data[4 * i + 2]
  }
  output
}

///|
#derive(ToJson)
priv struct Window {
  left : Int32
  top : Int32
  w : Int32
  h : Int32
}

///|
#export_name("raster_window")
pub fn raster_window(
  l : Double,
  t : Double,
  r : Double,
  b : Double,
  width : Int32,
  height : Int32,
) -> String {
  let rect = Rect::{ l, t, r, b, }
  let w = width.to_double()
  let h = height.to_double()
  guard image_fits(width, height, true) && rect.valid(w, h) else {
    return error("invalid raster crop")
  }
  let bounds = rect.outward(w, h)
  let window : Window = {
    left: bounds.l.to_int(),
    top: bounds.t.to_int(),
    w: (bounds.r - bounds.l).to_int(),
    h: (bounds.b - bounds.t).to_int(),
  }
  ToJson::to_json(window).stringify()
}

///|
/// Copy complete rows. A rectangle touching the bottom-right image corner
/// must end exactly at the final alpha byte, without wrapping to a new row.
#export_name("raster_crop")
pub fn raster_crop(
  data : Bytes,
  width : Int32,
  height : Int32,
  left : Int32,
  top : Int32,
  w : Int32,
  h : Int32,
) -> FixedArray[Byte] {
  guard image_fits(width, height, true) &&
    data.length() == width * height * 4 &&
    left >= 0 &&
    top >= 0 &&
    w > 0 &&
    h > 0 &&
    w <= width - left &&
    h <= height - top else {
    return []
  }
  let row_bytes = 4 * w
  let result : FixedArray[Byte] = FixedArray::make(h * row_bytes, 0)
  for row in 0..<h {
    let start = ((top + row) * width + left) * 4
    result.blit_from_bytes(row * row_bytes, data, start, row_bytes)
  }
  result
}
