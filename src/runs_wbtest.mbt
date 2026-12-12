///|
fn image(w : Int, h : Int, f : (Int, Int) -> Int) -> Bytes {
  Bytes::makei(w * h * 4, fn(i) {
    if i % 4 == 3 {
      return b'\xff'
    }
    let rgb = f(i / 4 % w, i / 4 / w)
    ((rgb >> (8 * (2 - i % 4))) & 255).to_byte()
  })
}

///|
test "weighted centers and masking an in-plot legend" {
  let cfg = settings()
  let rgba = image(11, 11, fn(_, y) {
    if y == 1 || y == 6 || y == 7 {
      cfg.color
    } else {
      0xffffff
    }
  })
  let p = pixels(rgba, 11, cfg.color)
  assert_eq(p.column(cfg, 4, 60).length(), 2)
  cfg.masks.push({ left: 4, right: 9, top: 0, bottom: 2, })
  let runs = p.column(cfg, 4, 60)
  assert_eq(runs.length(), 1)
  assert_eq(runs[0].y, 6.5)
  assert_eq(runs[0].width, 2)
}

///|
test "transparent black is white on paper" {
  assert_eq(pixels(Bytes::make(4, 0), 1, 0xffffff).distance(0, 0), 0)
}

///|
test "global continuity, gaps and manual pins" {
  let c = settings()
  let data = image(11, 11, fn(x, y) {
    if (y == 7 && x != 5) || (y == 1 && x < 4) {
      c.color
    } else {
      0xffffff
    }
  })
  let pixels = pixels(data, 11, c.color)
  let picks = pixels.track(c, 60)
  assert_true(picks[0] is Some({ y: 7.0, multiple: true, .. }))
  assert_true(picks[5] is None)
  c.anchors.push({ x: 5, y: 8, })
  assert_true(pixels.track(c, 60)[5] is Some({ y: 8.0, width: 0, .. }))
}
