///|
/// Only inspect SVG produced by our two writers. Their output uses
/// unprefixed element names and quoted attributes. Count opening tags,
/// including path definitions, without decoding embedded bitmap payloads.
#derive(ToJson)
priv struct Elements {
  paths : Int32
  images : Int32
  uses : Int32
}

///|
fn tag_is(tag : StringView, name : StringView) -> Bool {
  guard tag.strip_prefix(name) is Some(rest) else { return false }
  guard rest.iter().next() is Some(c) else { return false }
  c == '>' || c == '/' || c.is_ascii_whitespace()
}

///|
fn elements(svg : String) -> Elements {
  let mut paths = 0
  let mut images = 0
  let mut uses = 0
  for tag in svg.split("<").drop(1) {
    if tag_is(tag, "path") {
      paths += 1
    } else if tag_is(tag, "image") {
      images += 1
    } else if tag_is(tag, "use") {
      uses += 1
    }
  }
  { paths, images, uses, }
}

///|
#export_name("describe_svg")
pub fn describe_svg(svg : String) -> String {
  ToJson::to_json(elements(svg)).stringify()
}

///|
/// For traced images the output grid can be smaller than the source.
/// Read the actual viewBox emitted by the contour writer.
fn tracing_grid(svg : String) -> Array[Int32]? {
  guard svg.split_once("viewBox=\"0 0 ") is Some((_, rest)) else { return None }
  guard rest.split_once("\"") is Some((dimensions, _)) else { return None }
  let fields = dimensions.split(" ").to_array()
  guard fields.length() == 2 else { return None }
  let size = []
  for field in fields {
    let value = number(field.to_owned())
    guard value >= 1 && value <= 2147483647 && @math.floor(value) == value else {
      return None
    }
    size.push(value.to_int())
  }
  Some(size)
}

///|
#derive(ToJson)
priv struct ExportInfo {
  images : Int32
  paths : Int32
  flags : Array[String]
  tracingGrid : Array[Int32]?
}

///|
#export_name("export_info")
pub fn export_info(
  svg : String,
  traced : Bool,
  partial_images : Int32,
  partial_text : Int32,
) -> String {
  let tags = elements(svg)
  let flags = []
  if tags.images > 0 {
    flags.push("embedded_images")
  }
  if partial_images > 0 || partial_text > 0 {
    flags.push("cross_boundary_objects")
  }
  if traced {
    flags.push("approximate_trace")
  }
  let info : ExportInfo = {
    images: tags.images,
    paths: tags.paths,
    flags,
    tracingGrid: if traced {
      tracing_grid(svg)
    } else {
      None
    },
  }
  ToJson::to_json(info).stringify()
}

///|
/// Renderer fallback is diagnostic only. An all-white image can have zero
/// error and still be unusable, so check ink separately from MAE.
#export_name("render_policy")
pub fn render_policy(
  before : Int32,
  after : Int32,
  mae : Double,
  limit : Double,
  alternate : Bool,
) -> String {
  let flags = []
  if alternate {
    flags.push("alternate_renderer")
  }
  let blank = before == 0 || after == 0
  let exceeded = limit >= 0 && mae > limit
  if blank {
    flags.push("low_or_blank_ink")
  }
  if exceeded {
    flags.push("mae_exceeded")
  }
  Json::object({
    "review": ToJson::to_json(blank || exceeded),
    "flags": ToJson::to_json(flags),
  }).stringify()
}
