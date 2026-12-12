///|
/// Binary raster in row-major order. True means retained material.
pub struct Mask {
  width : Int32
  height : Int32
  priv cells : FixedArray[Bool]
}

///|
pub suberror PaperError {
  BadSize
  BadOption
  TooComplex
}

///|
pub fn Mask::new(width : Int32, height : Int32) -> Mask raise PaperError {
  guard width > 0 && height > 0 && width <= 1536 && height <= 1536 else {
    raise BadSize
  }
  { width, height, cells: FixedArray::make(width * height, false), }
}

///|
/// Coordinates beyond the paper are background.
pub fn Mask::get(self : Mask, x : Int32, y : Int32) -> Bool {
  x >= 0 &&
  y >= 0 &&
  x < self.width &&
  y < self.height &&
  self.cells[y * self.width + x]
}

///|
pub fn Mask::set(self : Mask, x : Int32, y : Int32, solid : Bool) -> Unit {
  if x >= 0 && y >= 0 && x < self.width && y < self.height {
    self.cells[y * self.width + x] = solid
  }
}

///|
pub fn Mask::copy(self : Mask) -> Mask {
  { ..self, cells: self.cells.copy(), }
}

///|
pub fn Mask::area(self : Mask) -> Int32 {
  let mut n = 0
  for c in self.cells {
    if c {
      n += 1
    }
  }
  n
}

///|
/// Otsu's between-class variance. Use the midpoint of a tied plateau.
pub fn otsu(gray : Bytes) -> Int32 {
  let counts = FixedArray::make(256, 0.0)
  let mut sum = 0.0
  for b in gray {
    counts[b.to_int()] += 1.0
    sum += b.to_int().to_double()
  }
  let mut left = 0.0
  let mut partial = 0.0
  let mut best = -1.0
  let mut first = 127
  let mut last = 127
  for i in 0..<255 {
    left += counts[i]
    partial += counts[i] * i.to_double()
    let right = gray.length().to_double() - left
    if left == 0.0 || right == 0.0 {
      continue
    }
    let diff = partial / left - (sum - partial) / right
    let score = diff * diff * left * right
    if score > best {
      best = score
      first = i
      last = i
    } else if score == best {
      last = i
    }
  }
  (first + last) / 2
}

///|
/// Threshold 8-bit luminance, optionally invert foreground selection.
pub fn threshold(
  gray : Bytes,
  width : Int32,
  height : Int32,
  level : Int32,
  invert~ : Bool = false,
) -> Mask raise PaperError {
  let mask = Mask::new(width, height)
  guard gray.length() == width * height else { raise BadSize }
  guard level >= 0 && level <= 255 else { raise BadOption }
  for i in 0..<gray.length() {
    mask.cells[i] = (gray[i].to_int() <= level) != invert
  }
  mask
}
