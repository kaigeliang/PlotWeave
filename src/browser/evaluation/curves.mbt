///|
/// Scoring consumes only the public columns of a completed audit. No truth
/// or challenge metadata enters the production reader.
#derive(FromJson)
priv struct Reading {
  x : Double
  value : Double?
  vector : Double?
  status : String
}

///|
fn invalid(reason : String) -> String {
  Json::object({ "error": ToJson::to_json(reason) }).stringify()
}

///|
#derive(ToJson)
priv struct CurveScore {
  accepted : Int32
  columns : Int32
  covered : Int32
  leaked : Int32
  max : Double
  sumAbs : Double
}

///|
/// Error is in fractions of the Y range so that linear and logarithmic
/// charts can be pooled. The truth is expressed in data coordinates even
/// when the plot is reversed. Test leakage only inside the occluder.
fn matrix_score(
  samples : Array[Reading],
  logarithmic : Bool,
  masked : Bool,
) -> CurveScore {
  let mut accepted = 0
  let mut covered = 0
  let mut leaked = 0
  let mut max_error = 0.0
  let mut sum = 0.0
  for sample in samples {
    let x = sample.x
    if masked && x >= 3.05 && x <= 3.95 {
      covered += 1
      if sample.value is Some(_) {
        leaked += 1
      }
    }
    guard sample.value is Some(value) else { continue }
    let normalized = if logarithmic {
      @math.log10(value) / 3.0
    } else {
      value / 100.0
    }
    let truth = 0.5 + 0.19 * @math.sin(x * 1.4) + 0.08 * @math.cos(x * 2.1)
    let delta = (normalized - truth).abs()
    sum += delta
    max_error = max_error.max(delta)
    accepted += 1
  }
  {
    accepted,
    columns: samples.length(),
    covered,
    leaked,
    max: max_error,
    sumAbs: sum,
  }
}

///|
#export_name("matrix_score")
pub fn score_matrix(
  input : String,
  logarithmic : Bool,
  masked : Bool,
) -> String {
  let samples : Array[Reading] = @json.from_json(@json.parse(input)) catch {
    _ => return invalid("invalid matrix samples")
  }
  ToJson::to_json(matrix_score(samples, logarithmic, masked)).stringify()
}

///|
/// The slope and redraw fixtures use evenly spaced knots on [0,12].
/// At x=12 evaluate the last segment at t=1, never read beyond the array.
fn interpolate(knots : Array[Double], x : Double) -> Double {
  let position = x * (knots.length() - 1).to_double() / 12.0
  let i = @math.floor(position).to_int().min(knots.length() - 2)
  knots[i] + (knots[i + 1] - knots[i]) * (position - i.to_double())
}

///|
fn interior(x : Double) -> Bool {
  x >= 5.1 && x <= 6.9
}

///|
#derive(ToJson, FromJson)
priv struct SlopeScore {
  total : Int32
  matched : Int32
  steep : Int32
  accepted : Int32
  errorSum : Double
  max : Double
}

///|
fn slope_score(
  samples : Array[Reading],
  knots : Array[Double],
  challenge : Bool,
) -> SlopeScore {
  let mut total = 0
  let mut matched = 0
  let mut steep = 0
  let mut accepted = 0
  let mut sum = 0.0
  let mut maximum = 0.0
  for sample in samples {
    if challenge && !interior(sample.x) {
      continue
    }
    total += 1
    guard sample.value is Some(value) else { continue }
    let delta = (interpolate(knots, sample.x) - value).abs()
    sum += delta
    maximum = maximum.max(delta)
    accepted += 1
    match sample.status {
      "matched" => matched += 1
      "matched_steep" => steep += 1
      _ => ()
    }
  }
  { total, matched, steep, accepted, errorSum: sum, max: maximum, }
}

///|
#export_name("slope_score")
pub fn score_slope(input : String, truth : String, challenge : Bool) -> String {
  try {
    let samples : Array[Reading] = @json.from_json(@json.parse(input))
    let knots : Array[Double] = @json.from_json(@json.parse(truth))
    guard knots.length() >= 2 && samples.all(r => r.x >= 0 && r.x <= 12) else {
      return invalid("invalid slope domain")
    }
    ToJson::to_json(slope_score(samples, knots, challenge)).stringify()
  } catch {
    _ => invalid("invalid slope samples")
  }
}

///|
fn mean_or_null(sum : Double, count : Int32) -> Json {
  if count == 0 {
    Json::null()
  } else {
    ToJson::to_json(sum / count.to_double())
  }
}

///|
/// Pool column totals, not page averages. In an entirely unsupported region
/// zero accepted columns imply an undefined MAE, never a perfect score.
#export_name("slope_summary")
pub fn slope_summary(input : String, challenge : Int32) -> String {
  let rows : Array[SlopeScore] = @json.from_json(@json.parse(input)) catch {
    _ => return invalid("invalid slope results")
  }
  let mut columns = 0
  let mut accepted = 0
  let mut first = 0
  let mut steep = 0
  let mut sum = 0.0
  let mut maximum = 0.0
  for row in rows {
    columns += row.total
    accepted += row.accepted
    first += row.matched
    steep += row.steep
    sum += row.errorSum
    maximum = maximum.max(row.max)
  }
  Json::object({
    "challenge": ToJson::to_json(challenge),
    "pages": ToJson::to_json(rows.length()),
    "columns": ToJson::to_json(columns),
    "accepted": ToJson::to_json(accepted),
    "firstPass": ToJson::to_json(first),
    "steep": ToJson::to_json(steep),
    "coverage": mean_or_null(accepted.to_double(), columns),
    "mae": mean_or_null(sum, accepted),
    "max": ToJson::to_json(maximum),
  }).stringify()
}
