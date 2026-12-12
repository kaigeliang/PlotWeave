///|
test "bimodal threshold, inverse and clipping" {
  let bytes = b"\x00\xff\x00\xff"
  assert_eq(otsu(bytes), 127)
  let paper = threshold(bytes, 2, 2, 127, invert=true)
  assert_eq(paper.area(), 2)
  assert_true(paper.get(1, 0))
  paper.set(-1, 1, true)
  assert_false(paper.get(-1, 1))
  let clone = paper.copy()
  clone.set(0, 0, true)
  assert_eq(paper.area(), 2)
}

///|
test "diagonals stay separate and 1px neck fails the erosion test" {
  let m = Mask::new(7, 3)
  for y in 0..<3 {
    for x in 0..<7 {
      m.set(x, y, x != 3)
    }
  }
  assert_eq(m.regions().count(), 2)
  assert_eq(m.clean(10).area(), 0)
  m.set(3, 1, true)
  assert_eq(m.regions().count(), 1)
  assert_eq(m.erode(1).regions().count(), 2)
  assert_eq(m.erode(2).area(), 0)
  let d = Mask::new(2, 2)
  d.set(0, 0, true)
  d.set(1, 1, true)
  assert_eq(d.regions().count(), 2)
}
