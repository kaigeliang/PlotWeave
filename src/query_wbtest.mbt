///|
test "queries never snap across a withheld sample or invent a midpoint" {
  let c = settings()
  let data = image(11, 11, fn(x, y) {
    if x != 5 && y == 3 {
      c.color
    } else {
      0xffffff
    }
  })
  let a = audit(data, 11, 11, c, segments=[[0.0, 3.0, 10.0, 3.0]])
  assert_eq(a.query(3.0).value, Some(70.0))
  assert_eq(a.query(3.5).status, "between")
  assert_eq(a.query(3.5).value, None)
  let gap = a.query(4.9)
  assert_eq(gap.status, "unsupported")
  assert_eq(gap.samples[1].status, "path_only")
  assert_eq(gap.samples[1].vector, Some(70.0))
  assert_eq(gap.value, None)
  assert_eq(a.query(5.0).samples.length(), 1)
  assert_eq(a.query(5.0).value, None)
  assert_eq(a.query(5.1).status, "unsupported")
  assert_eq(a.query(10.1).samples.length(), 0)
  assert_eq(a.query(-1.0).status, "out_of_range")
  assert_eq(a.query(10.0).status, "exact")
}

///|
test "reverse log queries keep lower and upper neighbors in data order" {
  let s = settings()
  let c = { ..s, frame: { ..s.frame, x0: 100.0, x1: 1.0, log_x: true, }, }
  let a = audit(
    image(11, 11, fn(_, y) { if y == 3 { c.color } else { 0xffffff } }),
    11,
    11,
    c,
  )
  let q = a.query(12.0)
  assert_eq(q.status, "between")
  assert_eq(q.samples[0].column, 5)
  assert_eq(q.samples[1].column, 4)
  assert_true(q.samples[0].x < 12.0 && q.samples[1].x > 12.0)
  let sample = a.samples[4]
  assert_eq(a.query(sample.x).value, sample.value)
  a.samples[4] = { ..sample, x: a.samples[3].x, }
  let invalid = try {
    ignore(a.query(12.0))
    false
  } catch {
    Invalid(_) => true
  }
  assert_true(invalid)
}
