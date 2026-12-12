///|
/// Test whether a caption belongs to a rectangular column. For a caption
/// centered between panels, consider its full span, not just its left edge.
fn shares_x(a : Mark, b : Mark) -> Bool {
  smaller(a.r, b.r) - larger(a.l, b.l) > 0.2 * smaller(a.r - a.l, b.r - b.l)
}

///|
fn between(a : Mark, b : Mark, caps : Array[Mark]) -> Bool {
  let top = smaller(a.b, b.b)
  let bottom = larger(a.t, b.t)
  if bottom < top - 6.0 {
    return false
  }
  caps.any(c => {
    c.t >= top - 5.0 &&
    c.b <= bottom + 5.0 &&
    (shares_x(c, a) || shares_x(c, b))
  })
}

///|
/// Two parallel table rules can be hundreds of points apart. Require
/// supporting text and nearby caption geometry to avoid treating arbitrary
/// page dividers as a table.
fn ruled(
  marks : Array[Mark],
  caps : Array[Mark],
  w : Double,
  h : Double,
) -> Array[Mark] {
  let rules = marks.filter(m => {
    m.kind == 0 && m.b - m.t <= 2.0 && m.r - m.l > w * 0.105 && m.t > h * 0.078
  })
  if rules.length() > 500 || caps.is_empty() {
    return []
  }
  rules.sort_by(fn(a, b) { a.t.compare(b.t) })
  let groups : Array[Mark] = []
  for line in rules {
    let mut found = false
    for k, g in groups {
      if (line.l - g.l).abs() <= 3.0 &&
        (line.r - g.r).abs() <= 3.0 &&
        line.t - g.b < 280.0 &&
        !between(g, line, caps) {
        groups[k] = g.union(line)
        found = true
        break
      }
    }
    if !found {
      groups.push(line)
    }
  }
  let candidates = []
  for g in groups {
    if g.b - g.t < 16.0 || g.b - g.t > h * 0.83 {
      continue
    }
    if !caps.any(c => {
        shares_x(g, c) &&
        (
          (c.t >= g.b - 4.0 && c.t - g.b < 55.0 + (g.b - g.t) * 0.25) ||
          (c.b <= g.t + 4.0 && g.t - c.b < 55.0)
        )
      }) {
      continue
    }
    if marks.any(m => m.kind == 2 && shares_x(g, m) && m.t >= g.t && m.b <= g.b) {
      candidates.push(g.clip(w, h, 2.0))
    }
  }
  candidates
}

///|
fn should_join(a : Mark, b : Mark, caps : Array[Mark]) -> Bool {
  let x = smaller(a.r, b.r) - larger(a.l, b.l)
  let y = smaller(a.b, b.b) - larger(a.t, b.t)
  let min_w = smaller(a.r - a.l, b.r - b.l)
  let min_h = smaller(a.b - a.t, b.b - b.t)
  if x > 0.55 * min_w && y > 0.55 * min_h {
    return true
  }
  // Keep a separately captioned table apart from its neighboring figure.
  for c in caps {
    if c.kind != 4 {
      continue
    }
    let owns_a = shares_x(c, a) &&
      (
        (c.b <= a.t + 6.0 && a.t - c.b < 52.0) ||
        (c.t >= a.b - 4.0 && c.t - a.b < 27.0)
      )
    let owns_b = shares_x(c, b) &&
      (
        (c.b <= b.t + 6.0 && b.t - c.b < 52.0) ||
        (c.t >= b.b - 4.0 && c.t - b.b < 27.0)
      )
    if owns_a != owns_b &&
      (
        x <= 0.15 * min_w ||
        (y <= 0.1 * min_h && (y < -10.0 || x < 0.7 * min_w))
      ) {
      return false
    }
  }
  if x > 0.28 * min_w && y >= -22.0 && !between(a, b, caps) {
    return true
  }
  if x < -140.0 || y < 0.32 * min_h {
    return false
  }
  let mut ca = false
  let mut cb = false
  for cap in caps {
    if cap.t < smaller(a.b, b.b) - 12.0 || cap.t > larger(a.b, b.b) + 65.0 {
      continue
    }
    let hits_a = shares_x(a, cap)
    let hits_b = shares_x(b, cap)
    if hits_a && hits_b {
      return true
    }
    if hits_a {
      ca = true
    }
    if hits_b {
      cb = true
    }
  }
  if (ca && cb) || x < -40.0 {
    return false
  }
  x >= -30.0 || (a.t - b.t).abs() < 10.0 || (a.b - b.b).abs() < 10.0
}

///|
/// Propose figure-level regions. The basic detector remains available
/// for users wanting individual panels instead.
pub fn locate(
  marks : Array[Mark],
  w : Double,
  h : Double,
) -> Array[Mark] raise Invalid {
  let found = locate_basic(marks, w, h)
  let caps = marks.filter(m => m.kind >= 3)
  if caps.length() > 250 {
    return found
  }
  for table in ruled(marks, caps, w, h) {
    found.push(table)
  }
  let text = marks.filter(m => m.kind == 2)
  if text.length() * caps.length() < 120000 {
    for cap in caps {
      if cap.kind == 4 &&
        !found.any(r => {
          shares_x(r, cap) &&
          (
            (r.t >= cap.b - 5.0 && r.t - cap.b < 45.0) ||
            (r.b <= cap.t + 5.0 && cap.t - r.b < 30.0)
          )
        }) {
        if table_rows(cap, text, w) is Some(row) {
          found.push(row.clip(w, h, 2.0))
        }
      }
    }
  }
  let groups : Array[Mark] = []
  for g in found {
    let mut box = g
    let mut i = 0
    while i < groups.length() {
      let o = groups[i]
      if should_join(box, o, caps) {
        box = box.union(o)
        if o.kind == 1 {
          box = { ..box, kind: 1, }
        }
        ignore(groups.remove(i))
        i = 0
      } else {
        i += 1
      }
    }
    groups.push(box)
  }
  groups.sort_by(fn(a, b) {
    if a.t == b.t {
      a.l.compare(b.l)
    } else {
      a.t.compare(b.t)
    }
  })
  groups
}
