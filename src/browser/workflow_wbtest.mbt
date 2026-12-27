///|
test "an edit only replaces anchors in its own column" {
  let initial = initial_settings(11, 11, "null", 0x205cde)
  let first = edit_settings(initial, "point", 0, 0, 3, 4, 11, 11)
  let second = edit_settings(first, "point", 0, 0, 7, 2, 11, 11)
  let third = edit_settings(second, "point", 0, 0, 3, 8, 11, 11)
  let cfg = @plotweave.parse_settings(third)
  assert_eq(cfg.anchors.length(), 2)
  assert_eq(cfg.anchors[0].x, 7)
  assert_eq(cfg.anchors[1].x, 3)
  assert_eq(cfg.anchors[1].y, 8)
  assert_eq(@plotweave.parse_settings(first).anchors[0].y, 4)
  let invalid = edit_settings(third, "frame", 1, 1, 5, 5, 11, 11)
  assert_true(invalid.contains("anchors must be inside"))
}

///|
test "reverse drags preserve calibration and normalize mask corners" {
  let initial = initial_settings(11, 11, "null", 0)
  let resized = edit_settings(initial, "frame", 9, 8, 2, 1, 11, 11)
  let masked = edit_settings(resized, "mask", 7, 1, 4, 4, 11, 11)
  let cfg = @plotweave.parse_settings(masked)
  assert_eq(cfg.frame.left, 2)
  assert_eq(cfg.frame.bottom, 8)
  assert_eq(cfg.frame.x1, 10.0)
  assert_eq(cfg.masks[0].left, 4)
  assert_eq(cfg.masks[0].bottom, 4)
  assert_true(
    edit_settings(initial, "frame", 5, 1, 5, 3, 11, 11).contains(
      "invalid plot rectangle",
    ),
  )
}

///|
test "path ambiguity requires user input unless pixels were requested" {
  let a : Candidate = { id: 17, color: 123, }
  let b : Candidate = { id: 23, color: 456, }
  assert_eq(choose_path([], false, 0), -1)
  assert_eq(choose_path([a], false, 0), 0)
  assert_eq(choose_path([a, b], false, 23), 1)
  assert_eq(choose_path([a, b], true, 0), -1)
  let ambiguous = choose_path([a, b], false, 0) catch {
    BadArgument(message) =>
      if message.contains("multiple paths") {
        -2
      } else {
        -1
      }
  }
  assert_eq(ambiguous, -2)
  let missing = choose_path([a], false, 99) catch { BadArgument(_) => -2 }
  assert_eq(missing, -2)
}

///|
test "CLI calibration overrides do not modify the source configuration" {
  let plan = audit_plan(
    (
      #|{"paths":[{"id":21,"color":9}],"pixels":false,"requested":21,"frame":null,"configuration":{"color":123,"tolerance":15,"anchors":[]},"color":0,"tolerance":180}
    ),
  )
  assert_eq(
    @json.parse(plan),
    @json.parse(
      (
        #|{"index":0,"settings":{"color":0,"tolerance":180,"anchors":[]}}
      ),
    ),
  )
  let absent = audit_plan(
    (
      #|{"paths":[],"pixels":true,"requested":0,"frame":null,"configuration":null}
    ),
  )
  guard @json.parse(absent) is Object(fields) else {
    fail("missing diagnostic")
  }
  assert_true(fields["exit"] is Number(3.0, ..))
}

///|
test "strict policy preserves distinct partial and empty outcomes" {
  assert_eq(outcome(true, true, true, true, true), "[\"partial\",1]")
  assert_eq(outcome(true, true, false, true, false), "[\"review_required\",3]")
  assert_eq(outcome(false, true, false, false, false), "[\"empty\",0]")
  assert_eq(outcome(false, false, true, false, false), "[\"review\",0]")
  assert_eq(outcome(true, false, false, true, false), "[\"ok\",0]")
}

///|
test "SVG inventory separates definitions, bitmap elements and uses" {
  let svg =
    #|<svg viewBox="0 0 320 100"><defs><path id="p"/></defs><use href="#p"/><image/><pathology/><path/></svg>
  let tags = elements(svg)
  assert_eq(tags.images, 1)
  assert_eq(tags.paths, 2)
  assert_eq(tags.uses, 1)
  assert_eq(tracing_grid(svg), Some([320, 100]))
  assert_eq(tracing_grid("<svg/>"), None)
  let exported = @json.parse(export_info(svg, true, 1, 0))
  assert_eq(
    exported,
    @json.parse(
      (
        #|{"images":1,"paths":2,"flags":["embedded_images","cross_boundary_objects","approximate_trace"],"tracingGrid":[320,100]}
      ),
    ),
  )
}

///|
test "a blank render needs review even at zero pixel error" {
  assert_eq(
    @json.parse(render_policy(0, 0, 0, 0, false)),
    @json.parse(
      (
        #|{"review":true,"flags":["low_or_blank_ink"]}
      ),
    ),
  )
  assert_eq(
    @json.parse(render_policy(10, 11, 2, 2, true)),
    @json.parse(
      (
        #|{"review":false,"flags":["alternate_renderer"]}
      ),
    ),
  )
  assert_eq(
    @json.parse(render_policy(10, 11, 2, -1, false)),
    @json.parse(
      (
        #|{"review":false,"flags":[]}
      ),
    ),
  )
}

///|
test "replay ignores only the UI edge annotation" {
  let original =
    #|{"samples":[{"column":12,"status":"path_only","edge":true}],"accepted":0}
  let clean =
    #|{"samples":[{"column":12,"status":"path_only"}],"accepted":0}
  let filled =
    #|{"samples":[{"column":12,"status":"path_only","value":0}],"accepted":0}
  assert_true(same_report(original, clean))
  assert_false(same_report(filled, clean))
  assert_false(same_report("{}", clean))
  assert_false(same_report("invalid", clean))
}

///|
test "replay requires SVG digests on both sides or neither" {
  let legacy =
    #|{"imageHash":"image","csvHash":"samples"}
  let current =
    #|{"imageHash":"image","csvHash":"samples","svgHash":"curve"}
  assert_true(same_files(legacy, legacy))
  assert_true(same_files(current, current))
  assert_false(same_files(legacy, current))
  assert_false(same_files(current, legacy))
  assert_false(same_files("{}", "{}"))
}

///|
test "geometry compares cubic controls, dash state and crop coordinates" {
  let original =
    #|{"id":1,"color":0,"dashed":false,"segs":[[1,2,3,4,5,6,7,8]]}
  let changed =
    #|{"id":1,"color":0,"dashed":false,"segs":[[1,2,3,4,5,6.01,7,8]]}
  let dashed =
    #|{"id":1,"color":0,"dashed":true,"segs":[[1,2,3,4,5,6,7,8]]}
  assert_true(same_geometry(original, original))
  assert_false(same_geometry(original, changed))
  assert_false(same_geometry(original, dashed))
  assert_false(same_geometry(original, "null"))
}
