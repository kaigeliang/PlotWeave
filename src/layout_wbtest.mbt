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

///|
test "shared wide caption combines subfigures; separate labels split" {
  let panels : Array[Mark] = [
    { l: 50, t: 30, r: 220, b: 180, kind: 1, },
    { l: 280, t: 30, r: 520, b: 180, kind: 1, },
  ]
  let one = panels.copy()
  one.push({ l: 50, t: 200, r: 520, b: 212, kind: 3, })
  assert_eq(locate(one, 600, 800).length(), 1)
  assert_eq(locate_basic(one, 600, 800).length(), 2)
  panels.push({ l: 50, t: 193, r: 220, b: 202, kind: 3, })
  panels.push({ l: 280, t: 193, r: 461, b: 202, kind: 3, })
  assert_eq(locate(panels, 600, 800).length(), 2)
}

///|
test "caption with aligned text cells is a table even without lines" {
  let marks : Array[Mark] = [{ l: 70, t: 80, r: 240, b: 93, kind: 4, }]
  for y in [100.0, 116.0, 132.0] {
    for x in [70.0, 130.0, 190.0] {
      marks.push({ l: x, t: y, r: x + 33, b: y + 10, kind: 2, })
    }
  }
  let found = locate(marks, 600, 800)
  assert_eq(found.length(), 1)
  assert_eq(found[0].t, 98.0)
  assert_eq(found[0].b, 144.0)
}

///|
test "page border lines alone never trigger a table" {
  let marks : Array[Mark] = [
    { l: 70, t: 80, r: 540, b: 81, kind: 0, },
    { l: 70, t: 190, r: 540, b: 191, kind: 0, },
  ]
  assert_eq(locate(marks, 600, 800).length(), 0)
}
