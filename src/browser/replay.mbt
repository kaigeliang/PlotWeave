///|
/// The studio marks endpoint runs for display. This is the sole transient
/// sample property in version 1. Preserve all other fields for comparison,
/// including unknown ones, manual readings and withheld values.
#export_name("same_report")
pub fn same_report(recorded : String, computed : String) -> Bool {
  try {
    let stored = @json.parse(recorded)
    guard stored is Object(report) &&
      report.get("samples") is Some(Array(rows)) &&
      rows.length() <= 8192 else {
      return false
    }
    for row in rows {
      guard row is Object(fields) else { return false }
      fields.remove("edge")
    }
    let actual = @json.parse(computed)
    stored == actual
  } catch {
    _ => false
  }
}

///|
/// Hashing and archive I/O are host operations. Both hosts enforce the
/// same optional-file rule: a legacy SVG may be absent only when the
/// record does not claim a digest for it.
#derive(FromJson)
priv struct Digests {
  imageHash : String
  csvHash : String
  svgHash : String?
}

///|
#export_name("same_files")
pub fn same_files(recorded : String, actual : String) -> Bool {
  try {
    let expected : Digests = @json.from_json(@json.parse(recorded))
    let observed : Digests = @json.from_json(@json.parse(actual))
    expected.imageHash == observed.imageHash &&
    expected.csvHash == observed.csvHash &&
    expected.svgHash == observed.svgHash
  } catch {
    _ => false
  }
}

///|
/// Only compare the evidence fields of the selected path. The original
/// bounding box is metadata in page coordinates. The actual path segments
/// are in crop coordinates and must match control point for control point.
#derive(FromJson)
priv struct Geometry {
  id : Int32
  color : Int32
  dashed : Bool
  segs : Array[Array[Double]]
}

///|
#export_name("same_geometry")
pub fn same_geometry(recorded : String, computed : String) -> Bool {
  try {
    let expected : Geometry = @json.from_json(@json.parse(recorded))
    let actual : Geometry = @json.from_json(@json.parse(computed))
    guard expected.id == actual.id &&
      expected.color == actual.color &&
      expected.dashed == actual.dashed &&
      expected.segs.length() == actual.segs.length() else {
      return false
    }
    for i, segment in expected.segs {
      if (segment.length() != 4 && segment.length() != 8) ||
        segment != actual.segs[i] {
        return false
      }
    }
    true
  } catch {
    _ => false
  }
}
