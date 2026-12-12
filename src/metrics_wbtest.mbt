///|
test "RGB metrics distinguish missing ink from a changed alpha byte" {
  let input = b"\xff\xff\xff\xff\x00\xff\xff\xff"
  let output = b"\xff\xff\xff\x00\xff\xff\xff\xff"
  let info = compare_pixels(input, output)
  let expected : Json = {
    "mae": 42.5,
    "pixels": 2,
    "changed": 1,
    "ink": 1,
    "inputInk": 1,
    "outputInk": 0,
  }
  assert_eq(info, expected)
  assert_eq(difference_map(input, output), b"\x11\x24\x37\xff\xff\xd1\x77\xff")
  assert_eq(difference_map(input, output), difference_map(output, input))
}
