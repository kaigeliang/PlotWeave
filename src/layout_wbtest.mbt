///|
test "two-column layout, attached tick label, excluded caption and full background" {
  let marks : Array[Mark] = [
    { l: 0, t: 0, r: 600, b: 800, kind: 0, },
    { l: 50, t: 40, r: 250, b: 150, kind: 0, },
    { l: 250, t: 40, r: 250, b: 170, kind: 0, },
    { l: 27, t: 40, r: 46, b: 53, kind: 2, },
    { l: 52, t: 174, r: 166, b: 186, kind: 3, },
    { l: 300, t: 42, r: 540, b: 165, kind: 1, },
  ]
  let groups = locate(marks, 600, 800)
  assert_eq(groups.length(), 2)
  assert_eq(groups[0].l, 24.0)
  assert_eq(groups[0].b, 173.0)
  assert_eq(groups[1].kind, 1)
}
