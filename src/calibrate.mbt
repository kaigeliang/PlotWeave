///|
/// A tick position normalized from 0 to 1, and its printed value.
priv struct Tick {
  pos : Double
  value : Double
}

///|
/// Require endpoint ticks and at least one agreeing interior tick. Never
/// extrapolate from a lone number. Both directions are supported.
fn fit(ticks : Array[Tick]) -> (Double, Double, Bool)? {
  guard ticks.length() >= 3 else { return None }
  let mut first = ticks[0]
  let mut last = ticks[0]
  for tick in ticks {
    if tick.pos.abs() < first.pos.abs() {
      first = tick
    }
    if (1.0 - tick.pos).abs() < (1.0 - last.pos).abs() {
      last = tick
    }
  }
  guard first.pos.abs() < 0.023 && (1.0 - last.pos).abs() < 0.023 else {
    return None
  }
  let a = first.value
  let b = last.value
  for log in [false, true] {
    if !valid_axis(a, b, log) {
      continue
    }
    let mut inside = 0
    let mut off = 0
    for tick in ticks {
      if tick.pos < 0.04 || tick.pos > 0.96 {
        continue
      }
      if log && tick.value <= 0.0 {
        off += 1
        continue
      }
      let t = if log {
        (@math.ln(tick.value) - @math.ln(a)) / (@math.ln(b) - @math.ln(a))
      } else {
        (tick.value - a) / (b - a)
      }
      if (tick.pos - t).abs() < 0.018 {
        inside += 1
      } else {
        off += 1
      }
    }
    if inside > 0 && off == 0 {
      return Some((a, b, log))
    }
  }
  None
}

///|
/// Horizontal and vertical rulings and numeric label boxes are supplied
/// in crop-pixel coordinates. Output is a proposal, never an OCR guarantee.
pub fn infer(
  lines : Array[Array[Double]],
  labels : Array[Array[Double]],
  w : Int32,
  h : Int32,
) -> Frame? {
  let mut left = w.to_double()
  let mut right = 0.0
  let mut top = h.to_double()
  let mut bottom = 0.0
  for line in lines {
    guard line is [l, t, r, b] else { continue }
    if (r - l > w.to_double() * 0.55 && (b - t).abs() < 1.2) ||
      (b - t > h.to_double() * 0.55 && (r - l).abs() < 1.2) {
      left = smaller(left, l)
      right = larger(right, r)
      top = smaller(top, t)
      bottom = larger(bottom, b)
    }
  }
  let dx = right - left
  let dy = bottom - top
  guard dx > 20.0 &&
    dy > 20.0 &&
    left >= 0.0 &&
    top >= 0.0 &&
    right < w.to_double() - 0.5 &&
    bottom < h.to_double() - 0.5 else {
    return None
  }
  let xs = []
  let ys = []
  for tick in labels {
    guard tick is [l, t, r, b, value] else { continue }
    if t >= bottom - 1.5 && t - bottom < dy * 0.15 {
      xs.push(Tick::{ pos: ((l + r) * 0.5 - left) / dx, value, })
    }
    if r <= left + 1.5 && left - r < dx * 0.12 {
      ys.push(Tick::{ pos: (bottom - (t + b) * 0.5) / dy, value, })
    }
  }
  guard fit(xs) is Some((x0, x1, log_x)) && fit(ys) is Some((y0, y1, log_y)) else {
    return None
  }
  Some(Frame::{
    left: @math.round(left).to_int(),
    right: @math.round(right).to_int(),
    top: @math.round(top).to_int(),
    bottom: @math.round(bottom).to_int(),
    x0,
    x1,
    y0,
    y1,
    log_x,
    log_y,
  })
}
