const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const context = { window: {} };
vm.runInNewContext(
  fs.readFileSync(path.join(__dirname, "../js/model.js"), "utf8"),
  context
);
const parseLoose = context.window.CIAT.model.parseLoose;

test("repairs unescaped quotes in a multiline excerpt containing JSON", () => {
  const input = `{
    "graph_metadata": {"title": "Thread"},
    "turns": [{
      "turn_index": 1,
      "actor": "assistant",
      "excerpt": "{
        "graph_metadata": {
          "title": "Nested excerpt"
        }
      }"
    }]
  }`;

  const parsed = parseLoose(input);
  assert.equal(parsed.turns.length, 1);
  assert.match(parsed.turns[0].excerpt, /"graph_metadata"/);
  assert.ok(parsed.__ciatParseWarnings.length);
});

test("closes truncated JSON and keeps its parsed turns", () => {
  const parsed = parseLoose('{"turns":[{"turn_index":1,"actor":"human","summary":"Hello"');

  assert.equal(parsed.turns.length, 1);
  assert.equal(parsed.turns[0].summary, "Hello");
});

test("removes trailing commas while preserving data", () => {
  const parsed = parseLoose('{"turns":[{"turn_index":1,"summary":"Hello",}],}');

  assert.equal(parsed.turns.length, 1);
  assert.equal(parsed.turns[0].summary, "Hello");
});

test("renders a warned partial graph for unrecoverable object text", () => {
  const parsed = parseLoose('{"turns":[{"turn_index":');

  assert.deepEqual(Object.keys(parsed), [
    "graph_metadata",
    "summary_metrics",
    "turns",
    "inner_nodes",
    "chords",
    "outer_annotations"
  ]);
  assert.ok(parsed.__ciatParseWarnings.length);
});
