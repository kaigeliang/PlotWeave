///|
test "reject oversize and truncated buffers before any pixel indexing" {
  assert_true(image_fits(4000, 3000, true))
  assert_false(image_fits(4000, 3001, true))
  assert_false(image_fits(8193, 2, true))
  assert_false(image_fits(1, 8, true))
  assert_true(image_fits(1, 8, false))
  assert_eq(opaque_rgba(b"abc", 1, 1, 4).length(), 0)
  assert_eq(opaque_rgba(b"ab", 1, 1, 2).length(), 0)
  assert_eq(rgb_bytes(b"abc", 1, 1).length(), 0)
  assert_eq(raster_crop(b"", 3, 3, 0, 0, 2, 2).length(), 0)
}

///|
test "premultiplied alpha is composited exactly once on white" {
  let input = Bytes::from_array([0, 0, 0, 0, 20, 50, 80, 128, 20, 50, 80, 255])
  let out = opaque_rgba(input, 3, 1, 4)
  assert_eq(out, [255, 255, 255, 255, 147, 177, 207, 255, 20, 50, 80, 255])
  let rgb = rgb_bytes(Bytes::makei(out.length(), i => out[i]), 3, 1)
  assert_eq(rgb, [255, 255, 255, 147, 177, 207, 20, 50, 80])
  let back = opaque_rgba(Bytes::makei(rgb.length(), i => rgb[i]), 3, 1, 3)
  assert_eq(back, out)
}

///|
test "fractional raster window and last-row stride" {
  let window = @json.parse(raster_window(1.9, 1.1, 4, 3.5, 4, 4))
  assert_eq(
    window,
    @json.parse(
      (
        #|{"left":1,"top":1,"w":3,"h":3}
      ),
    ),
  )
  let source = Bytes::makei(4 * 4 * 4, i => i.to_byte())
  let view = raster_crop(source, 4, 4, 1, 1, 3, 3)
  assert_eq(view.length(), 36)
  assert_eq(view[0], 20)
  assert_eq(view[12], 36)
  assert_eq(view[35], 63)
  assert_eq(raster_crop(source, 4, 4, 2, 1, 3, 3).length(), 0)
  assert_eq(raster_crop(source, 4, 4, 1, -1, 3, 3).length(), 0)
}
