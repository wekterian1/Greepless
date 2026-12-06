// Per-IC Self-Test for Document Reader (IC-DOC) & /api/docs endpoint
"use strict";

const assert = require("assert");
const path = require("path");
const http = require("http");

const ROOT = path.resolve(__dirname, "..");
const { renderMarkdown } = require(path.join(ROOT, "engine", "doc_reader_ui.js"));
const { createStudioServer } = require(path.join(ROOT, "server.js"));

function getJson(port, urlPath) {
  return new Promise((resolve, reject) => {
    http.get({ hostname: "127.0.0.1", port, path: urlPath }, (res) => {
      let raw = "";
      res.on("data", (c) => { raw += c; });
      res.on("end", () => resolve({ status: res.statusCode, body: JSON.parse(raw) }));
    }).on("error", reject);
  });
}

async function run() {
  // 1. Unit test Markdown renderer (headings, tables, blockquotes, lists, code, XSS escape)
  const sample = [
    "# Heading <script>alert(1)</script>",
    "",
    "> **Warning:** Test quote",
    "",
    "| Column A | Column B |",
    "| :--- | :--- |",
    "| `code` | **bold** |",
    "",
    "- Item 1",
    "- Item 2"
  ].join("\n");

  const html = renderMarkdown(sample);
  assert.ok(html.includes("<h1>Heading &lt;script&gt;alert(1)&lt;/script&gt;</h1>"), "H1 & XSS escape");
  assert.ok(html.includes("<blockquote><strong>Warning:</strong> Test quote</blockquote>"), "Blockquote");
  assert.ok(html.includes("<table><thead><tr><th>Column A</th><th>Column B</th></tr></thead>"), "Table header");
  assert.ok(html.includes("<td><code>code</code></td><td><strong>bold</strong></td>"), "Table cells");
  assert.ok(html.includes("<ul>\n<li>Item 1</li>\n<li>Item 2</li>\n</ul>"), "List");

  // 2. Integration test: /api/docs lists README.md and localized docs inside studioRoot
  const inst = createStudioServer({ studioRoot: ROOT, projectRoot: ROOT });
  await new Promise((resolve) => inst.server.listen(0, "127.0.0.1", resolve));
  const port = inst.server.address().port;

  try {
    const rDocs = await getJson(port, "/api/docs");
    assert.strictEqual(rDocs.status, 200);
    assert.strictEqual(rDocs.body.ok, true);
    assert.ok(rDocs.body.docs.some((d) => d.path === "README.md"), "README.md listed");
    assert.ok(rDocs.body.docs.some((d) => d.path === "docs/README.es.md"), "Localized README listed");

    const rPrev = await getJson(port, "/api/fs/preview?path=" + encodeURIComponent("README.md"));
    assert.strictEqual(rPrev.status, 200);
    assert.strictEqual(rPrev.body.ok, true);
    assert.strictEqual(rPrev.body.truncated, false, "README should not truncate");
    assert.ok(rPrev.body.content.includes("BlueprintUMLDiagram"), "Content readable");

    console.log("DOC_READER_IC_PASS", {
      docsFound: rDocs.body.docs.length,
      firstDoc: rDocs.body.docs[0].path,
      readmeSizeBytes: rPrev.body.size
    });
  } finally {
    inst.server.close();
  }
}

run().catch((err) => {
  console.error("DOC_READER_IC_FAIL", err);
  process.exit(1);
});
