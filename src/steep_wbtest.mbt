///|
test "diagonal band matches both half-columns only for centered high slopes" {
  let f = settings().frame
  let c = { ..settings(), frame: { ..f, bottom: 99, }, }
  for direction in [-1, 1] {
    let slope = 6 * direction
    let segments = [
      [0.0, (50 - 5 * slope).to_double(), 10.0, (50 + 5 * slope).to_double()],
    ]
    fn paint(skip : Int32, shift : Int32, extra : Bool) -> Bytes {
      image(11, 100, fn(x, y) {
        let center = 50 + (x - 5) * slope + slope / 2 + shift
        if (x != skip && y >= center - 8 && y < center + 8) || (extra && y == 1) {
          c.color
        } else {
          0xffffff
        }
      })
    }
    let ok = audit(paint(-1, 0, false), 11, 100, c, segments~)
    assert_eq(ok.samples[5].status, "matched_steep")
    assert_eq(ok.samples[5].value, ok.samples[5].aligned_visible)
    for
      bad in [
        paint(4, 0, false),
        paint(5, 0, false),
        paint(-1, 4, false),
        paint(-1, 0, true),
      ] {
      let test_result = audit(bad, 11, 100, c, segments~)
      assert_eq(test_result.samples[5].value, None)
    }
  }
}

///|
test "a masked path stays excluded beside a visible stroke" {
  let cfg = settings()
  cfg.masks.push({ left: 4, top: 3, right: 6, bottom: 3, })
  let data = image(11, 11, fn(_, y) {
    if y == 4 {
      cfg.color
    } else {
      0xffffff
    }
  })
  let a = audit(data, 11, 11, cfg, segments=[[0.0, 3.0, 10.0, 3.0]])
  assert_eq(a.samples[5].status, "excluded")
  assert_eq(a.samples[5].value, None)
  assert_true(a.samples[5].visible is Some(_))
}
