///|
/// PDF coordinates, with an exclusive lower-right corner. Keep fractional
/// values until the sampling grid is chosen. Cropping a raster instead
/// covers every pixel touched by the rectangle.
#derive(FromJson, ToJson)
priv struct Rect {
  l : Double
  t : Double
  r : Double
  b : Double
}

///|
fn Rect::valid(self : Rect, width : Double, height : Double) -> Bool {
  self.l >= 0 &&
  self.t >= 0 &&
  self.r <= width &&
  self.b <= height &&
  self.r - self.l >= 2 &&
  self.b - self.t >= 2
}

///|
fn Rect::covers(self : Rect, box : Array[Double]) -> Bool {
  box.length() == 4 &&
  box[2] >= self.l &&
  box[0] <= self.r &&
  box[3] >= self.t &&
  box[1] <= self.b
}

///|
fn Rect::outward(self : Rect, width : Double, height : Double) -> Rect {
  {
    l: @math.floor(self.l),
    t: @math.floor(self.t),
    r: @math.ceil(self.r).min(width),
    b: @math.ceil(self.b).min(height),
  }
}

///|
#export_name("crop")
pub fn crop(text : String, width : Double, height : Double) -> String {
  let fields = text.split(",").to_array()
  guard fields.length() == 4 && fields.all(s => !s.trim().is_empty()) else {
    return error("invalid crop")
  }
  let values = fields.map(s => number(s.to_owned()))
  let rect = Rect::{ l: values[0], t: values[1], r: values[2], b: values[3], }
  guard rect.valid(width, height) else { return error("invalid crop") }
  ToJson::to_json(rect).stringify()
}

///|
#export_name("valid_crop")
pub fn valid_crop(
  l : Double,
  t : Double,
  r : Double,
  b : Double,
  width : Double,
  height : Double,
) -> Bool {
  Rect::{ l, t, r, b, }.valid(width, height)
}

///|
#derive(ToJson)
priv struct Grid {
  w : Int32
  h : Int32
  scale : Double
}

///|
/// Prefer integer enlargement so rules and tick labels land on repeatable
/// pixel boundaries. The long side of the preview is limited to 1540 px.
fn Rect::preview(self : Rect) -> Grid {
  let width = self.r - self.l
  let height = self.b - self.t
  let cap = (1540.0 / width.max(height)).min(4.0)
  let scale = if cap >= 2 { @math.floor(cap) } else { cap }
  {
    w: @math.ceil(width * scale).to_int(),
    h: @math.ceil(height * scale).to_int(),
    scale,
  }
}

///|
#export_name("view_size")
pub fn view_size(l : Double, t : Double, r : Double, b : Double) -> String {
  ToJson::to_json(Rect::{ l, t, r, b, }.preview()).stringify()
}

///|
/// Classify a paint operation before forwarding it to the SVG writer.
/// Return 0 for culled, 1 for contained, 2 for a boundary crossing.
/// A quarter point of slack preserves strokes whose centerline just misses
/// the crop. Sub-point overhang is harmless for the partial-object warning.
#export_name("visibility")
pub fn visibility(
  x : Double,
  y : Double,
  u : Double,
  v : Double,
  w : Double,
  h : Double,
  stroke : Bool,
) -> Int32 {
  let pad = if stroke { 0.25 } else { 0.0 }
  if x > w + pad || y > h + pad || u < -pad || v < -pad {
    0
  } else if x < -1 || y < -1 || u > w + 1 || v > h + 1 {
    2
  } else {
    1
  }
}

///|
/// Stroke IDs include hidden and white paths. Filtering them must never
/// renumber subsequent paths referenced by an existing review package.
#export_name("stroke_kind")
pub fn stroke_kind(
  width : Double,
  height : Double,
  color : Int32,
  alpha : Double,
) -> Int32 {
  if alpha <= 0 || color == 0xffffff {
    return 0
  }
  let rule = width < 0.25 || height < 0.25
  let selectable = color >= 0 && width >= 12 && !(height < 0.2 && color == 0)
  // Visible ink, calibration rule and trace candidate are independent bits.
  1 | (if rule { 2 } else { 0 }) | (if selectable { 4 } else { 0 })
}
