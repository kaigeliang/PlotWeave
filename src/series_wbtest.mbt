///|
test "a transparent layer preserves gaps, singleton observations and separate reasons" {
  let c = settings()
  c.anchors.push({ x: 8, y: 2, })
  let data = image(11, 11, fn(x, y) {
    if (x < 3 || x == 7 || x >= 9) && y == 4 {
      c.color
    } else {
      0xffffff
    }
  })
  let a = audit(data, 11, 11, c, segments=[[0.0, 4.0, 10.0, 4.0]])
  let ranges = a.ranges()
  assert_eq(ranges.length(), 2)
  assert_eq(ranges[0].count, 4)
  assert_eq(ranges[0].first_column, 3)
  assert_eq(ranges[0].last_x, 6.0)
  assert_eq(ranges[1].status, "manual")
  let svg = a.curve_svg(11, 11, c.color)
  assert_true(svg.contains("data-start=\"0\" data-end=\"2\""))
  assert_true(svg.contains("<circle data-column=\"7\""))
  assert_true(svg.contains("M9 4L10 4"))
  assert_false(svg.contains("L3 "))
  assert_false(svg.contains("L8 "))
  assert_false(svg.contains("<image"))
}

///|
test "never infer a connection across a wholly hidden curve" {
  let c = settings()
  let a = audit(image(11, 11, fn(_, _) { 0xffffff }), 11, 11, c, segments=[
    [0.0, 3.0, 10.0, 3.0],
  ])
  let svg = a.curve_svg(11, 11, c.color)
  assert_false(svg.contains("<path"))
  assert_eq(a.ranges()[0].count, 11)
}
