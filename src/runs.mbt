///|
priv struct Run {
  y : Double
  width : Int32
  penalty : Double
}

///|
priv struct Pixels {
  data : Bytes
  stride : Int32
  red : Int32
  green : Int32
  blue : Int32
}

///|
/// Composite straight alpha onto white, then measure squared RGB distance.
fn Pixels::distance(self : Pixels, x : Int32, y : Int32) -> Int32 {
  let i = (y * self.stride + x) * 4
  let a = self.data[i + 3].to_int()
  let white = 255 * (255 - a) + 127
  let r = (self.data[i].to_int() * a + white) / 255 - self.red
  let g = (self.data[i + 1].to_int() * a + white) / 255 - self.green
  let b = (self.data[i + 2].to_int() * a + white) / 255 - self.blue
  r * r + g * g + b * b
}

///|
fn pixels(rgba : Bytes, w : Int32, rgb : Int32) -> Pixels {
  {
    data: rgba,
    stride: w,
    red: rgb >> 16,
    green: (rgb >> 8) & 255,
    blue: rgb & 255,
  }
}

///|
/// Enumerate all vertical connected runs, down-weighting anti-aliased pixels.
/// Ignore masked rows; manual observations are kept out of the solver.
fn Pixels::column(
  self : Pixels,
  cfg : Settings,
  x : Int32,
  tolerance : Int32,
) -> Array[Run] {
  let runs = []
  let limit = tolerance * tolerance
  let active = cfg.masks.filter(m => m.left <= x && x <= m.right)
  let mut weight = 0.0
  let mut moment = 0.0
  let mut height = 0
  let mut closest = limit
  for y in cfg.frame.top..<(cfg.frame.bottom + 2) {
    let d = if y > cfg.frame.bottom ||
      active.any(m => m.top <= y && y <= m.bottom) {
      limit + 1
    } else {
      self.distance(x, y)
    }
    if d <= limit {
      let mass = (limit - d + 1).to_double()
      weight += mass
      moment += mass * y.to_double()
      height += 1
      if d < closest {
        closest = d
      }
    } else if height > 0 {
      let penalty = closest.to_double() / limit.to_double() +
        (if height > 10 { (height - 10).to_double() * 0.03 } else { 0.0 })
      runs.push(Run::{ y: moment / weight, width: height, penalty, })
      height = 0
      weight = 0.0
      moment = 0.0
      closest = limit
    }
  }
  // Cap quadratic transitions on noisy or stippled images. Such a column
  // is always flagged ambiguous, even after truncation.
  if runs.length() > 16 {
    runs.sort_by(fn(a, b) {
      if a.penalty == b.penalty {
        a.y.compare(b.y)
      } else {
        a.penalty.compare(b.penalty)
      }
    })
    return runs[:16].to_owned()
  }
  runs
}
