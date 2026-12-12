///|
fn settings() -> Settings {
  {
    frame: {
      left: 0,
      right: 10,
      top: 0,
      bottom: 10,
      x0: 0.0,
      x1: 10.0,
      y0: 0.0,
      y1: 100.0,
      log_x: false,
      log_y: false,
    },
    color: 0x0055aa,
    tolerance: 60,
    anchors: [],
    masks: [],
  }
}

///|
test "image y increases downward; log and reversed axes" {
  let cfg = settings()
  let f = cfg.frame
  assert_eq(f.y_value(2.0), 80.0)
  let rev = { ..f, x0: 100.0, x1: 1.0, log_x: true, y0: 20.0, y1: 0.0, }
  assert_true((rev.x_value(5.0) - 10.0).abs() < 1.0e-8)
  assert_eq(rev.y_value(0.0), 0.0)
  assert_eq(rev.y_value(10.0), 20.0)
  let parsed = parse_settings(cfg.to_json().stringify())
  parsed.validate(11, 11)
}

///|
test "three ticks distinguish log from linear and two are insufficient" {
  let ticks : Array[Tick] = [{ pos: 0, value: 1, }, { pos: 1, value: 100, }]
  assert_true(fit(ticks) is None)
  ticks.push({ pos: 0.5, value: 10, })
  assert_true(fit(ticks) is Some((1.0, 100.0, true)))
  ticks.push({ pos: 0.3, value: 9, })
  assert_true(fit(ticks) is None)
}
