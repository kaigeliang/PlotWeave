///|
test "parse negative coordinates and flags in any order" {
  let raw = parse_options("audit", [
    "--pixels", "--at", "-2.5e1", "--out", "data", "--page", "1", "--figure", "2",
  ])
  guard raw is Object(opts) else { fail("expected options") }
  assert_true(opts["pixels"] is True)
  assert_true(opts["at"] is Number(-25.0, ..))
}

///|
fn rejected(command : String, args : Array[String]) -> Bool {
  ignore(parse_options(command, args)) catch {
    BadArgument(_) => return true
  }
  false
}

///|
test "unknown, duplicated, misplaced and missing options" {
  for
    args in [
      ["--check"],
      ["--page"],
      ["--page", "--panels"],
      ["--page", "1", "--page", "1"],
      ["--panels", "--panels"],
      ["--crop", "0,0,10,10"],
      ["--page", "1", "--crop", "0,0,10,10", "--panels"],
      ["page", "1"],
    ] {
    assert_true(rejected("inspect", args))
  }
  assert_true(rejected("verify", ["--out", "new"]))
  assert_true(rejected("verify", ["--source", "  "]))
  assert_true(rejected("audit", ["--out", "new", "--page", "1"]))
  assert_true(rejected("extract", ["--page", "1"]))
}

///|
test "safe integer IDs and finite coordinates" {
  for value in ["0", "-1", "1.5", "9007199254740992", "NaN", "Infinity", ""] {
    assert_true(rejected("inspect", ["--page", value]))
  }
  for value in ["NaN", "Infinity", "-Infinity", " ", "1e400"] {
    assert_true(rejected("verify", ["--at", value]))
  }
  assert_false(rejected("verify", ["--at", "0"]))
  assert_false(rejected("inspect", ["--page", "9007199254740991"]))
}

///|
test "render options respect the output format and inclusive bounds" {
  let args = ["--out", "trial"]
  for
    rest in [
      ["--colors", "8"],
      ["--format", "layers", "--colors", "17"],
      ["--format", "layers", "--colors", "1"],
      ["--format", "mono", "--level", "-2"],
      ["--format", "mono", "--level", "256"],
      ["--format", "png", "--max-mae", "1"],
      ["--format", "png", "--require-vector"],
      ["--format", "svg", "--exact"],
      ["--format", "jpeg"],
      ["--max-mae", "-1"],
      ["--max-mae", "256"],
    ] {
    assert_true(rejected("extract", args + rest))
  }
  for
    rest in [
      ["--format", "layers", "--colors", "2"],
      ["--format", "layers", "--colors", "16", "--exact"],
      ["--format", "mono", "--level", "-1"],
      ["--format", "mono", "--level", "255"],
    ] {
    assert_false(rejected("extract", args + rest))
  }
  let opts = parse_options("extract", args + ["--max-mae", "0"])
  guard opts is Object(fields) else { fail("missing output policy") }
  assert_true(fields["check"] is True)
}

///|
test "audit rejects contradictory evidence and malformed RGB" {
  let args = ["--page", "1", "--figure", "2", "--out", "new"]
  for
    rest in [
      ["--crop", "1,2,3,4"],
      ["--path", "2", "--pixels"],
      ["--color", "fff"],
      ["--color", "0xffff"],
      ["--color", "aaaaag"],
      ["--tolerance", "3"],
      ["--tolerance", "181"],
    ] {
    assert_true(rejected("audit", args + rest))
  }
  assert_false(
    rejected("audit", args + ["--color", "fF0a09", "--tolerance", "4"]),
  )
  assert_false(rejected("audit", args + ["--tolerance", "180", "--pixels"]))
}
