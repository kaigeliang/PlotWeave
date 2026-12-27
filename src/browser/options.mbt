///|
/// Keep the CLI's ECMAScript numeric syntax, including signed exponents.
/// All range checks happen before converting to pixel indices.
extern "js" fn number(value : String) -> Double =
  #| value => Number(value)

///|
priv suberror Usage {
  BadArgument(String)
}

///|
priv enum Argument {
  Switch
  Positive
  Level
  Coordinate
  Limit
  Text
}

///|
fn option_kind(command : String, name : String) -> Argument? {
  match (command, name) {
    ("inspect" | "audit" | "extract", "page") => Some(Positive)
    ("inspect" | "audit" | "extract", "panels") => Some(Switch)
    ("inspect" | "audit" | "extract", "crop") => Some(Text)
    ("extract" | "audit", "figure") => Some(Positive)
    ("extract" | "audit", "out") => Some(Text)
    ("audit" | "verify", "at") => Some(Coordinate)
    ("verify", "source") => Some(Text)
    ("audit", "config" | "color") => Some(Text)
    ("audit", "path" | "tolerance") => Some(Positive)
    ("audit", "pixels" | "require-complete") => Some(Switch)
    ("extract", "format") => Some(Text)
    ("extract", "colors") => Some(Positive)
    ("extract", "level") => Some(Level)
    ("extract", "max-mae") => Some(Limit)
    ("extract", "exact" | "check" | "require-vector") => Some(Switch)
    _ => None
  }
}

///|
fn parse_value(
  kind : Argument,
  key : String,
  value : String,
) -> Json raise Usage {
  let n = number(value)
  let empty = value.trim().is_empty()
  match kind {
    Switch => ToJson::to_json(true)
    Text => {
      guard !empty else { raise BadArgument("empty " + key) }
      ToJson::to_json(value)
    }
    Positive | Level => {
      guard !empty &&
        n.is_finite() &&
        n.abs() <= 9007199254740991.0 &&
        @math.floor(n) == n &&
        (kind is Level || n > 0) else {
        raise BadArgument("invalid " + key)
      }
      ToJson::to_json(n)
    }
    Coordinate => {
      guard !empty && n.is_finite() else {
        raise BadArgument("expected a finite --at coordinate")
      }
      ToJson::to_json(n)
    }
    Limit => {
      guard !empty && n >= 0 && n <= 255 else {
        raise BadArgument("invalid --max-mae")
      }
      ToJson::to_json(n)
    }
  }
}

///|
fn validate_options(
  command : String,
  opts : Map[String, Json],
) -> Unit raise Usage {
  let cropped = opts.contains("crop")
  let indexed = opts.contains("figure")
  if opts.contains("panels") && cropped {
    raise BadArgument("--panels and --crop cannot be combined")
  }
  if indexed && cropped {
    raise BadArgument("choose either --figure or --crop")
  }
  if (indexed || cropped) && !opts.contains("page") {
    raise BadArgument("please specify --page for this selection")
  }
  if command == "audit" && !indexed && !cropped {
    raise BadArgument("select a page and one figure or crop")
  }
  if opts.contains("pixels") && opts.contains("path") {
    raise BadArgument("choose --pixels or --path")
  }
  if (command == "audit" || command == "extract") && !opts.contains("out") {
    raise BadArgument("--out NEW_DIR required")
  }
  let format = match opts.get("format") {
    Some(String("svg" | "png" | "layers" | "mono" as name)) => name
    None => ""
    _ => raise BadArgument("invalid format")
  }
  if opts.get("colors") is Some(Number(n, ..)) &&
    (n < 2 || n > 16 || format != "layers") {
    raise BadArgument("--colors 2..16 requires layers")
  }
  if opts.get("level") is Some(Number(n, ..)) &&
    (n < -1 || n > 255 || format != "mono") {
    raise BadArgument("--level -1..255 requires mono")
  }
  if opts.contains("exact") && format != "mono" && format != "layers" {
    raise BadArgument("--exact applies only to tracing")
  }
  if opts.get("color") is Some(String(hex)) &&
    (hex.length() != 6 || !hex.iter().all(c => c.is_ascii_hexdigit())) {
    raise BadArgument("expected six hex digits")
  }
  if opts.contains("max-mae") {
    opts["check"] = ToJson::to_json(true)
  }
  if format == "png" &&
    (opts.contains("check") || opts.contains("require-vector")) {
    raise BadArgument("SVG checks do not apply to PNG output")
  }
  if opts.get("tolerance") is Some(Number(n, ..)) && (n < 4 || n > 180) {
    raise BadArgument("expected --tolerance 4..180")
  }
}

///|
fn parse_options(command : String, args : Array[String]) -> Json raise Usage {
  let opts : Map[String, Json] = Map([])
  let mut i = 0
  while i < args.length() {
    let key = args[i]
    i += 1
    let invalid = BadArgument("unknown or duplicate option " + key)
    guard key.strip_prefix("--") is Some(suffix) else { raise invalid }
    let name = suffix.to_owned()
    guard !opts.contains(name) && option_kind(command, name) is Some(kind) else {
      raise invalid
    }
    if kind is Switch {
      opts[name] = ToJson::to_json(true)
    } else {
      guard i < args.length() && !args[i].has_prefix("--") else {
        raise BadArgument("missing value for " + key)
      }
      opts[name] = parse_value(kind, key, args[i])
      i += 1
    }
  }
  validate_options(command, opts)
  Json::object(opts)
}

///|
#export_name("options")
pub fn options(command : String, input : String) -> String {
  let args : Array[String] = @json.from_json(@json.parse(input)) catch {
    _ => return error("invalid arguments")
  }
  parse_options(command, args).stringify() catch {
    BadArgument(message) => error(message)
  }
}
