///|
/// Raw evidence is kept even when the chosen export value is withheld.
/// Optional numbers are omitted in JSON and empty in CSV.
#derive(ToJson)
pub(all) struct Sample {
  column : Int32
  x : Double
  value : Double?
  visible : Double?
  vector : Double?
  manual : Double?
  pixel_y : Double?
  path_y : Double?
  spread_px : Double?
  aligned_visible : Double?
  status : String
}

///|
pub extend Sample with ToJson::{to_json}

///|
#derive(ToJson)
pub(all) struct Audit {
  samples : Array[Sample]
  accepted : Int32
  review : Int32
  missing : Int32
  mode : String
}

///|
pub extend Audit with ToJson::{to_json}

///|
fn spread(a : Pick?, b : Pick?, c : Pick?) -> Double? {
  match (a, b, c) {
    (Some(a), Some(b), Some(c)) => {
      let ab = (a.y - b.y).abs()
      let ac = (a.y - c.y).abs()
      let bc = (b.y - c.y).abs()
      Some(if ab > ac && ab > bc { ab } else if ac > bc { ac } else { bc })
    }
    _ => None
  }
}

///|
fn reason(
  dual : Bool,
  path : Crossings?,
  pick : Pick?,
  delta : Double?,
  manual : Int32?,
  masked : Bool,
) -> String {
  if manual is Some(_) {
    return "manual"
  }
  if masked {
    return "excluded"
  }
  if path is Some(p) && p.high - p.low > 1.0 {
    return "multi_path"
  }
  guard pick is Some(r) else {
    return if path is Some(_) { "path_only" } else { "missing" }
  }
  if dual {
    guard path is Some(v) else { return "pixel_only" }
    if ((v.high + v.low) * 0.5 - r.y).abs() > 2.0 {
      return "disagree"
    }
  }
  if r.multiple || r.width > 12 {
    return "ambiguous"
  }
  guard delta is Some(s) && s <= 1.5 else { return "unstable" }
  if dual {
    "matched"
  } else {
    "stable"
  }
}

///|
/// With a PDF path supplied, only a stable visible trace corroborated by
/// geometry is accepted. A manual note never changes the two source tracks.
pub fn audit(
  rgba : Bytes,
  w : Int32,
  h : Int32,
  cfg : Settings,
  segments~ : Array[Array[Double]] = [],
) -> Audit raise Invalid {
  cfg.validate(w, h)
  guard rgba.length() == w * h * 4 else {
    raise Invalid("RGBA length mismatch")
  }
  let f = cfg.frame
  let dual = !segments.is_empty()
  let paths = sample(f, segments)
  let data = pixels(rgba, w, cfg.color)
  let mid = data.track(cfg, cfg.tolerance)
  let low = data.track(cfg, cfg.tolerance * 3 / 4)
  let high = data.track(cfg, cfg.tolerance * 5 / 4)
  let manual : Map[Int32, Int32] = Map([])
  for p in cfg.anchors {
    manual[p.x] = p.y
  }
  let samples = []
  let mut accepted = 0
  let mut missing = 0
  for i in 0..<mid.length() {
    let column = i + f.left
    let x = f.x_value(column.to_double())
    let delta = spread(low[i], mid[i], high[i])
    let pixel_y = mid[i].map(p => p.y)
    let path_y = match paths[i] {
      Some(p) if p.high - p.low <= 1.0 => Some((p.low + p.high) * 0.5)
      _ => None
    }
    let pin = manual.get(column)
    let masked = cfg.masks.any(m => {
      m.left <= column &&
      column <= m.right &&
      (match path_y {
        Some(y) => m.top.to_double() <= y && y <= m.bottom.to_double()
        None => m.top <= f.top && m.bottom >= f.bottom
      })
    })
    let initial = reason(dual, paths[i], mid[i], delta, pin, masked)
    let aligned = if dual && (initial == "ambiguous" || initial == "disagree") {
      aligned_steep(i, paths, low, mid, high)
    } else {
      None
    }
    let status = if aligned is Some(_) { "matched_steep" } else { initial }
    let visible = pixel_y.map(y => f.y_value(y))
    let vector = path_y.map(y => f.y_value(y))
    let value = match status {
      "matched" | "matched_steep" => vector
      "stable" => visible
      _ => None
    }
    if value is Some(_) {
      accepted += 1
    }
    if status == "missing" {
      missing += 1
    }
    samples.push(Sample::{
      column,
      x,
      value,
      visible,
      vector,
      pixel_y,
      path_y,
      spread_px: delta,
      aligned_visible: aligned.map(y => f.y_value(y)),
      status,
      manual: pin.map(y => f.y_value(y.to_double())),
    })
  }
  {
    samples,
    accepted,
    review: samples.length() - accepted - missing,
    missing,
    mode: if dual {
      "dual"
    } else {
      "raster"
    },
  }
}

///|
fn number(n : Double?) -> String {
  match n {
    Some(v) => v.to_string()
    None => ""
  }
}

///|
/// Numeric fields and a closed vocabulary of labels only.
pub fn Audit::csv(self : Audit) -> String {
  let buf = StringBuilder()
  buf.write_string(
    "column,x,value,status,visible,vector,manual,pixel_y,path_y,spread_px,aligned_visible\n",
  )
  for s in self.samples {
    buf.write_string(
      "\{s.column},\{s.x},\{number(s.value)},\{s.status},\{number(s.visible)},\{number(s.vector)},\{number(s.manual)},\{number(s.pixel_y)},\{number(s.path_y)},\{number(s.spread_px)},\{number(s.aligned_visible)}\n",
    )
  }
  buf.to_string()
}
