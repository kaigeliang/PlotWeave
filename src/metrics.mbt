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
  let mut before = 0
  let mut after = 0
  for i in 0..<(a.length() / 4) {
    let mut max_diff = 0
    let mut dark_a = false
    let mut dark_b = false
    for k in 0..<3 {
      let av = a[4 * i + k].to_int()
      let bv = b[4 * i + k].to_int()
      let d = (av - bv).abs()
      total += d.to_double()
      if d > max_diff {
        max_diff = d
      }
      if av < 240 {
        dark_a = true
      }
      if bv < 240 {
        dark_b = true
      }
    }
    if max_diff > 32 {
      changed += 1
    }
    if dark_a {
      before += 1
    }
    if dark_b {
      after += 1
    }
    if dark_a || dark_b {
      ink += 1
    }
  }
  let n = a.length() / 4
  Json::object({
    "mae": ToJson::to_json(total / (3 * n).to_double()),
    "pixels": ToJson::to_json(n),
    "changed": ToJson::to_json(changed),
    "ink": ToJson::to_json(ink),
    "inputInk": ToJson::to_json(before),
    "outputInk": ToJson::to_json(after),
  })
}

///|
/// Both the CLI and studio use this diagnostic map. Preserve the signless
/// maximum channel error as a navy-to-orange ramp. Not a perceptual score.
pub fn difference_map(a : Bytes, b : Bytes) -> Bytes raise Invalid {
  guard a.length() == b.length() &&
    a.length() > 0 &&
    a.length() % 4 == 0 &&
    a.length() <= 48000000 else {
    raise Invalid("expected equally sized RGBA images")
  }
  let out : FixedArray[Byte] = FixedArray::make(a.length(), 255)
  for i in 0..<(a.length() / 4) {
    let offset = 4 * i
    let mut delta = 0
    for k in 0..<3 {
      let d = (a[offset + k].to_int() - b[offset + k].to_int()).abs()
      if d > delta {
        delta = d
      }
    }
    out[offset] = (if delta >= 149 {
      255
    } else {
      17 + (160 * delta + 50) / 100
    }).to_byte()
    out[offset + 1] = (36 + (68 * delta + 50) / 100).to_byte()
    out[offset + 2] = (55 + (25 * delta + 50) / 100).to_byte()
  }
  Bytes::makei(out.length(), i => out[i])
}
