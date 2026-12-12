///|
/// Search for rows of distinct text cells on either side of a table caption.
/// Separate left/right columns before grouping by baseline.
fn rows_near(cap : Mark, text : Array[Mark], w : Double, above : Bool) -> Mark? {
  let center = (cap.l + cap.r) / 2.0
  let left = if center > 0.61 * w && cap.l > w * 0.45 { w * 0.48 } else { 0.0 }
  let right = if center < 0.39 * w && cap.r < w * 0.55 { w * 0.52 } else { w }
  let lines = text.filter(m => {
    let gap = if above { cap.t - m.b } else { m.t - cap.b }
    gap >= -1.0 &&
    gap <= 360.0 &&
    m.l >= left &&
    m.r <= right &&
    m.r - m.l < (right - left) * 0.68 &&
    m.b - m.t <= 20.0
  })
  lines.sort_by(fn(a, b) {
    if above {
      b.b.compare(a.b)
    } else {
      a.t.compare(b.t)
    }
  })
  let mut result : Mark? = None
  let mut rows = 0
  let mut i = 0
  while i < lines.length() {
    let first = lines[i]
    let mut row = first
    let mut separate = false
    i += 1
    while i < lines.length() &&
          (lines[i].t + lines[i].b - first.t - first.b).abs() < 7.0 {
      let m = lines[i]
      if m.l - row.r >= 3.0 || row.l - m.r >= 3.0 {
        separate = true
      }
      row = row.union(m)
      i += 1
    }
    if !separate || row.r - row.l < 32.0 {
      continue
    }
    match result {
      None => {
        let gap = if above { cap.t - row.b } else { row.t - cap.b }
        if gap > 49.0 {
          break
        }
        if !shares_x(cap, row) {
          continue
        }
        result = Some({ ..row, kind: 0, })
      }
      Some(g) => {
        if !row.near(g, 0.0, 12.0) {
          break
        }
        result = Some(g.union(row))
      }
    }
    rows += 1
  }
  if rows >= 2 {
    result
  } else {
    None
  }
}

///|
fn table_rows(cap : Mark, text : Array[Mark], w : Double) -> Mark? {
  let up = rows_near(cap, text, w, true)
  let down = rows_near(cap, text, w, false)
  match (up, down) {
    (Some(a), Some(b)) => if cap.t - a.b < b.t - cap.b { up } else { down }
    (Some(_), _) => up
    _ => down
  }
}
