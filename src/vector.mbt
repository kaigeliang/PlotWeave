///|
/// Range of crossings of a PDF stroke at one column. Multiple widely
/// separated crossings are ambiguous, never silently averaged for export.
priv struct Crossings {
  low : Double
  high : Double
}

///|
priv struct Grid {
  frame : Frame
  cols : FixedArray[Crossings?]
  mut fuel : Int32
}

///|
fn Grid::record(self : Grid, x : Int32, y : Double) -> Unit {
  let f = self.frame
  if x < f.left ||
    x > f.right ||
    y < f.top.to_double() - 0.001 ||
    y > f.bottom.to_double() + 0.001 {
    return
  }
  let index = x - f.left
  self.cols[index] = match self.cols[index] {
    Some(v) =>
      Some({
        low: if y < v.low {
          y
        } else {
          v.low
        },
        high: if y > v.high {
          y
        } else {
          v.high
        },
      })
    None => Some({ low: y, high: y, })
  }
}

///|
fn Grid::line(
  self : Grid,
  ax : Double,
  ay : Double,
  bx : Double,
  by : Double,
) -> Unit raise Invalid {
  if ax > bx {
    return self.line(bx, by, ax, ay)
  }
  let f = self.frame
  if bx < f.left.to_double() - 0.001 || ax > f.right.to_double() + 0.001 {
    return
  }
  let start = if ax < f.left.to_double() {
    f.left
  } else {
    @math.ceil(ax - 0.001).to_int()
  }
  let stop = if bx > f.right.to_double() {
    f.right
  } else {
    @math.floor(bx + 0.001).to_int()
  }
  self.fuel -= stop - start + 2
  guard self.fuel >= 0 else { raise Invalid("vector sampling limit reached") }
  if bx - ax < 0.001 {
    self.record(@math.round(ax).to_int(), ay)
    self.record(@math.round(ax).to_int(), by)
    return
  }
  for x in start..<(stop + 1) {
    let t = (x.to_double() - ax) / (bx - ax)
    self.record(x, ay + (by - ay) * t)
  }
}

///|
/// Split at t=1/2 until both control points are near the chord's
/// one-third points. The convex-hull property bounds each axis error.
fn Grid::curve(
  self : Grid,
  x0 : Double,
  y0 : Double,
  x1 : Double,
  y1 : Double,
  x2 : Double,
  y2 : Double,
  x3 : Double,
  y3 : Double,
  depth : Int32,
) -> Unit raise Invalid {
  self.fuel -= 1
  guard self.fuel >= 0 else { raise Invalid("curve subdivision limit reached") }
  if (3.0 * x1 - 2.0 * x0 - x3).abs() <= 0.375 &&
    (3.0 * y1 - 2.0 * y0 - y3).abs() <= 0.375 &&
    (3.0 * x2 - x0 - 2.0 * x3).abs() <= 0.375 &&
    (3.0 * y2 - y0 - 2.0 * y3).abs() <= 0.375 {
    return self.line(x0, y0, x3, y3)
  }
  guard depth < 18 else { raise Invalid("extreme vector coordinates") }
  let ax = (x0 + x1) * 0.5
  let ay = (y0 + y1) * 0.5
  let bx = (x2 + x3) * 0.5
  let by = (y2 + y3) * 0.5
  let cx = (ax + (x1 + x2) * 0.5) * 0.5
  let cy = (ay + (y1 + y2) * 0.5) * 0.5
  let dx = (bx + (x1 + x2) * 0.5) * 0.5
  let dy = (by + (y1 + y2) * 0.5) * 0.5
  let mx = (cx + dx) * 0.5
  let my = (cy + dy) * 0.5
  self.curve(x0, y0, ax, ay, cx, cy, mx, my, depth + 1)
  self.curve(mx, my, dx, dy, bx, by, x3, y3, depth + 1)
}

///|
fn sample(
  f : Frame,
  segments : Array[Array[Double]],
) -> FixedArray[Crossings?] raise Invalid {
  guard segments.length() <= 100000 else { raise Invalid("too many segments") }
  let grid : Grid = {
    frame: f,
    cols: FixedArray::make(f.right - f.left + 1, None),
    fuel: 3000000,
  }
  for s in segments {
    guard s.all(v => v.abs() <= 10000000.0) else {
      raise Invalid("invalid vector coordinate")
    }
    match s {
      [a, b, c, d] => grid.line(a, b, c, d)
      [a, b, c, d, e, g, h, i] => grid.curve(a, b, c, d, e, g, h, i, 0)
      _ => raise Invalid("expected a line or cubic segment")
    }
  }
  grid.cols
}
