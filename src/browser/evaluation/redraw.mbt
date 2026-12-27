///|
/// Foreground IoU ignores the large shared white background. The target
/// and radius are fixed by the committed redraw protocol.
fn blue(pixels : Bytes, offset : Int32) -> Bool {
  let r = pixels[offset].to_int() - 32
  let g = pixels[offset + 1].to_int() - 92
  let b = pixels[offset + 2].to_int() - 222
  r * r + g * g + b * b <= 65 * 65
}

///|
#export_name("blue_iou")
pub fn blue_iou(reference : Bytes, candidate : Bytes) -> Double {
  guard reference.length() == candidate.length() && reference.length() % 4 == 0 else {
    return -1
  }
  let mut overlap = 0
  let mut union = 0
  for i in 0..<(reference.length() / 4) {
    let a = blue(reference, 4 * i)
    let b = blue(candidate, 4 * i)
    if a && b {
      overlap += 1
    }
    if a || b {
      union += 1
    }
  }
  if union == 0 {
    -1
  } else {
    overlap.to_double() / union.to_double()
  }
}

///|
#derive(FromJson)
priv struct Comparison {
  truth : Array[Double]
  estimate : Array[Double]
  dual : Array[Reading]
  pixel : Array[Reading]
}

///|
#derive(ToJson, FromJson)
priv struct Row {
  x : Double
  gold : Double
  visualRedraw : Double?
  pathOnly : Double?
  pixelsOnly : Double?
  dual : Double?
  reason : String
}

///|
#export_name("compare_samples")
pub fn compare_samples(input : String) -> String {
  let data : Comparison = @json.from_json(@json.parse(input)) catch {
    _ => return invalid("invalid comparison")
  }
  guard data.truth.length() >= 2 &&
    data.estimate.length() != 1 &&
    data.dual.length() == data.pixel.length() else {
    return invalid("incomplete comparison")
  }
  let rows = []
  for i, sample in data.dual {
    let x = sample.x
    guard x >= 0 && x <= 12 && x == data.pixel[i].x else {
      return invalid("misaligned comparison columns")
    }
    rows.push(Row::{
      x,
      gold: interpolate(data.truth, x),
      visualRedraw: if data.estimate.is_empty() {
        None
      } else {
        Some(interpolate(data.estimate, x))
      },
      pathOnly: sample.vector,
      pixelsOnly: data.pixel[i].value,
      dual: sample.value,
      reason: sample.status,
    })
  }
  ToJson::to_json(rows).stringify()
}

///|
fn Row::shared(self : Row) -> Bool {
  self.visualRedraw is Some(_) &&
  self.pathOnly is Some(_) &&
  self.pixelsOnly is Some(_) &&
  self.dual is Some(_)
}

///|
/// Per-method MAE is conditional on that method returning a number. A second
/// sum over the intersection makes the comparison insensitive to abstentions.
fn measure(rows : Array[Row], column : (Row) -> Double?) -> Json {
  let mut count = 0
  let mut common = 0
  let mut sum = 0.0
  let mut shared_sum = 0.0
  for row in rows {
    guard column(row) is Some(value) else { continue }
    let delta = (value - row.gold).abs()
    count += 1
    sum += delta
    if row.shared() {
      common += 1
      shared_sum += delta
    }
  }
  Json::object({
    "coverage": mean_or_null(count.to_double(), rows.length()),
    "accepted": ToJson::to_json(count),
    "mae": mean_or_null(sum, count),
    "commonMAE": mean_or_null(shared_sum, common),
  })
}

///|
#export_name("summarize")
pub fn summarize(input : String) -> String {
  let rows : Array[Row] = @json.from_json(@json.parse(input)) catch {
    _ => return invalid("invalid comparison rows")
  }
  let common = rows.filter(r => r.shared()).length()
  Json::object({
    "total": ToJson::to_json(rows.length()),
    "common": ToJson::to_json(common),
    "visualRedraw": measure(rows, r => r.visualRedraw),
    "pathOnly": measure(rows, r => r.pathOnly),
    "pixelsOnly": measure(rows, r => r.pixelsOnly),
    "dual": measure(rows, r => r.dual),
  }).stringify()
}

///|
#export_name("occlusion")
pub fn occlusion(input : String) -> String {
  let rows : Array[Row] = @json.from_json(@json.parse(input)) catch {
    _ => return invalid("invalid occlusion rows")
  }
  let statuses : Map[String, Int32] = Map([])
  let mut columns = 0
  let mut path = 0
  let mut pixel = 0
  let mut dual = 0
  for row in rows {
    if !interior(row.x) {
      continue
    }
    columns += 1
    if row.pathOnly is Some(_) {
      path += 1
    }
    if row.pixelsOnly is Some(_) {
      pixel += 1
    }
    if row.dual is Some(_) {
      dual += 1
    }
    statuses[row.reason] = statuses.get_or_default(row.reason, 0) + 1
  }
  Json::object({
    "columns": ToJson::to_json(columns),
    "pathOnly": ToJson::to_json(path),
    "pixelsOnly": ToJson::to_json(pixel),
    "dual": ToJson::to_json(dual),
    "statuses": ToJson::to_json(statuses),
  }).stringify()
}
