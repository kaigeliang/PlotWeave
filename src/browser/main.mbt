///|
fn error(message : String) -> String {
  Json::object({ "error": ToJson::to_json(message) }).stringify()
}

///|
#export_name("inspect_trace")
pub fn inspect_trace(
  rgba : Bytes,
  w : Int32,
  h : Int32,
  input : String,
  path : String,
) -> String {
  run_audit(rgba, w, h, input, path, None)
}

///|
#export_name("inspect_at")
pub fn inspect_at(
  rgba : Bytes,
  w : Int32,
  h : Int32,
  input : String,
  path : String,
  x : Double,
) -> String {
  run_audit(rgba, w, h, input, path, Some(x))
}

///|
fn run_audit(
  rgba : Bytes,
  w : Int32,
  h : Int32,
  input : String,
  path : String,
  request : Double?,
) -> String {
  guard path.length() <= 16000000 else { return error("oversized path") }
  let raw = @json.parse(path) catch { _ => return error("invalid path") }
  let segments : Array[Array[Double]] = @json.from_json(raw) catch {
    _ => return error("invalid segments")
  }
  try {
    let cfg = @plotweave.parse_settings(input)
    let result = @plotweave.audit(rgba, w, h, cfg, segments~)
    let lookup = match request {
      Some(x) => Some(result.query(x))
      None => None
    }
    Json::object({
      "query": ToJson::to_json(lookup),
      "report": result.to_json(),
      "csv": ToJson::to_json(result.csv()),
      "ranges": ToJson::to_json(result.ranges()),
      "curve": ToJson::to_json(result.curve_svg(w, h, cfg.color)),
    }).stringify()
  } catch {
    @plotweave.Invalid(message) => error(message)
  }
}

///|
#export_name("detect")
pub fn detect(input : String, w : Double, h : Double) -> String {
  let raw = @json.parse(input) catch { _ => return error("invalid layout") }
  let marks : Array[@plotweave.Mark] = @json.from_json(raw) catch {
    _ => return error("invalid layout marks")
  }
  ToJson::to_json(@plotweave.locate(marks, w, h)).stringify() catch {
    @plotweave.Invalid(message) => error(message)
  }
}

///|
#export_name("vectorize")
pub fn vectorize(
  data : Bytes,
  w : Int32,
  h : Int32,
  colors : Int32,
  level : Int32,
  smooth : Bool,
) -> String {
  @ink.trace_fitted(
    data,
    w,
    h,
    colors,
    level,
    smooth,
    if colors == 1 {
      1500
    } else {
      950
    },
  ) catch {
    @ink.TooComplex => error("too many regions; lower the resolution")
    _ => error("invalid tracing options")
  }
}

///|
#export_name("metrics")
pub fn metrics(a : Bytes, b : Bytes) -> String {
  @plotweave.compare_pixels(a, b).stringify() catch {
    @plotweave.Invalid(message) => error(message)
  }
}

///|
#export_name("suggest")
pub fn suggest(lines : String, ticks : String, w : Int32, h : Int32) -> String {
  try {
    let a : Array[Array[Double]] = @json.from_json(@json.parse(lines))
    let b : Array[Array[Double]] = @json.from_json(@json.parse(ticks))
    match @plotweave.infer(a, b, w, h) {
      Some(f) => f.to_json().stringify()
      None => "null"
    }
  } catch {
    _ => "null"
  }
}

///|
#export_name("basic")
pub fn basic(input : String, w : Double, h : Double) -> String {
  let raw = @json.parse(input) catch { _ => return error("invalid layout") }
  let marks : Array[@plotweave.Mark] = @json.from_json(raw) catch {
    _ => return error("invalid layout marks")
  }
  ToJson::to_json(@plotweave.locate_basic(marks, w, h)).stringify() catch {
    @plotweave.Invalid(message) => error(message)
  }
}

///|
#export_name("heatmap")
pub fn heatmap(a : Bytes, b : Bytes) -> Bytes {
  @plotweave.difference_map(a, b) catch {
    _ => b""
  }
}
