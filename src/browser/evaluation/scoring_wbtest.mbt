///|
test "piecewise truth includes both endpoints and exact knots" {
  let knots : Array[Double] = [30, 90, 0]
  assert_eq(interpolate(knots, 0), 30.0)
  assert_eq(interpolate(knots, 3), 60.0)
  assert_eq(interpolate(knots, 6), 90.0)
  assert_eq(interpolate(knots, 12), 0.0)
}

///|
test "matrix coverage counts missing samples but only filled values leak" {
  let hidden : Reading = {
    x: 3.05,
    value: None,
    vector: Some(50),
    status: "path_only",
  }
  let leak = Reading::{ ..hidden, x: 3.95, value: Some(50), }
  let outside = Reading::{ ..leak, x: 4.0, }
  let score = matrix_score([hidden, leak, outside], false, true)
  assert_eq(score.columns, 3)
  assert_eq(score.accepted, 2)
  assert_eq(score.covered, 2)
  assert_eq(score.leaked, 1)
  let clean = matrix_score([leak], false, false)
  assert_eq(clean.covered, 0)
  assert_eq(clean.leaked, 0)
}

///|
test "slope challenge counts both interior endpoints, ignoring outer support" {
  let sample : Reading = {
    x: 5.1,
    value: Some(10),
    vector: Some(10),
    status: "matched",
  }
  let rows = [
    sample,
    { ..sample, x: 6.9, status: "matched_steep", },
    { ..sample, x: 6, value: None, },
    { ..sample, x: 7, },
  ]
  let score = slope_score(rows, [10, 10], true)
  assert_eq(score.total, 3)
  assert_eq(score.accepted, 2)
  assert_eq(score.matched, 1)
  assert_eq(score.steep, 1)
  assert_eq(score.errorSum, 0.0)
  assert_eq(mean_or_null(0, 0), Json::null())
}

///|
test "redraw comparison uses common support for the second error" {
  let a : Row = {
    x: 2,
    gold: 10,
    visualRedraw: Some(9),
    pathOnly: Some(11),
    pixelsOnly: Some(10),
    dual: Some(11),
    reason: "matched",
  }
  let b = Row::{ ..a, x: 4, visualRedraw: Some(15), dual: None, }
  let result = measure([a, b], r => r.visualRedraw)
  assert_eq(
    result,
    @json.parse(
      (
        #|{"coverage":1,"accepted":2,"mae":3,"commonMAE":1}
      ),
    ),
  )
  assert_eq(
    measure([b], r => r.dual),
    @json.parse(
      (
        #|{"coverage":0,"accepted":0,"mae":null,"commonMAE":null}
      ),
    ),
  )
}

///|
test "blue IoU excludes white and rejects an empty union" {
  let both = Bytes::from_array([32, 92, 222, 255, 32, 92, 222, 255])
  let one = Bytes::from_array([32, 92, 222, 255, 255, 255, 255, 255])
  let white = Bytes::makei(8, _ => 255)
  assert_eq(blue_iou(both, one), 0.5)
  assert_eq(blue_iou(white, one), 0.0)
  assert_eq(blue_iou(white, white), -1.0)
  assert_eq(blue_iou(white, b""), -1.0)
}
