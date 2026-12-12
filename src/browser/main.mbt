///|
fn error(message : String) -> String {
  Json::object({ "error": message.to_json() }).stringify()
}

///|
pub fn inspect_trace(
  rgba : Bytes,
  w : Int,
  h : Int,
  input : String,
  path : String,
) -> String {
  guard path.length() <= 16000000 else { return error("oversized path") }
  let raw = @json.parse(path) catch { _ => return error("invalid path") }
  let segments : Array[Array[Double]] = @json.from_json(raw) catch {
    _ => return error("invalid segments")
  }
  try {
    let cfg = @plotweave.parse_settings(input)
    let result = @plotweave.audit(rgba, w, h, cfg, segments~)
    Json::object({ "report": result.to_json(), "csv": result.csv().to_json() }).stringify()
  } catch {
    @plotweave.Invalid(message) => error(message)
  }
}

///|
pub fn detect(input : String, w : Double, h : Double) -> String {
  let raw = @json.parse(input) catch { _ => return error("invalid layout") }
  let marks : Array[@plotweave.Mark] = @json.from_json(raw) catch {
    _ => return error("invalid layout marks")
  }
  @plotweave.locate(marks, w, h).to_json().stringify() catch {
    @plotweave.Invalid(message) => error(message)
  }
}

///|
pub fn vectorize(
  data : Bytes,
  w : Int,
  h : Int,
  colors : Int,
  level : Int,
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
pub fn metrics(a : Bytes, b : Bytes) -> String {
  @plotweave.compare_pixels(a, b).stringify() catch {
    @plotweave.Invalid(message) => error(message)
  }
}

///|
pub fn suggest(lines : String, ticks : String, w : Int, h : Int) -> String {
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
pub fn basic(input : String, w : Double, h : Double) -> String {
  let raw = @json.parse(input) catch { _ => return error("invalid layout") }
  let marks : Array[@plotweave.Mark] = @json.from_json(raw) catch {
    _ => return error("invalid layout marks")
  }
  @plotweave.locate_basic(marks, w, h).to_json().stringify() catch {
    @plotweave.Invalid(message) => error(message)
  }
}

///|
pub fn heatmap(a : Bytes, b : Bytes) -> Bytes {
  @plotweave.difference_map(a, b) catch {
    _ => b""
  }
}
