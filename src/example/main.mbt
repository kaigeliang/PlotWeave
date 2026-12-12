///|
/// A nine-column line lies behind a three-column white annotation. The
/// example needs no files, JavaScript host, browser or decoder.
fn run_example() -> Unit raise {
  let w = 9
  let h = 7
  let rgba = Bytes::makei(w * h * 4, fn(i) {
    let x = i / 4 % w
    let y = i / 4 / w
    if y == 3 && (x < 3 || x > 5) && i % 4 < 2 {
      0
    } else {
      255
    }
  })
  let frame : @plotweave.Frame = {
    left: 0,
    top: 0,
    right: w - 1,
    bottom: h - 1,
    x0: 0,
    x1: 8,
    y0: 0,
    y1: 60,
    log_x: false,
    log_y: false,
  }
  let settings : @plotweave.Settings = {
    frame,
    color: 0x0000ff,
    tolerance: 55,
    anchors: [],
    masks: [],
  }
  let line = [[0.0, 3.0, 8.0, 3.0]]
  let result = @plotweave.audit(rgba, w, h, settings, segments=line)
  println(result.csv())
  assert_eq(result.accepted, 6)
  assert_eq(result.samples[4].value, None)
  assert_eq(result.samples[4].vector, Some(30.0))
  let svg = @ink.trace(rgba, w, h, 1, -1, false)
  assert_true(svg.contains("<path"))
  println("Accepted 6 of 9. The 3 covered samples stay blank.")
}

///|
fn main {
  run_example() catch {
    e => abort(e.to_string())
  }
}
