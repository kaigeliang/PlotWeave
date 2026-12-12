///|
/// A consecutive range of withheld columns with the same reason. Endpoints
/// are inclusive, even if the user calibrated a reversed horizontal axis.
#derive(ToJson)
pub(all) struct ReviewRange {
  status : String
  first_column : Int32
  last_column : Int32
  first_x : Double
  last_x : Double
  count : Int32
}

///|
pub extend ReviewRange with ToJson::{to_json}

///|
/// Longest-first, then left-to-right. Complete samples stay in the audit.
/// This does not bridge a missing column or merge distinct reasons.
pub fn Audit::ranges(self : Audit) -> Array[ReviewRange] {
  let out = []
  let mut start = 0
  let n = self.samples.length()
  while start < n {
    let first = self.samples[start]
    if first.value is Some(_) {
      start += 1
      continue
    }
    let mut stop = start + 1
    while stop < n {
      let here = self.samples[stop]
      if here.value is Some(_) ||
        here.status != first.status ||
        here.column != self.samples[stop - 1].column + 1 {
        break
      }
      stop += 1
    }
    let last = self.samples[stop - 1]
    out.push(ReviewRange::{
      status: first.status,
      first_column: first.column,
      last_column: last.column,
      first_x: first.x,
      last_x: last.x,
      count: stop - start,
    })
    start = stop
  }
  out.sort_by(fn(a, b) {
    if b.count == a.count {
      a.first_column.compare(b.first_column)
    } else {
      b.count.compare(a.count)
    }
  })
  out
}

///|
fn Sample::accepted_row(self : Sample) -> Double? {
  guard self.value is Some(_) else { return None }
  match self.status {
    "matched" | "matched_steep" => self.path_y
    "stable" => self.pixel_y
    _ => None
  }
}

///|
/// Emit a standalone, transparent layer in the same coordinate space as
/// the audited crop. One editable path per supported interval. Singletons
/// remain points. Manual corrections and hidden geometry are never drawn.
pub fn Audit::curve_svg(
  self : Audit,
  w : Int32,
  h : Int32,
  color : Int32,
) -> String raise Invalid {
  guard w >= 2 &&
    h >= 2 &&
    w <= 8192 &&
    h <= 8192 &&
    w * h <= 12000000 &&
    color >= 0 &&
    color <= 0xffffff &&
    self.samples.length() <= w else {
    raise Invalid("invalid dimensions or stroke color")
  }
  let red = color >> 16
  let green = (color >> 8) & 255
  let blue = color & 255
  let buf = StringBuilder()
  buf.write_string(
    "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 \{w} \{h}\" width=\"\{w}\" height=\"\{h}\">",
  )
  buf.write_string("<title>PlotWeave · filtered curve</title>")
  buf.write_string(
    "<desc>Only accepted samples. Blank intervals are not interpolated.</desc>",
  )
  buf.write_string(
    "<g id=\"accepted\" fill=\"none\" stroke=\"rgb(\{red},\{green},\{blue})\" stroke-width=\"1.8\" stroke-linecap=\"butt\" stroke-linejoin=\"round\">",
  )
  let mut count = 0
  let mut previous = -1
  let mut index = 0
  while index < self.samples.length() {
    let first = self.samples[index]
    guard first.accepted_row() is Some(y) else {
      index += 1
      continue
    }
    guard first.column > previous &&
      first.column < w &&
      y >= -0.001 &&
      y <= h.to_double() else {
      raise Invalid("invalid accepted point")
    }
    let mut stop = index + 1
    while stop < self.samples.length() {
      let point = self.samples[stop]
      if point.column != self.samples[stop - 1].column + 1 ||
        point.accepted_row() is None {
        break
      }
      stop += 1
    }
    previous = self.samples[stop - 1].column
    guard previous < w else { raise Invalid("accepted points outside image") }
    count += stop - index
    if stop == index + 1 {
      buf.write_string(
        "<circle data-column=\"\{first.column}\" cx=\"\{first.column}\" cy=\"\{y}\" r=\"0.75\"/>",
      )
    } else {
      buf.write_string(
        "<path data-start=\"\{first.column}\" data-end=\"\{previous}\" d=\"M\{first.column} \{y}",
      )
      for i in (index + 1)..<stop {
        let p = self.samples[i]
        guard p.accepted_row() is Some(row) &&
          row >= -0.001 &&
          row <= h.to_double() else {
          raise Invalid("invalid accepted row")
        }
        buf.write_string("L\{p.column} \{row}")
      }
      buf.write_string("\"/>")
    }
    index = stop
  }
  guard count == self.accepted else {
    raise Invalid("inconsistent accepted count")
  }
  buf.write_string("</g></svg>")
  buf.to_string()
}
