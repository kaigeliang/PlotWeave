///|
/// Return two independent arcs for a closed ring by splitting at the most
/// distant vertex. Iterative Douglas-Peucker; a work cap falls back to exact.
fn simplify(points : Array[Point]) -> Array[Point] {
  let n = points.length()
  if n <= 6 {
    return points
  }
  let keep = FixedArray::make(n + 1, false)
  keep[0] = true
  let stack = [(0, n)]
  let mut budget = 80 * n
  while stack.pop() is Some((i, j)) {
    if j - i <= 1 {
      continue
    }
    budget -= j - i
    if budget < 0 {
      return points
    }
    let a = points[i]
    let b = points[j % n]
    let dx = (b.x - a.x).to_double()
    let dy = (b.y - a.y).to_double()
    let norm = dx * dx + dy * dy
    let mut split = -1
    let mut max_error = 0.49
    for k in (i + 1)..<j {
      let x = (points[k].x - a.x).to_double()
      let y = (points[k].y - a.y).to_double()
      let t = if norm == 0.0 {
        0.0
      } else {
        @cmp.minimum(1.0, @cmp.maximum(0.0, (dx * x + dy * y) / norm))
      }
      let d = (x - t * dx) * (x - t * dx) + (y - t * dy) * (y - t * dy)
      if d > max_error {
        max_error = d
        split = k
      }
    }
    if split > 0 {
      keep[split] = true
      stack.push((i, split))
      stack.push((split, j))
    }
  }
  let result = []
  for i, p in points {
    if keep[i] {
      result.push(p)
    }
  }
  if result.length() >= 3 {
    result
  } else {
    points
  }
}

///|
fn Mask::compact(self : Mask) -> String {
  let out = StringBuilder()
  for loop_points in self.contours() {
    let ring = simplify(loop_points)
    for i, p in ring {
      if i == 0 {
        out.write_string("M\{p.x} \{p.y}")
      } else if ring[i - 1].x == p.x {
        out.write_string("V\{p.y}")
      } else if ring[i - 1].y == p.y {
        out.write_string("H\{p.x}")
      } else {
        out.write_string("L\{p.x} \{p.y}")
      }
    }
    out.write_string("Z")
  }
  out.to_string()
}

///|
fn rgb(data : Bytes, i : Int32) -> (Int32, Int32, Int32) {
  let alpha = data[i * 4 + 3].to_int()
  let white = 255 * (255 - alpha) + 127
  (
    (data[i * 4].to_int() * alpha + white) / 255,
    (data[i * 4 + 1].to_int() * alpha + white) / 255,
    (data[i * 4 + 2].to_int() * alpha + white) / 255,
  )
}

///|
fn distance(a : (Int32, Int32, Int32), b : (Int32, Int32, Int32)) -> Int32 {
  let (r, g, b1) = a
  let (u, v, b2) = b
  (r - u) * (r - u) + (g - v) * (g - v) + (b1 - b2) * (b1 - b2)
}

///|
fn bin(r : Int32, g : Int32, b : Int32) -> Int32 {
  (r >> 3) * 1024 + (g >> 3) * 32 + (b >> 3)
}

///|
/// Deterministic frequency-weighted farthest-first seeding on a 15-bit
/// histogram, then six Lloyd updates. Re-use assignments for all pixels.
fn palette(
  data : Bytes,
  n : Int32,
) -> (Array[(Int32, Int32, Int32)], FixedArray[Int32]) {
  let count = FixedArray::make(32768, 0)
  let sr = FixedArray::make(32768, 0)
  let sg = FixedArray::make(32768, 0)
  let sb = FixedArray::make(32768, 0)
  let bins = []
  for i in 0..<(data.length() / 4) {
    let (r, g, b) = rgb(data, i)
    let k = bin(r, g, b)
    if count[k] == 0 {
      bins.push(k)
    }
    count[k] += 1
    sr[k] += r
    sg[k] += g
    sb[k] += b
  }
  let centers = []
  let near = FixedArray::make(32768, 200000)
  let labels = FixedArray::make(32768, 0)
  for _ in 0..<n {
    let mut score = 0.0
    let mut chosen = -1
    for k in bins {
      let value = near[k].to_double() * count[k].to_double().sqrt()
      if value > score {
        score = value
        chosen = k
      }
    }
    if chosen < 0 {
      break
    }
    let c = count[chosen]
    let color = (sr[chosen] / c, sg[chosen] / c, sb[chosen] / c)
    centers.push(color)
    for k in bins {
      let m = count[k]
      near[k] = @cmp.minimum(
        near[k],
        distance(color, (sr[k] / m, sg[k] / m, sb[k] / m)),
      )
    }
  }
  for _ in 0..<6 {
    let acc = FixedArray::make(n, (0, 0, 0, 0))
    for k in bins {
      let m = count[k]
      let color = (sr[k] / m, sg[k] / m, sb[k] / m)
      let mut best = 200000
      for i, p in centers {
        let v = distance(p, color)
        if v < best {
          best = v
          labels[k] = i
        }
      }
      let j = labels[k]
      let (r, g, b, t) = acc[j]
      acc[j] = (r + sr[k], g + sg[k], b + sb[k], t + m)
    }
    for i in 0..<centers.length() {
      let (r, g, b, m) = acc[i]
      if m > 0 {
        centers[i] = (r / m, g / m, b / m)
      }
    }
  }
  (centers, labels)
}

///|
/// Two modes: level -1 uses Otsu for monochrome; 2..16 colors use a palette.
/// No raster payload is embedded. Approximation is always explicit.
pub fn trace(
  data : Bytes,
  w : Int32,
  h : Int32,
  colors : Int32,
  level : Int32,
  smooth : Bool,
) -> String raise PaperError {
  let m = Mask::new(w, h)
  guard data.length() == w * h * 4 else { raise BadSize }
  guard colors >= 1 && colors <= 16 && level >= -1 && level <= 255 else {
    raise BadOption
  }
  let out = StringBuilder()
  out.write_string(
    "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 \{w} \{h}\" width=\"\{w}\" height=\"\{h}\" fill-rule=\"evenodd\">",
  )
  if colors == 1 {
    let gray = Bytes::makei(w * h, fn(i) {
      let (r, g, b) = rgb(data, i)
      ((r * 77 + g * 150 + b * 29) >> 8).to_byte()
    })
    let cut = if level < 0 { otsu(gray) } else { level }
    let mask = threshold(gray, w, h, cut)
    guard mask.regions().count() <= 40000 else { raise TooComplex }
    let d = if smooth { mask.compact() } else { mask.path() }
    out.write_string("<path fill=\"#000\" d=\"\{d}\"/>")
  } else {
    let (centers, labels) = palette(data, colors)
    let classes = FixedArray::makei(w * h, fn(i) {
      let (r, g, b) = rgb(data, i)
      labels[bin(r, g, b)]
    })
    for k, color in centers {
      let (r, g, b) = color
      if k == 0 {
        out.write_string(
          "<rect width=\"\{w}\" height=\"\{h}\" fill=\"rgb(\{r},\{g},\{b})\"/>",
        )
        continue
      }
      for i in 0..<(w * h) {
        m.cells[i] = classes[i] == k
      }
      guard m.regions().count() <= 40000 else { raise TooComplex }
      let d = if smooth { m.compact() } else { m.path() }
      out.write_string("<path fill=\"rgb(\{r},\{g},\{b})\" d=\"\{d}\"/>")
    }
  }
  out.write_string("</svg>")
  out.to_string()
}
