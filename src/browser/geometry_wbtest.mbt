///|
test "exclusive crop boundaries and minimum extent" {
  assert_true(valid_crop(0, 0, 2, 2, 2, 2))
  assert_true(valid_crop(0.25, 2, 3, 4, 3, 4))
  for
    raw in [
      "", "0,,3,4", "0,0,4", "0,0,4,5,6", "0,0,1.9,4", "0,4,4,3", "-1,0,3,4", "0,0,5,4",
      "0,0,4,Infinity",
    ] {
    assert_eq(crop(raw, 4, 4), error("invalid crop"))
  }
  let region : Rect = @json.from_json(@json.parse(crop("0.25, 1,3,4", 4, 4)))
  assert_eq(region.l, 0.25)
  assert_eq(region.t, 1.0)
}

///|
test "preview keeps fractional downscaling but snaps enlargement" {
  let rect : Rect = { l: 0.0, t: 0.0, r: 500.0, b: 200.25, }
  let preview = rect.preview()
  assert_eq(preview.scale, 3.0)
  assert_eq(preview.w, 1500)
  assert_eq(preview.h, 601)
  let large = Rect::{ ..rect, r: 3080.0, }.preview()
  assert_eq(large.scale, 0.5)
  assert_eq(large.w, 1540)
  assert_eq(Rect::{ ..rect, r: 300.0, }.preview().scale, 4.0)
  let bounded = rect.outward(500, 200.5)
  assert_eq(bounded.b, 200.5)
}

///|
test "stroke filtering preserves independent rule and curve roles" {
  assert_eq(stroke_kind(40, 5, 0xffffff, 1), 0)
  assert_eq(stroke_kind(40, 5, 0, 0), 0)
  assert_eq(stroke_kind(20, 0, 0, 1), 3)
  assert_eq(stroke_kind(20, 0, 0xff, 1), 7)
  assert_eq(stroke_kind(20, 1, -1, 1), 1)
  assert_eq(stroke_kind(12, 1, 0, 1), 5)
  assert_eq(stroke_kind(11.99, 1, 0, 1), 1)
}

///|
test "boundary paint is retained only within the stroke allowance" {
  assert_eq(visibility(10.25, 1, 11, 2, 10, 10, true), 1)
  assert_eq(visibility(10.25, 1, 11, 2, 10, 10, false), 0)
  assert_eq(visibility(-3, 1, -0.26, 2, 10, 10, true), 0)
  assert_eq(visibility(-1, 1, 11, 2, 10, 10, false), 1)
  assert_eq(visibility(-1.01, 1, 11, 2, 10, 10, false), 2)
}

///|
test "selection ranks by segment count then decreasing original ID" {
  let rect : Rect = { l: 10, t: 20, r: 110, b: 120, }
  let ids = rect.rank_paths([
    { id: 7, count: 4, box: [0, 20, 30, 50], },
    { id: 8, count: 4, box: [10, 20, 45, 50], },
    { id: 9, count: 40, box: [10, 20, 28, 50], },
    { id: 10, count: 1, box: [10, 20, 50, 20.5], },
    { id: 11, count: 10, box: [10, 121, 50, 141], },
    { id: 12, count: 5, box: [80, 80, 120, 130], },
    { id: 13, count: 1, box: [10, 20, 50, 21], },
  ])
  assert_eq(ids, [12, 8, 7, 13])
  assert_eq(rect.project([10, 25, 30, 40], 2), [0.0, 10.0, 40.0, 40.0])
}

///|
test "project cubic control points without modifying shared source" {
  let points : FixedArray[Double] = [1, 2, 2.5, 4, 3, 6, 4, 8]
  let shifted = project_segment(points, 1, 2, 2)
  assert_eq(shifted, [0.0, 0, 3, 4, 4, 8, 6, 12])
  assert_eq(points[2], 2.5)
}

///|
test "numbered bilingual captions match adjacent figures and tables" {
  for title in ["FIG. 1", "Figure 15", "Fig2", "图三"] {
    assert_eq(caption_kind(title), 3)
  }
  assert_eq(caption_kind("Table 2"), 4)
  assert_eq(caption_kind("表十"), 4)
  assert_eq(caption_kind("Figure out"), 2)
  assert_eq(caption_kind("table of contents"), 2)
  let rect : Rect = { l: 50, t: 50, r: 100, b: 100, }
  let below : Label = { l: 50, t: 110, r: 95, b: 120, title: "Fig. 2", }
  let above : Label = { l: 50, t: 20, r: 95, b: 40, title: "Table 1", }
  assert_eq(rect.caption([below, above]), Some("Table 1"))
  assert_eq(
    rect.caption([below, { ..above, title: "Fig. 1", }]),
    Some("Fig. 2"),
  )
  assert_eq(rect.caption([{ ..below, l: 100, }, { ..above, b: 4, }]), None)
}

///|
test "device colors round to nearest channel without guessing CMYK" {
  assert_eq(device_color([0.5], false), 0x808080)
  assert_eq(device_color([-0.1, 0.5, 1.2], true), 0x0080ff)
  assert_eq(device_color([0.2, 0.4, 0.6], false), -1)
  assert_eq(device_color([0, 1, 0, 0], false), -1)
}

///|
test "page transform rotates then translates, disjoint clips stay empty" {
  let point = page_point([0, 1, -1, 0, 100, 20], 5, 7)
  assert_eq(point, [93.0, 25.0])
  let clipped = intersect([0, 0, 10, 10], [4, -1, 12, 8])
  assert_eq(clipped, [4.0, 0, 10, 8])
  let empty = intersect(clipped, [11, 4, 15, 6])
  assert_true(empty[0] > empty[2])
}

///|
test "distinguish plain digits, units and logarithmic superscripts" {
  let sizes : FixedArray[Double] = [12, 12, 8, 8]
  assert_eq(tick_text("10−2", [9, 9, 5, 5], sizes), "0.01")
  assert_eq(tick_text("102", [9, 9, 9], [12, 12, 12]), "102")
  assert_eq(tick_text("10−2", [9, 9, 9, 9], sizes), "10-2")
  assert_eq(tick_text("10kg", [9, 9, 5, 5], sizes), "10kg")
  assert_eq(tick_text(" −1 ", [], []), "-1")
}

///|
test "path preview preserves zero-padded color and original identifiers" {
  let input =
    #|[{"id":17,"color":255,"segments":2,"dashed":true}]
  assert_eq(
    @json.parse(describe_paths(input)),
    @json.parse(
      (
        #|{"pathCount":1,"paths":[{"id":17,"color":"0000ff","segments":2,"dashed":true}]}
      ),
    ),
  )
}
