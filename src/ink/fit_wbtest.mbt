///|
test "fractional cell integration includes a thin line in both output cells" {
  let line = b"\xff\xff\xff\xff\x00\x00\x00\xff\xff\xff\xff\xff"
  let half = b"\xaa\xaa\xaa\xff\xaa\xaa\xaa\xff"
  assert_eq(area_reduce(line, 3, 1, 2, 1), half)
  assert_eq(area_reduce(line, 1, 3, 1, 2), half)
  let alpha = b"\x00\x00\x00\x00\x00\x00\x00\xff"
  assert_eq(area_reduce(alpha, 1, 2, 1, 1), b"\x80\x80\x80\xff")
}

///|
test "large photographs fit the contour grid, small originals stay at original size" {
  let stripe = Bytes::makei(2000 * 4 * 4, i => {
    if i % 4 == 3 || i / 4 % 2000 >= 1000 {
      255
    } else {
      0
    }
  })
  let svg = trace_fitted(stripe, 2000, 4, 1, -1, false, 1000)
  assert_true(svg.contains("viewBox=\"0 0 1000 2\""))
  assert_true(svg.contains("M0 0H500V2H0Z"))
  let small = b"\x00\x00\x00\xff"
  assert_eq(
    trace_fitted(small, 1, 1, 1, 50, false, 10),
    trace(small, 1, 1, 1, 50, false),
  )
}
