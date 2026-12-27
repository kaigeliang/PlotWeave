///|
/// Keep path geometry in the PDF adapter until selection. A single document
/// can contain 350,000 segments, most of them outside a given figure.
#derive(FromJson)
priv struct Stroke {
  id : Int32
  box : Array[Double]
  count : Int32
}

///|
#derive(FromJson)
priv struct Label {
  l : Double
  t : Double
  r : Double
  b : Double
  title : String
}

///|
#derive(FromJson)
priv struct Selection {
  rect : Rect
  rules : Array[Array[Double]]
  lines : Array[Label]
  paths : Array[Stroke]
}

///|
fn Rect::rank_paths(self : Rect, paths : Array[Stroke]) -> Array[Int32] {
  let min_span = (self.r - self.l) * 0.18
  let keep = paths.filter(p => {
    self.covers(p.box) &&
    p.box[2] - p.box[0] > min_span &&
    (p.count > 1 || p.box[3] - p.box[1] > 0.5)
  })
  keep.sort_by(fn(a, b) {
    if a.count == b.count {
      b.id.compare(a.id)
    } else {
      b.count.compare(a.count)
    }
  })
  keep.map(p => p.id)
}

///|
fn Rect::project(
  self : Rect,
  box : Array[Double],
  scale : Double,
) -> Array[Double] {
  [
    (box[0] - self.l) * scale,
    (box[1] - self.t) * scale,
    (box[2] - self.l) * scale,
    (box[3] - self.t) * scale,
  ]
}

///|
fn Selection::calibrate(
  self : Selection,
  scale : Double,
  width : Int32,
  height : Int32,
) -> Json {
  let rect = self.rect
  let rules = []
  for line in self.rules {
    if rect.covers(line) {
      rules.push(rect.project(line, scale))
    }
  }
  let ticks = []
  for label in self.lines {
    if label.title.is_empty() {
      continue
    }
    let box = [label.l, label.t, label.r, label.b]
    if !rect.covers(box) {
      continue
    }
    let value = number(label.title)
    if !value.is_finite() {
      continue
    }
    let tick = rect.project(box, scale)
    tick.push(value)
    ticks.push(tick)
  }
  match @plotweave.infer(rules, ticks, width, height) {
    None => Json::null()
    Some(frame) => frame.to_json()
  }
}

///|
#export_name("select_region")
pub fn select_region(
  input : String,
  scale : Double,
  width : Int32,
  height : Int32,
) -> String {
  let page : Selection = @json.from_json(@json.parse(input)) catch {
    _ => return error("invalid PDF geometry")
  }
  Json::object({
    "frame": page.calibrate(scale, width, height),
    "ids": ToJson::to_json(page.rect.rank_paths(page.paths)),
  }).stringify()
}

///|
/// Project lines and cubic Béziers without rounding their control points.
/// Return new coordinates, since a stroke may occur in multiple panels.
#export_name("project_segment")
pub fn project_segment(
  points : FixedArray[Double],
  l : Double,
  t : Double,
  scale : Double,
) -> FixedArray[Double] {
  FixedArray::makei(points.length(), i => {
    (points[i] - (if i % 2 == 0 { l } else { t })) * scale
  })
}

///|
/// Captions may be below figures or above tables. Match only a numbered
/// prefix so that ordinary body text cannot become a region title.
#export_name("caption_kind")
pub fn caption_kind(text : String) -> Int32 {
  let title = text.to_lower()
  for prefix in ["figure.", "figure", "fig.", "fig", "图", "table", "表"] {
    guard title.strip_prefix(prefix) is Some(rest) else { continue }
    guard rest.trim_start().iter().next() is Some(first) else { continue }
    if first.is_ascii_digit() ||
      "一二三四五六七八九十".contains_char(first) {
      return if prefix == "table" || prefix == "表" { 4 } else { 3 }
    }
  }
  2
}

///|
fn Rect::caption(self : Rect, labels : Array[Label]) -> String? {
  let mut best : Label? = None
  for label in labels {
    if label.l >= self.r || label.l < self.l - 38 {
      continue
    }
    let below = label.t >= self.b - 6 && label.t <= self.b + 44
    let above = label.b >= self.t - 45 &&
      label.b <= self.t + 7 &&
      caption_kind(label.title) == 4
    if !below && !above {
      continue
    }
    if best is Some(previous) && previous.t <= label.t {
      continue
    }
    best = Some(label)
  }
  best.map(label => label.title)
}

///|
#derive(ToJson)
priv struct Region {
  l : Double
  t : Double
  r : Double
  b : Double
  kind : Int32
  title : String?
}

///|
#export_name("regions")
pub fn regions(
  input : String,
  captions : String,
  width : Double,
  height : Double,
) -> String {
  try {
    let marks : Array[@plotweave.Mark] = @json.from_json(@json.parse(input))
    let labels : Array[Label] = @json.from_json(@json.parse(captions))
    let boxes = @plotweave.locate(marks, width, height)
    let out = boxes.map(fn(m) {
      let rect = Rect::{ l: m.l, t: m.t, r: m.r, b: m.b, }.outward(
        width, height,
      )
      Region::{
        l: rect.l,
        t: rect.t,
        r: rect.r,
        b: rect.b,
        kind: m.kind,
        title: rect.caption(labels),
      }
    })
    out.sort_by(fn(a, b) {
      if (a.t - b.t).abs() < 14 {
        a.l.compare(b.l)
      } else {
        a.t.compare(b.t)
      }
    })
    ToJson::to_json(out).stringify()
  } catch {
    @plotweave.Invalid(message) => error(message)
    _ => error("invalid layout")
  }
}
