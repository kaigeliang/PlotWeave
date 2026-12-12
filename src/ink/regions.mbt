///|
/// Labels start at one. Background is zero. Index zero of sizes is unused.
pub struct Regions {
  priv labels : FixedArray[Int32]
  priv sizes : Array[Int32]
  priv width : Int32
}

///|
pub fn Regions::count(self : Regions) -> Int32 {
  self.sizes.length() - 1
}

///|
pub fn Regions::size(self : Regions, id : Int32) -> Int32 {
  if id > 0 && id < self.sizes.length() {
    self.sizes[id]
  } else {
    0
  }
}

///|
pub fn Regions::at(self : Regions, x : Int32, y : Int32) -> Int32 {
  if x < 0 || x >= self.width || y < 0 || y >= self.labels.length() / self.width {
    0
  } else {
    self.labels[y * self.width + x]
  }
}

///|
fn Mask::neighbor(self : Mask, i : Int32, d : Int32) -> Int32 {
  match d {
    0 => if i % self.width > 0 { i - 1 } else { -1 }
    1 => if i >= self.width { i - self.width } else { -1 }
    2 => if i % self.width + 1 < self.width { i + 1 } else { -1 }
    _ => if i + self.width < self.cells.length() { i + self.width } else { -1 }
  }
}

///|
/// Flood-fill with edge adjacency. Corner contact cannot hold two pieces.
pub fn Mask::regions(self : Mask) -> Regions {
  let labels = FixedArray::make(self.cells.length(), 0)
  let sizes = [0]
  let queue = Array(capacity=256)
  for i in 0..<self.cells.length() {
    if !self.cells[i] || labels[i] != 0 {
      continue
    }
    let id = sizes.length()
    labels[i] = id
    queue.clear()
    queue.push(i)
    let mut head = 0
    while head < queue.length() {
      let p = queue[head]
      head += 1
      for d in 0..<4 {
        let q = self.neighbor(p, d)
        if q >= 0 && self.cells[q] && labels[q] == 0 {
          queue.push(q)
          labels[q] = id
        }
      }
    }
    sizes.push(queue.length())
  }
  { labels, sizes, width: self.width, }
}

///|
/// Filter by retained area; never fill background holes implicitly.
pub fn Mask::clean(self : Mask, minimum : Int32) -> Mask {
  let result = self.copy()
  if minimum > 1 {
    let parts = self.regions()
    for i in 0..<self.cells.length() {
      if parts.size(parts.labels[i]) < minimum {
        result.cells[i] = false
      }
    }
  }
  result
}

///|
/// Simulate loss of thin material with a diamond structuring element.
pub fn Mask::erode(self : Mask, radius : Int32) -> Mask raise PaperError {
  guard radius >= 0 && radius <= 64 else { raise BadOption }
  let out = self.copy()
  if radius == 0 {
    return out
  }
  let dist = FixedArray::make(self.cells.length(), 0)
  let w = self.width
  for i in 0..<self.cells.length() {
    if self.cells[i] {
      let a = if i % w == 0 { 0 } else { dist[i - 1] }
      let b = if i < w { 0 } else { dist[i - w] }
      dist[i] = 1 + @cmp.minimum(a, b)
    }
  }
  for k in 0..<self.cells.length() {
    let i = self.cells.length() - 1 - k
    let a = if i % w == w - 1 { 0 } else { dist[i + 1] }
    let b = if i + w >= dist.length() { 0 } else { dist[i + w] }
    dist[i] = @cmp.minimum(dist[i], 1 + @cmp.minimum(a, b))
    out.cells[i] = dist[i] > radius
  }
  out
}
