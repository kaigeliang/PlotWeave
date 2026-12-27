///|
/// Start uncalibrated images in pixel space. Keep calibration separate from
/// path selection: an image may have reliable axes and no selectable path.
#export_name("initial_settings")
pub fn initial_settings(
  width : Int32,
  height : Int32,
  frame : String,
  color : Int32,
) -> String {
  let axes : @plotweave.Frame = if frame == "null" {
    {
      left: 0,
      top: 0,
      right: width - 1,
      bottom: height - 1,
      x0: 0.0,
      x1: (width - 1).to_double(),
      y0: 0.0,
      y1: (height - 1).to_double(),
      log_x: false,
      log_y: false,
    }
  } else {
    @json.from_json(@json.parse(frame)) catch {
      _ => return error("invalid calibration")
    }
  }
  let settings : @plotweave.Settings = {
    frame: axes,
    color,
    tolerance: 65,
    anchors: [],
    masks: [],
  }
  settings.to_json().stringify()
}

///|
/// A drag uses inclusive pixel centers in the evidence image. Either
/// direction is legal. A click replaces the previous anchor in its column.
fn apply_edit(
  settings : @plotweave.Settings,
  tool : String,
  x0 : Int32,
  y0 : Int32,
  x : Int32,
  y : Int32,
) -> @plotweave.Settings raise Usage {
  let bounds : @plotweave.Box = {
    left: x0.min(x),
    right: x0.max(x),
    top: y0.min(y),
    bottom: y0.max(y),
  }
  match tool {
    "point" => {
      let anchors = settings.anchors.filter(p => p.x != x)
      anchors.push({ x, y, })
      { ..settings, anchors, }
    }
    "mask" => {
      let masks = settings.masks.copy()
      masks.push(bounds)
      { ..settings, masks, }
    }
    "frame" => {
      let frame : @plotweave.Frame = {
        ..settings.frame,
        left: bounds.left,
        right: bounds.right,
        top: bounds.top,
        bottom: bounds.bottom,
      }
      { ..settings, frame, }
    }
    _ => raise BadArgument("unknown editing tool")
  }
}

///|
#export_name("edit_settings")
pub fn edit_settings(
  input : String,
  tool : String,
  x0 : Int32,
  y0 : Int32,
  x : Int32,
  y : Int32,
  width : Int32,
  height : Int32,
) -> String {
  try {
    let settings = @plotweave.parse_settings(input)
    let next = apply_edit(settings, tool, x0, y0, x, y)
    next.validate(width, height)
    next.to_json().stringify()
  } catch {
    @plotweave.Invalid(message) => error(message)
    BadArgument(message) => error(message)
    _ => error("invalid edit")
  }
}
