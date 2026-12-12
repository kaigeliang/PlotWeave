///|
/// PDF points, exclusive right/bottom. Kind 0 graphic, 1 image, 2 text,
/// 3 figure caption, 4 table caption. Detection uses geometry only, without sending text anywhere.
#derive(ToJson, FromJson)
pub(all) struct Mark {
  l : Double
  t : Double
  r : Double
  b : Double
  kind : Int32
}

///|
pub extend Mark with ToJson::{to_json}

///|
pub extend Mark with @json.FromJson::{from_json}

///|
fn smaller(a : Double, b : Double) -> Double {
  if a < b {
    a
  } else {
    b
  }
}

///|
fn larger(a : Double, b : Double) -> Double {
  if a > b {
    a
  } else {
    b
  }
}

///|
fn Mark::near(self : Mark, o : Mark, dx : Double, dy : Double) -> Bool {
  self.l <= o.r + dx &&
  self.r >= o.l - dx &&
  self.t <= o.b + dy &&
  self.b >= o.t - dy
}

///|
fn Mark::union(self : Mark, o : Mark) -> Mark {
  {
    l: smaller(self.l, o.l),
    t: smaller(self.t, o.t),
    r: larger(self.r, o.r),
    b: larger(self.b, o.b),
    kind: self.kind,
  }
}

///|
fn Mark::clip(self : Mark, w : Double, h : Double, pad : Double) -> Mark {
  {
    l: larger(0.0, self.l - pad),
    t: larger(0.0, self.t - pad),
    r: smaller(w, self.r + pad),
    b: smaller(h, self.b + pad),
    kind: self.kind,
  }
}

///|
/// Greedy merging with a restart when union expands. A fixed cap keeps
/// pathological pages from spending unbounded time in the merge pass.
pub fn locate_basic(
  marks : Array[Mark],
  w : Double,
  h : Double,
) -> Array[Mark] raise Invalid {
  guard w > 0.0 &&
    h > 0.0 &&
    w <= 100000.0 &&
    h <= 100000.0 &&
    marks.length() <= 100000 else {
    raise Invalid("unsupported page dimensions or object count")
  }
  let groups : Array[Mark] = []
  let texts = []
  let mut work = 0
  for raw in marks {
    let mut box = raw.clip(w, h, 0.0)
    let width = box.r - box.l
    let height = box.b - box.t
    if width < 0.0 || height < 0.0 {
      continue
    }
    if box.kind >= 2 {
      if box.kind == 2 && width < w * 0.36 && height < h * 0.16 {
        texts.push(box)
      }
      continue
    }
    if box.kind == 0 && width > w * 0.96 && height > h * 0.96 {
      continue
    }
    let mut j = 0
    while j < groups.length() {
      work += 1
      guard work < 12000000 else {
        raise Invalid("too many disjoint objects; select a manual crop")
      }
      if box.near(groups[j], 5.0, 5.0) {
        let merged = box.union(groups[j])
        box = {
          ..merged,
          kind: if box.kind == 1 || groups[j].kind == 1 {
            1
          } else {
            0
          },
        }
        ignore(groups.remove(j))
        j = 0
      } else {
        j += 1
      }
    }
    groups.push(box)
  }
  let results = []
  for g in groups {
    if g.r - g.l < 24.0 ||
      g.b - g.t < 18.0 ||
      (g.r - g.l) * (g.b - g.t) < w * h * 0.002 {
      continue
    }
    let mut region = g
    // Two bounded passes attach nearby tick labels and then axis titles.
    for _ in 0..<2 {
      let prev = region
      for line in texts {
        if prev.near(line, 9.0, 7.0) && line.r - line.l <= g.r - g.l + 20.0 {
          region = region.union(line)
        }
      }
    }
    results.push(region.clip(w, h, 3.0))
    guard results.length() <= 250 else {
      raise Invalid("too many candidates; select a manual crop")
    }
  }
  results.sort_by(fn(a, b) {
    if a.t == b.t {
      a.l.compare(b.l)
    } else {
      a.t.compare(b.t)
    }
  })
  results
}
