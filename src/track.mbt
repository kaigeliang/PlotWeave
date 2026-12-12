///|
priv struct Layer {
  index : Int
  runs : Array[Run]
  cost : Array[Double]
  from_idx : Array[Int]
}

///|
priv struct Pick {
  y : Double
  width : Int
  multiple : Bool
}

///|
/// A shortest path through nonempty columns. A gap discounts continuity
/// but is never filled. User measurements replace the candidates at their x.
fn Pixels::track(
  self : Pixels,
  cfg : Settings,
  tolerance : Int,
) -> FixedArray[Pick?] {
  let f = cfg.frame
  let pins : Map[Int, Int] = Map([])
  for p in cfg.anchors {
    pins[p.x] = p.y
  }
  let layers : Array[Layer] = []
  for x in f.left..<(f.right + 1) {
    let runs = match pins.get(x) {
      Some(y) => [Run::{ y: y.to_double(), width: 0, penalty: 0.0, }]
      None => self.column(cfg, x, tolerance)
    }
    if runs.is_empty() {
      continue
    }
    let cost = []
    let from_idx = []
    for r in runs {
      let mut best = 0.0
      let mut pick = 0
      if layers.last() is Some(prev) {
        let dx = (x - prev.index).to_double()
        best = 1.0e100
        for j, p in prev.runs {
          let slope = (p.y - r.y).abs() / dx
          let score = prev.cost[j] + 0.45 * @math.ln_1p(slope * slope)
          if score < best {
            pick = j
            best = score
          }
        }
      }
      cost.push(best + r.penalty)
      from_idx.push(pick)
    }
    layers.push({ index: x, runs, cost, from_idx, })
  }
  let chosen : FixedArray[Pick?] = FixedArray::make(f.right - f.left + 1, None)
  if layers.last() is Some(last) {
    let mut end = 0
    for i, c in last.cost {
      if c < last.cost[end] {
        end = i
      }
    }
    for k in 0..<layers.length() {
      let l = layers[layers.length() - 1 - k]
      let r = l.runs[end]
      chosen[l.index - f.left] = Some({
        y: r.y,
        width: r.width,
        multiple: l.runs.length() > 1,
      })
      end = l.from_idx[end]
    }
  }
  chosen
}
