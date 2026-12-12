///|
test "white occlusion and displaced pixel do not become confident values" {
  let c = settings()
  let rgba = image(11, 11, fn(x, y) {
    if (x < 5 && y == 3) || (x > 7 && y == 7) {
      c.color
    } else {
      0xffffff
    }
  })
  let r = audit(rgba, 11, 11, c, segments=[[0.0, 3.0, 10.0, 3.0]])
  assert_eq(r.accepted, 5)
  assert_eq(r.review, 6)
  assert_eq(r.samples[5].status, "path_only")
  assert_eq(r.samples[6].value, None)
  assert_eq(r.samples[8].status, "disagree")
  assert_true(r.csv().contains("5,5,,path_only,"))
}

///|
test "manual observations keep both independent evidence channels" {
  let c = settings()
  c.anchors.push({ x: 4, y: 8, })
  let r = audit(
    image(11, 11, fn(_, y) { if y == 3 { c.color } else { 0xffffff } }),
    11,
    11,
    c,
    segments=[[0.0, 3.0, 10.0, 3.0]],
  )
  let s = r.samples[4]
  assert_eq(s.status, "manual")
  assert_eq(s.manual, Some(20.0))
  assert_eq(s.visible, Some(70.0))
  assert_eq(s.vector, Some(70.0))
  assert_eq(s.value, None)
}
