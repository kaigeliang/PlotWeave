///|
/// MuPDF supplies normalized device colors. An unknown color space can
/// still contribute layout marks, but must not produce a guessed RGB path.
fn channel(value : Double) -> Int32 {
  @math.floor(value * 255.0 + 0.5).max(0.0).min(255.0).to_int()
}

///|
#export_name("device_color")
pub fn device_color(values : FixedArray[Double], rgb : Bool) -> Int32 {
  match values.length() {
    1 => channel(values[0]) * 0x010101
    3 if rgb =>
      (channel(values[0]) << 16) |
      (channel(values[1]) << 8) |
      channel(values[2])
    _ => -1
  }
}

///|
/// Apply the PDF affine transform before computing clip intersections.
/// A PDF matrix stores the x and y basis vectors consecutively.
#export_name("page_point")
pub fn page_point(
  matrix : FixedArray[Double],
  x : Double,
  y : Double,
) -> FixedArray[Double] {
  guard matrix.length() == 6 else { return [] }
  [
    matrix[0] * x + matrix[2] * y + matrix[4],
    matrix[1] * x + matrix[3] * y + matrix[5],
  ]
}

///|
/// Inverted intersections must remain inverted. Turning them into a valid
/// rectangle would reintroduce objects in an empty nested clipping group.
#export_name("intersect")
pub fn intersect(
  a : FixedArray[Double],
  b : FixedArray[Double],
) -> FixedArray[Double] {
  guard a.length() == 4 && b.length() == 4 else { return [] }
  [a[0].max(b[0]), a[1].max(b[1]), a[2].min(b[2]), a[3].min(b[3])]
}

///|
/// Recognize powers of ten only if the first raised glyph immediately
/// follows the base. A plain label such as 102 must remain one hundred two.
#export_name("tick_text")
pub fn tick_text(
  text : String,
  baselines : FixedArray[Double],
  sizes : FixedArray[Double],
) -> String {
  let value = text.trim().to_owned().replace_all(old="−", new="-")
  guard sizes.length() == baselines.length() && sizes.length() >= 3 else {
    return value
  }
  guard value.strip_prefix("10") is Some(exponent) else { return value }
  let digits = match exponent.strip_prefix("-") {
    Some(rest) => rest
    None => exponent
  }
  guard !digits.is_empty() && digits.iter().all(c => c.is_ascii_digit()) else {
    return value
  }
  for i in 1..<=2 {
    if sizes[i] < sizes[0] * 0.89 && baselines[i] < baselines[0] - 0.5 {
      if i != 2 {
        return value
      }
      let power = number(exponent.to_owned())
      return @math.pow(10.0, power).to_string()
    }
  }
  value
}

///|
#derive(FromJson)
priv struct PathInfo {
  id : Int32
  color : Int32
  segments : Int32
  dashed : Bool
}

///|
#derive(ToJson)
priv struct PathDescription {
  id : Int32
  color : String
  segments : Int32
  dashed : Bool
}

///|
/// Inspection limits the preview only. Audit selection still has access
/// to every eligible path by its original page-local identifier.
#export_name("describe_paths")
pub fn describe_paths(input : String) -> String {
  let paths : Array[PathInfo] = @json.from_json(@json.parse(input)) catch {
    _ => return error("invalid path metadata")
  }
  let preview = []
  for path in paths {
    if preview.length() == 80 {
      break
    }
    let padded = (0x1000000 | path.color).to_string(radix=16)
    preview.push(PathDescription::{
      id: path.id,
      color: padded[1:].to_owned(),
      segments: path.segments,
      dashed: path.dashed,
    })
  }
  Json::object({
    "pathCount": ToJson::to_json(paths.length()),
    "paths": ToJson::to_json(preview),
  }).stringify()
}
