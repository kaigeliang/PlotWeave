///|
/// A coordinate lookup keeps neighboring evidence, including withheld rows.
/// Only an exact, supported sample has a value. No interpolation is performed.
#derive(ToJson)
pub(all) struct Lookup {
  requested : Double
  status : String
  value : Double?
  samples : Array[Sample]
}

///|
pub extend Lookup with ToJson::{to_json}

///|
/// Search in data coordinates, returning the bracket in increasing numeric
/// order even when the horizontal axis is reversed. Fail closed if rounding
/// collapses two neighboring X values. Do not skip past an unsupported row.
pub fn Audit::query(self : Audit, x : Double) -> Lookup raise Invalid {
  guard x.is_finite() else { raise Invalid("non-finite query") }
  let rows = self.samples
  let n = rows.length()
  let outside : Lookup = {
    requested: x,
    status: "out_of_range",
    value: None,
    samples: [],
  }
  if n == 0 {
    return outside
  }
  let forward = rows[0].x <= rows[n - 1].x
  let mut prev : Sample? = None
  let mut found = outside
  for i in 0..<n {
    let row = rows[if forward { i } else { n - 1 - i }]
    guard row.x.is_finite() else { raise Invalid("invalid sample coordinate") }
    if prev is Some(a) {
      guard a.x < row.x && (a.column - row.column).abs() == 1 else {
        raise Invalid("samples must be consecutive and strictly monotone in X")
      }
      if a.x < x && x < row.x {
        let ok = a.value is Some(_) && row.value is Some(_)
        found = {
          requested: x,
          status: if ok {
            "between"
          } else {
            "unsupported"
          },
          value: None,
          samples: [a, row],
        }
      }
    }
    if row.x == x {
      found = {
        requested: x,
        status: if row.value is Some(_) {
          "exact"
        } else {
          "unsupported"
        },
        value: row.value,
        samples: [row],
      }
    }
    prev = Some(row)
  }
  found
}
