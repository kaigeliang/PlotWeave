///|
test "reversed stroke, separated subpaths and double crossing" {
  let grid = sample(settings().frame, [
    [4.0, 4.0, 0.0, 0.0],
    [3.0, 8.0, 4.0, 8.0],
    [6.0, 1.0, 10.0, 1.0],
  ])
  assert_true(grid[0] is Some({ low: 0.0, .. }))
  assert_true(grid[3] is Some({ low: 3.0, high: 8.0, }))
  assert_true(grid[5] is None)
}

///|
test "cubic midpoint and vertical span" {
  let grid = sample(settings().frame, [
    [0.0, 0.0, 0.0, 8.0, 10.0, 8.0, 10.0, 0.0],
    [8.0, 0.0, 8.0, 9.0],
  ])
  assert_true(grid[5] is Some({ low: 6.0, .. }))
  assert_true(grid[8] is Some({ low: 0.0, high: 9.0, }))
}
