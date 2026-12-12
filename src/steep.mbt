///|
/// A PDF path is sampled at integer X. Pixel X represents [X,X+1);
/// a near-vertical stroke can move several rows across that single cell.
/// Only consider a locally straight, single-valued path. Verify the two
/// visible columns on either side of X independently at all three tolerances.
/// Reject gaps, multiple runs, implausible perpendicular widths and bends.
fn aligned_steep(
  i : Int32,
  paths : FixedArray[Crossings?],
  low : FixedArray[Pick?],
  mid : FixedArray[Pick?],
  high : FixedArray[Pick?],
) -> Double? {
  guard i > 0 && i + 1 < paths.length() else { return None }
  guard paths[i - 1] is Some(a) &&
    paths[i] is Some(b) &&
    paths[i + 1] is Some(c) else {
    return None
  }
  if a.high - a.low > 1.0 || b.high - b.low > 1.0 || c.high - c.low > 1.0 {
    return None
  }
  let ya = (a.low + a.high) * 0.5
  let yb = (b.low + b.high) * 0.5
  let yc = (c.low + c.high) * 0.5
  let slope = (yc - ya) * 0.5
  guard slope.abs() >= 1.5 &&
    slope.abs() <= 16.0 &&
    ((ya + yc) * 0.5 - yb).abs() <= 0.125 else {
    return None
  }
  let bound = 6.0 * (1.0 + slope * slope).sqrt()
  fn support(p : Pick?, expected : Double) -> Bool {
    guard p is Some(run) else { return false }
    !run.multiple &&
    run.width <= 64 &&
    run.width.to_double() <= bound &&
    (run.y + 0.5 - expected).abs() <= 1.0
  }
  for j in (i - 1)..<(i + 1) {
    guard spread(low[j], mid[j], high[j]) is Some(d) && d <= 1.5 else {
      return None
    }
    let y = if j < i { (ya + yb) * 0.5 } else { (yb + yc) * 0.5 }
    if !support(low[j], y) || !support(mid[j], y) || !support(high[j], y) {
      return None
    }
  }
  guard mid[i - 1] is Some(l) && mid[i] is Some(r) else { return None }
  Some((l.y + r.y + 1.0) * 0.5)
}
