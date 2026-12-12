///|
/// White-composited RGBA buffers at matching resolution. Threshold 32/255
/// on the largest channel change. Report ink-normalized counts too.
pub fn compare_pixels(a : Bytes, b : Bytes) -> Json raise Invalid {
  guard a.length() == b.length() &&
    a.length() > 0 &&
    a.length() % 4 == 0 &&
    a.length() <= 48000000 else {
    raise Invalid("expected equally sized RGBA images")
  }
  let mut total = 0.0
  let mut changed = 0
  let mut ink = 0
  for i in 0..<(a.length() / 4) {
    let mut max_diff = 0
    let mut dark = false
    for k in 0..<3 {
      let av = a[4 * i + k].to_int()
      let bv = b[4 * i + k].to_int()
      let d = (av - bv).abs()
      total += d.to_double()
      if d > max_diff {
        max_diff = d
      }
      if av < 240 || bv < 240 {
        dark = true
      }
    }
    if max_diff > 32 {
      changed += 1
    }
    if dark {
      ink += 1
    }
  }
  let n = a.length() / 4
  Json::object({
    "mae": (total / (3 * n).to_double()).to_json(),
    "pixels": n.to_json(),
    "changed": changed.to_json(),
    "ink": ink.to_json(),
  })
}
