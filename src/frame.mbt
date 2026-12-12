///|
/// Inclusive plot rectangle in image pixels. x0 sits on the left and y0
/// at the bottom. Reversed axes are legal.
#derive(ToJson, FromJson)
pub(all) struct Frame {
  left : Int32
  top : Int32
  right : Int32
  bottom : Int32
  x0 : Double
  x1 : Double
  y0 : Double
  y1 : Double
  log_x : Bool
  log_y : Bool
}

///|
pub extend Frame with ToJson::{to_json}

///|
pub extend Frame with @json.FromJson::{from_json}

///|
/// A user measurement in pixel space. Unique per column.
#derive(ToJson, FromJson)
pub(all) struct Anchor {
  x : Int32
  y : Int32
}

///|
pub extend Anchor with ToJson::{to_json}

///|
pub extend Anchor with @json.FromJson::{from_json}

///|
/// Inclusive exclusion for in-plot legends, labels or known artifacts.
#derive(ToJson, FromJson)
pub(all) struct Box {
  left : Int32
  top : Int32
  right : Int32
  bottom : Int32
}

///|
pub extend Box with ToJson::{to_json}

///|
pub extend Box with @json.FromJson::{from_json}

///|
/// The target color is 0xRRGGBB; tolerance is Euclidean RGB distance.
#derive(ToJson, FromJson)
pub(all) struct Settings {
  frame : Frame
  color : Int32
  tolerance : Int32
  anchors : Array[Anchor]
  masks : Array[Box]
}

///|
pub extend Settings with ToJson::{to_json}

///|
pub extend Settings with @json.FromJson::{from_json}

///|
pub suberror Invalid {
  Invalid(String)
}

///|
fn valid_axis(a : Double, b : Double, log : Bool) -> Bool {
  a.abs() <= 1.0e100 &&
  b.abs() <= 1.0e100 &&
  a != b &&
  (!log || (a >= 1.0e-100 && b >= 1.0e-100 && @math.ln(a) != @math.ln(b)))
}

///|
pub fn Settings::validate(
  self : Settings,
  w : Int32,
  h : Int32,
) -> Unit raise Invalid {
  guard w >= 2 && h >= 2 && w <= 8192 && h <= 8192 && w * h <= 12000000 else {
    raise Invalid("image outside limits: 2..8192 per side, 12 MP maximum")
  }
  let f = self.frame
  guard f.left >= 0 &&
    f.top >= 0 &&
    f.right < w &&
    f.bottom < h &&
    f.left < f.right &&
    f.top < f.bottom else {
    raise Invalid("invalid plot rectangle")
  }
  guard valid_axis(f.x0, f.x1, f.log_x) && valid_axis(f.y0, f.y1, f.log_y) else {
    raise Invalid(
      "axis endpoints must be finite and distinct; log axes require positive values",
    )
  }
  guard self.color >= 0 &&
    self.color <= 0xffffff &&
    self.tolerance >= 4 &&
    self.tolerance <= 180 else {
    raise Invalid("expected RGB24 color and tolerance in 4..180")
  }
  guard self.anchors.length() <= w && self.masks.length() <= 32 else {
    raise Invalid("too many corrections or exclusions")
  }
  let used = FixedArray::make(w, false)
  for p in self.anchors {
    guard p.x >= f.left &&
      p.x <= f.right &&
      p.y >= f.top &&
      p.y <= f.bottom &&
      !used[p.x] else {
      raise Invalid("anchors must be inside the plot and unique in x")
    }
    used[p.x] = true
  }
  for m in self.masks {
    guard 0 <= m.left &&
      m.left <= m.right &&
      m.right < w &&
      0 <= m.top &&
      m.top <= m.bottom &&
      m.bottom < h else {
      raise Invalid("invalid exclusion rectangle")
    }
  }
}

///|
pub fn parse_settings(input : String) -> Settings raise Invalid {
  guard input.length() <= 500000 else {
    raise Invalid("oversized configuration")
  }
  let raw = @json.parse(input) catch { e => raise Invalid(e.to_string()) }
  let cfg : Settings = @json.from_json(raw) catch {
    e => raise Invalid(e.to_string())
  }
  guard raw == cfg.to_json() else {
    raise Invalid("unexpected fields or lossy number conversion")
  }
  cfg
}

///|
fn scale(t : Double, a : Double, b : Double, log : Bool) -> Double {
  if t == 0.0 {
    a
  } else if t == 1.0 {
    b
  } else if log {
    @math.exp(@math.ln(a) * (1.0 - t) + @math.ln(b) * t)
  } else {
    a * (1.0 - t) + b * t
  }
}

///|
pub fn Frame::x_value(self : Frame, px : Double) -> Double {
  scale(
    (px - self.left.to_double()) / (self.right - self.left).to_double(),
    self.x0,
    self.x1,
    self.log_x,
  )
}

///|
pub fn Frame::y_value(self : Frame, py : Double) -> Double {
  scale(
    (self.bottom.to_double() - py) / (self.bottom - self.top).to_double(),
    self.y0,
    self.y1,
    self.log_y,
  )
}
