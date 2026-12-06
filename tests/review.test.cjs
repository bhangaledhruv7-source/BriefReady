const test = require("node:test");
const assert = require("node:assert/strict");
const {review} = require("../dist/review.js");

test("café scope, unresolved PDF supplier and ranked questions", () => {
  const result = review("We need a café menu page with a PDF download. Use our existing logo. I’ll send the menu text by 10 January. Maybe add online ordering. Make it modern and launch ASAP.");
  assert.deepEqual(result.items, ["a café menu page", "a PDF download"]);
  const topFields = result.questions.slice(0,3).map(q => result.findings.find(f => f.id === q.id).field);
  assert.deepEqual(topFields, ["scope","schedule","pdf"]);
});
test("an asset deadline does not establish launch", () => {
  const {findings} = review("The client will send the photos by 24 March.");
  assert.ok(findings.some(f => f.field === "content" && f.status === "Confirmed"));
  assert.ok(findings.some(f => f.field === "schedule" && f.status === "Missing"));
});
test("requests, suggestions and exclusions produce distinct results", () => {
  for (const [text, count, status] of [["Add ordering.",1,"Confirmed"],["Maybe add ordering.",0,"Unclear"],["Do not add ordering.",0,"Confirmed"]]) {
    const result = review(text);
    assert.equal(result.items.length,count);
    assert.equal(result.findings[0].status,status);
  }
});
test("unknown wording and conditions stay open", () => {
  const generic = review("Build a modern website quickly.");
  assert.equal(generic.findings.find(f => f.field === "style").quote, "modern");
  assert.equal(generic.findings.find(f => f.field === "schedule").quote, "quickly");
  assert.equal(generic.findings.find(f => f.field === "scope").status, "Missing");
  for (const text of ["Bananas float.", "If funding arrives, add a booking page.", "Do we need a blog?"]) {
    const result = review(text);
    assert.equal(result.findings[0].status,"Unclear");
    assert.equal(result.items.length,0);
  }
});
test("source offsets survive repeated wording, newlines and Unicode", () => {
  const text = "  Use our café logo.\nAdd a form.  Add a form.";
  const result = review(text);
  for (const f of result.findings.filter(f => f.quote)) assert.equal(text.slice(f.start,f.end),f.quote);
  assert.equal(result.items.length,1);
});
test("separate conflicting launch dates remain unresolved", () => {
  const result = review("Launch on 12 March. Launch on 14 March.");
  assert.equal(result.findings.filter(f => f.field === "schedule" && f.status === "Unclear").length,2);
});
test("positive and deferred clauses remain distinct", () => {
  const result = review("Add menu search, but leave ordering for later.");
  assert.deepEqual(result.items, ["Add menu search"]);
  assert.ok(result.findings.some(f => f.label === "Scope restriction or deferral"));
});
test("missing decisions carry no invented quote", () => {
  const result = review("Build a booking page.");
  for (const f of result.findings.filter(f => f.status === "Missing")) {
    assert.equal(f.quote,"");
    assert.equal(f.start,undefined);
  }
});
test("coordinated requests retain shared uncertainty or exclusion", () => {
  for (const s of ["Maybe add a blog and include a newsletter.", "Do not add a gallery and include a payment form."]) {
    assert.deepEqual(review(s).items, []);
  }
  assert.deepEqual(review("Maybe add a blog, but include a gallery.").items, ["include a gallery"]);
});
test("modal may leaves a launch date open and calendar May remains valid", () => {
  const schedule = s => review(s).findings.find(f => f.field === "schedule");
  assert.equal(schedule("We may launch in June.").status, "Unclear");
  assert.equal(schedule("Launch on 15 May.").status, "Confirmed");
});
test("content deadlines and downloadable deliverables retain their roles", () => {
  const content = review("Content deadline is 6 July.");
  assert.ok(content.findings.some(f => f.label === "Content deadline" && f.status === "Confirmed"));
  assert.ok(content.findings.some(f => f.field === "schedule" && f.status === "Missing"));
  const pdf = review("We need you to provide a PDF download.");
  assert.equal(pdf.items.length, 1);
  assert.ok(pdf.findings.some(f => f.field === "pdf" && f.status === "Missing"));
});
test("one clarifying question references both conflicting launch dates", () => {
  const result = review("Launch on 8 March. Launch on 11 March.");
  const q = result.questions.find(q => q.relatedIds);
  assert.equal(q.relatedIds.length,2);
  assert.match(q.text,/8 March.*11 March/);
  assert.equal(result.questions.filter(q => result.findings[q.id - 1].field === "schedule").length,1);
});
