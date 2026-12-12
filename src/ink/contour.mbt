///|
pub(all) struct Point {
  x : Int32
  y : Int32
}

///|
/// Return closed lattice loops without a repeated last vertex. Keep material
/// on the right in screen coordinates, turning right at corner contacts.
pub fn Mask::contours(self : Mask) -> Array[Array[Point]] {
  let stride = self.width + 1
  let edges = FixedArray::make(stride * (self.height + 1), 0)
  for i in 0..<self.cells.length() {
    if !self.cells[i] {
      continue
    }
    let x = i % self.width
    let y = i / self.width
    let p = y * stride + x
    if !self.get(x, y - 1) {
      edges[p] = edges[p] | 1
    }
    if !self.get(x + 1, y) {
      edges[p + 1] = edges[p + 1] | 2
    }
    if !self.get(x, y + 1) {
      edges[p + stride + 1] = edges[p + stride + 1] | 4
    }
    if !self.get(x - 1, y) {
      edges[p + stride] = edges[p + stride] | 8
    }
  }
  let offsets = [1, stride, -1, -stride]
  let loops = []
  for start in 0..<edges.length() {
    while edges[start] != 0 {
      let mut dir = 0
      while (edges[start] & (1 << dir)) == 0 {
        dir += 1
      }
      let mut v = start
      let points = [Point::{ x: v % stride, y: v / stride, }]
      while true {
        edges[v] = edges[v] ^ (1 << dir)
        v += offsets[dir]
        if v == start {
          break
        }
        let right = (dir + 1) % 4
        let next = if (edges[v] & (1 << right)) != 0 {
          right
        } else if (edges[v] & (1 << dir)) != 0 {
          dir
        } else {
          (dir + 3) % 4
        }
        if next != dir {
          points.push({ x: v % stride, y: v / stride, })
        }
        dir = next
      }
      loops.push(points)
    }
  }
  loops
}

///|
/// Exact pixel-edge path, suitable for fill-rule="evenodd".
pub fn Mask::path(self : Mask) -> String {
  let buf = StringBuilder()
  for ring in self.contours() {
    for i, p in ring {
      if i == 0 {
        buf.write_string("M\{p.x} \{p.y}")
      } else if p.x == ring[i - 1].x {
        buf.write_string("V\{p.y}")
      } else {
        buf.write_string("H\{p.x}")
      }
    }
    buf.write_string("Z")
  }
  buf.to_string()
}

///|
pub fn Mask::svg(self : Mask) -> String {
  "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 \{self.width} \{self.height}\"><path fill-rule=\"evenodd\" d=\"\{self.path()}\"/></svg>"
}
