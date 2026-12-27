///|
/// UI offsets are relative to the first calibrated column. The public
/// manifest uses absolute image coordinates, including for reversed axes.
#derive(ToJson)
priv struct Interval {
  start : Int32
  end : Int32
  status : String
  edge : Bool
}

///|
#derive(ToJson)
priv struct Span {
  status : String
  firstColumn : Int32
  lastColumn : Int32
  firstX : Double
  lastX : Double
  count : Int32
}

///|
fn summarize(
  report : @plotweave.Audit,
  ranges : Array[@plotweave.ReviewRange],
  left : Int32,
  query : @plotweave.Lookup?,
) -> Json {
  let counts : Map[String, Int32] = Map([])
  for sample in report.samples {
    counts[sample.status] = counts.get_or_default(sample.status, 0) + 1
  }
  let total = report.samples.length()
  let intervals = []
  let longest = []
  for r in ranges {
    let start = r.first_column - left
    let end = r.last_column - left
    intervals.push(Interval::{
      start,
      end,
      status: r.status,
      edge: start == 0 || end == total - 1,
    })
    if longest.length() < 12 {
      longest.push(Span::{
        status: r.status,
        firstColumn: r.first_column,
        lastColumn: r.last_column,
        firstX: r.first_x,
        lastX: r.last_x,
        count: r.count,
      })
    }
  }
  let focus = match intervals.get(0) {
    Some(r) => (r.start + r.end) / 2
    None => total / 2
  }
  let unresolved = match query {
    Some(q) => q.status != "exact"
    None => false
  }
  Json::object({
    "focus": ToJson::to_json(focus),
    "intervals": ToJson::to_json(intervals),
    "review": ToJson::to_json(report.accepted != total || unresolved),
    "manifest": Json::object({
      "reviewSpanCount": ToJson::to_json(ranges.length()),
      "longestReviewSpans": ToJson::to_json(longest),
      "mode": ToJson::to_json(report.mode),
      "accepted": ToJson::to_json(report.accepted),
      "total": ToJson::to_json(total),
      "missing": ToJson::to_json(report.missing),
      "counts": ToJson::to_json(counts),
    }),
  })
}

///|
#derive(FromJson)
priv struct Candidate {
  id : Int32
  color : Int32
}

///|
/// Automatic path selection is permitted only if it is unambiguous.
/// Explicit pixel-only mode must never inherit hidden vector evidence.
fn choose_path(
  paths : Array[Candidate],
  pixels : Bool,
  requested : Double,
) -> Int32 raise Usage {
  if pixels {
    return -1
  }
  if requested > 0 {
    for i, path in paths {
      if path.id.to_double() == requested {
        return i
      }
    }
    raise BadArgument("unknown path ID; use inspect")
  }
  match paths.length() {
    0 => -1
    1 => 0
    _ => raise BadArgument("multiple paths; select --path ID or --pixels")
  }
}

///|
#derive(FromJson)
priv struct AuditPlan {
  paths : Array[Candidate]
  pixels : Bool
  requested : Double
  frame : Json
  configuration : Json
  color : Int32?
  tolerance : Int32?
}

///|
#export_name("audit_plan")
pub fn audit_plan(input : String) -> String {
  let plan : AuditPlan = @json.from_json(@json.parse(input)) catch {
    _ => return error("invalid audit plan")
  }
  let index = choose_path(plan.paths, plan.pixels, plan.requested) catch {
    BadArgument(message) => return error(message)
  }
  let settings : Map[String, Json] = match plan.configuration {
    Object(fields) => fields
    Null => {
      if plan.frame is Null {
        return Json::object({
          "error": ToJson::to_json(
            "calibration unavailable; provide --config using inspect w/h",
          ),
          "exit": ToJson::to_json(3),
        }).stringify()
      }
      let defaults : Map[String, Json] = {
        "frame": plan.frame,
        "tolerance": ToJson::to_json(65),
        "masks": Json::array([]),
        "anchors": Json::array([]),
      }
      if index >= 0 {
        defaults["color"] = ToJson::to_json(plan.paths[index].color)
      }
      defaults
    }
    _ => return error("invalid settings")
  }
  if plan.color is Some(value) {
    settings["color"] = ToJson::to_json(value)
  }
  if plan.tolerance is Some(value) {
    settings["tolerance"] = ToJson::to_json(value)
  }
  if settings.get("color") is (None | Some(Null)) {
    return error("pixel-only audit needs --color RRGGBB or a configured color")
  }
  Json::object({
    "index": ToJson::to_json(index),
    "settings": Json::object(settings),
  }).stringify()
}

///|
/// Partial extraction has precedence over policy failures. Plain inspection
/// may legitimately find an empty page without requiring review.
#export_name("outcome")
pub fn outcome(
  extraction : Bool,
  empty : Bool,
  review : Bool,
  strict : Bool,
  partial : Bool,
) -> String {
  let (status, code) = if partial {
    ("partial", 1)
  } else if strict && (review || (extraction && empty)) {
    ("review_required", 3)
  } else if review {
    ("review", 0)
  } else if empty {
    ("empty", 0)
  } else {
    ("ok", 0)
  }
  ToJson::to_json((status, code)).stringify()
}
