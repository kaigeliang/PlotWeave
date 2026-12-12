///|
fn bitmap(w : Int32, h : Int32, bits : Int32) -> Mask raise PaperError {
  let m = Mask::new(w, h)
  for i in 0..<(w * h) {
    m.cells[i] = (bits & (1 << i)) != 0
  }
  m
}

///|
test "all 3x3 contours preserve signed area and pixel-center parity" {
  for bits in 0..<512 {
    let m = bitmap(3, 3, bits)
    let loops = m.contours()
    let filled = Mask::new(3, 3)
    let mut twice = 0
    for ring in loops {
      assert_true(ring.length() >= 4)
      for i, p in ring {
        let q = ring[(i + 1) % ring.length()]
        twice += p.x * q.y - q.x * p.y
        if p.x == q.x {
          for y in @cmp.minimum(p.y, q.y)..<@cmp.maximum(p.y, q.y) {
            for x in 0..<p.x {
              filled.set(x, y, !filled.get(x, y))
            }
          }
        }
      }
    }
    assert_eq(twice, 2 * m.area())
    for i in 0..<9 {
      assert_eq(filled.cells[i], m.cells[i])
    }
  }
}

///|
test "a hole is emitted separately from the outer border" {
  let m = bitmap(3, 3, 495)
  assert_eq(m.contours().length(), 2)
  assert_eq(m.path(), "M0 0H3V3H0ZM1 1V2H2V1Z")
}

///|
test "palette output has editable paths and no embedded raster" {
  let data = b"\xff\x00\x00\xff\xff\xff\xff\xff\xff\x00\x00\xff\xff\xff\xff\xff"
  let svg = trace(data, 2, 2, 8, -1, true)
  assert_true(svg.contains("rgb(255,0,0)"))
  assert_true(svg.contains("<path"))
  assert_false(svg.contains("image"))
  assert_true(trace(data, 2, 2, 1, 100, false).contains("M0 0H1V2H0Z"))
}
