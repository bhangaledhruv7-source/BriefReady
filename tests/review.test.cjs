const test = require("node:test");
const assert = require("node:assert/strict");
const {review, definiteReplyDate, compareScope} = require("../dist/review.js");

test("source dates reject impossible days and retain explicit years when comparing schedules", () => {
  const schedule = s => review(s).findings.filter(f => f.field === "schedule");
  for (const value of ["31 April", "2027-02-29", "11–15 March", "March", "29 February 2100"]) {
    assert.equal(schedule("Launch on " + value + ".")[0].status, "Unclear", value);
  }
  assert.deepEqual(schedule("Launch on 8 March 2027. Launch on 8 March 2028.").map(f => f.status), ["Unclear","Unclear"]);
  assert.deepEqual(schedule("Launch on 8 March 2027. Launch on March 8, 2027.").map(f => f.status), ["Confirmed","Confirmed"]);
});

test("a trailing condition protects just its adjacent request in both review paths", () => {
  for (const noun of ["a blog","a directory","a newsletter","a dashboard","a calendar","a gallery","a venue map","a booking form","a logo","a login"]) {
    for (const qualifier of ["Only if funded.", "Subject to approval.", "That is optional.", "It's tentative.", "Pending final approval.", "But only if the sponsor agrees.", "This is optional.", "Optional."]) {
      for (const separator of [" ", "\n"]) {
        const target = "Add " + noun + "." + separator + qualifier;
        const text = "Build a contact page. " + target;
        const result = review(text);
        assert.deepEqual(result.items, ["Build a contact page"], text);
        const found = result.findings.find(f => f.quote === target);
        assert.equal(found?.status, "Unclear", text);
        assert.equal(text.slice(found.start,found.end), target);
        assert.deepEqual(compareScope(text, "").filter(row => row.kind === "new").map(row => row.text), ["a contact page"], text);
      }
    }
  }
});

test("a checklist entry can already cover two explicitly named deliverables", () => {
  const checklist = "☐ Build a booking form and a gallery";
  assert.deepEqual(compareScope("Add a booking form and a gallery.",checklist).map(row => row.kind), ["existing","existing"]);
  assert.equal(compareScope("Add a photo gallery.",checklist)[0].kind,"new");
});

test("a mixed follow-up distinguishes existing, possible and uncertain work", () => {
  assert.deepEqual(compareScope("Can you also add online payments and a customer dashboard? Maybe add a blog.", "☐ Add online payments"), [
    {kind:"existing",text:"online payments"}, {kind:"new",text:"a customer dashboard"}, {kind:"review",text:"Maybe add a blog."}
  ]);
  assert.deepEqual(compareScope("Add a gallery. Include the gallery.", ""), [{kind:"new",text:"a gallery"}]);
});

test("60 synthetic follow-ups across ten feature phrases and six request patterns", () => {
  for (const item of ["a calendar","online payments","a gallery","a booking form","a newsletter","a login","a dashboard","a blog","a venue map","a PDF download"]) {
    for (const [message,checklist,expected] of [
      ["Please include " + item + ".", "", "new"],
      ["Can you also add " + item + "?", "☐ Build " + item, "existing"],
      ["Add " + item + " if funding clears.", "", "review"],
      ["Add " + item + ". Actually, skip it.", "", "review"],
      ["Add " + item + " pending approval.", "", "review"],
      ["Remove " + item + ".", "☐ Add " + item, "review"]
    ]) {
      const results = compareScope(message, checklist);
      assert.ok(results.length && results.every(row => row.kind === expected), message);
    }
  }
});

test("launch changes reject impossible dates and partial ranges", () => {
  for (const date of ["May 5th, 2027", "March 11th", "July 22nd", "23rd August", "January 31st", "February 29th, 2028"]) {
    assert.equal(definiteReplyDate("Launch on " + date + "."),date);
  }
  for (const date of ["11st March", "12nd May", "April 31st", "February 29th, 2027", "May 13rd", "March 11th–15th"]) {
    assert.equal(definiteReplyDate("Launch on " + date + "."),undefined,date);
  }
  const equivalent = review("Launch on March 11th, 2027. Publish on 11 March 2027.");
  assert.equal(equivalent.findings.filter(f => f.field === "schedule" && f.status === "Confirmed").length,2);
  for (const text of ["Launch after 8 March.", "Launch before Friday.", "Launch from 12 July onwards.",
    "Earliest launch is 8 March.", "Launch 8 March at the earliest.", "Launch as early as 8 March."]) {
    assert.equal(definiteReplyDate(text), undefined, text);
    assert.ok(!review(text).findings.some(f => f.field === "schedule" && f.status === "Confirmed"), text);
  }
  assert.equal(definiteReplyDate("Launch the latest version on 8 March at 3 pm."), "8 March");
  assert.equal(definiteReplyDate("Launch by 8 March."), "8 March");
  for (const date of ["31 April", "29 February 2027", "February 30", "2027-02-31", "31/04/27", "11–15 March", "March 11 through 15", "29 Feb 2100"]) {
    assert.equal(definiteReplyDate("Publish the portfolio on " + date + "."), undefined, date);
  }
  for (const date of ["29 February 2028", "February 29, 2000", "2028-02-29", "30/04/27", "04/30/27", "1st May", "Friday"]) {
    assert.equal(definiteReplyDate("Publish the portfolio on " + date + "."), date);
  }
});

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
test("completed work is background and neither sets nor competes with launch", () => {
  const history = ["The gallery was completed on 4 May.", "The website launched on 5 May.", "The previous launch was completed on 6 May."];
  const source = [...history, "Build a new menu page.", "Launch on 20 May."].join(" ");
  const result = review(source);
  assert.deepEqual(result.items, ["Build a new menu page"]);
  const completed = result.findings.filter(f => f.label === "Completed work");
  assert.deepEqual(completed.map(f => source.slice(f.start, f.end)), history);
  assert.ok(completed.every(f => f.status === "Confirmed" && f.field === "detail"));
  assert.deepEqual(result.findings.filter(f => f.field === "schedule").map(f => f.quote), ["Launch on 20 May."]);
  assert.ok(result.questions.every(q => !completed.some(f => f.id === q.id)));
  assert.equal(review(history[1] + " Build a new menu page.").findings.find(f => f.field === "schedule").status, "Missing");
  for (const unclear of ["The gallery was completed on 4 May?", "The old gallery might have been completed on 4 May."]) {
    assert.ok(review(unclear).findings.every(f => f.label !== "Completed work"));
  }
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
test("a design qualifier leaves explicit scope and the revised date intact", () => {
  const source = "Build a gallery with a modern design. Our old launch date was 10 May. Launch on 20 May.";
  const result = review(source);
  assert.deepEqual(result.items, ["Build a gallery"]);
  assert.deepEqual(result.findings.filter(f => f.quote).map(f => [f.quote, f.status, f.label]), [
    ["Build a gallery", "Confirmed", "Launch scope"],
    ["with a modern design.", "Unclear", "Design reference"],
    ["Our old launch date was 10 May.", "Confirmed", "Previous launch date"],
    ["Launch on 20 May.", "Confirmed", "Launch date"]
  ]);
  for (const finding of result.findings.filter(f => f.quote)) {
    assert.equal(source.slice(finding.start, finding.end), finding.quote);
  }
  for (const tentative of ["Maybe add a gallery", "Do not build a gallery", "If approved, build a gallery"]) {
    assert.deepEqual(review(tentative + " with a modern design.").items, [], tentative);
  }
});
test("separate conflicting launch dates remain unresolved", () => {
  const result = review("Launch on 12 March. Launch on 14 March.");
  assert.equal(result.findings.filter(f => f.field === "schedule" && f.status === "Unclear").length,2);
  for (const variant of ["2027-03-15", "15/03/2027", "03/15/2027", "March 15th, 2027"]) {
    const pair = review("Launch on 15 March 2027. Publish on " + variant + ".");
    assert.equal(pair.findings.filter(f => f.field === "schedule" && f.status === "Confirmed").length,2,variant);
  }
  for (const variant of ["2027-03-09", "2028-03-08", "03/08/2027", "08/03/27", "8 March"]) {
    const pair = review("Launch on 8 March 2027. Publish on " + variant + ".");
    assert.equal(pair.findings.filter(f => f.label === "Conflicting launch date").length,2,variant);
  }
});
test("positive and deferred clauses remain distinct", () => {
  const result = review("Add menu search, but leave ordering for later.");
  assert.deepEqual(result.items, ["Add menu search"]);
  assert.ok(result.findings.some(f => f.label === "Scope restriction or deferral"));
  for (const instruction of ["Keep online ordering for phase two.", "Please keep online ordering for later."]) {
    const deferred = review("Build a menu page. " + instruction);
    assert.deepEqual(deferred.items, ["Build a menu page"]);
    const finding = deferred.findings.find(f => f.quote === instruction);
    assert.equal(finding.label, "Scope restriction or deferral");
    assert.equal(finding.status, "Confirmed");
    assert.ok(deferred.questions.every(q => q.id !== finding.id));
  }
  const tentative = review("Build a menu page. Maybe keep online ordering for phase two.");
  assert.deepEqual(tentative.items, ["Build a menu page"]);
  assert.match(tentative.questions[0].text, /Maybe keep online ordering/);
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
test("asking whether a deliverable is needed cannot add it to the quote", () => {
  const result = review("Please confirm whether we need a blog and include a newsletter.");
  assert.deepEqual(result.items, []);
  assert.equal(result.findings[0].status, "Unclear");
  assert.deepEqual(review("Please include a newsletter.").items, ["include a newsletter"]);
});
test("superseded dates remain open until the client commits to a current date", () => {
  for (const text of ["Our old launch date was 10 May.", "We had planned to launch in May."]) {
    const finding = review(text).findings.find(f => f.field === "schedule");
    assert.equal(finding.status, "Unclear");
    assert.equal(finding.quote, text);
  }
  assert.equal(review("Launch on 10 May.").findings[0].status, "Confirmed");
});
test("a stated replacement date settles the schedule and preserves its history", () => {
  const old = "Our old launch date was 10 May.";
  const current = "Launch on 20 May.";
  for (const text of [old + " " + current, current + " " + old]) {
    const result = review(text);
    const previous = result.findings.find(f => f.label === "Previous launch date");
    assert.equal(text.slice(previous.start, previous.end), old);
    assert.equal(result.findings.find(f => f.field === "schedule").quote, current);
    assert.ok(!result.questions.some(q => result.findings[q.id - 1].field === "schedule"));
  }
  for (const request of ["Maybe launch on 20 May.", current + " Launch on 22 May."]) {
    assert.ok(review(old + " " + request).questions.some(q => /launch date|go live/i.test(q.text)));
  }
});
test("a stated budget retains its decimal value and stays separate from deliverables", () => {
  const quote = "Our budget is capped at INR 85,000.50.";
  const source = "Build a gallery. Add a booking form. Include a contact page. " + quote;
  const {findings, items, questions} = review(source);
  const budget = findings.find(f => f.field === "budget");
  assert.equal(budget.status, "Confirmed");
  assert.equal(budget.quote, quote);
  assert.equal(source.slice(budget.start, budget.end), quote);
  assert.deepEqual(items, ["Build a gallery", "Add a booking form", "Include a contact page"]);
  assert.ok(!questions.some(q => q.id === budget.id));
  for (const text of ["Budget: ₹1,25,000.", "The project budget is USD 2500.75."]) {
    assert.equal(review(text).findings[0].status, "Confirmed");
  }
});
test("conditional, historical and currency-free budgets remain decisions", () => {
  for (const text of ["Our budget is USD 500 if funding arrives.", "Our budget was GBP 250.", "Budget: 5000.", "Budget: EUR 500?"]) {
    const result = review(text);
    assert.equal(result.findings[0].status, "Unclear");
    assert.ok(result.questions.some(q => q.id === result.findings[0].id));
  }
  assert.equal(review("Build a budget dashboard.").items.length, 1);
});
test("polite exploration and explicit build instructions have different scope", () => {
  for (const text of ["Please explore adding online payments.", "Please investigate adding a map and include a directory.", "Please review the gallery.", "Our team needs to decide on a signup form."]) {
    const result = review(text);
    assert.deepEqual(result.items, []);
    assert.equal(result.findings[0].status, "Unclear");
  }
  assert.deepEqual(review("Please build an Explore page.").items, ["build an Explore page"]);
  assert.equal(review("Our team needs a volunteer signup form.").items.length, 1);
});
test("required list items cite their own wording and optional items stay open", () => {
  const source = "Please build:\r\n  • A services page\r\n  2. A quote request form\r\nOptional:\r\n- Add a gallery and include a blog.\r\nAdd a map.";
  const {items, findings} = review(source);
  assert.deepEqual(items, ["A services page", "A quote request form", "Add a map"]);
  for (const f of findings.filter(f => f.quote)) assert.equal(source.slice(f.start, f.end), f.quote);
  assert.equal(findings.find(f => f.quote === "A quote request form").status, "Confirmed");
  assert.ok(findings.filter(f => /gallery|blog/.test(f.quote)).every(f => f.status === "Unclear"));
});
test("nominal list scope ends at a new paragraph and respects exclusions and qualifiers", () => {
  const source = "Required features:\n- A booking form\n- Maybe add a newsletter\n- Do not add a shop\n- Remove the gallery\n- Optional:\n  - Add a blog\n\n- A checkout page";
  assert.deepEqual(review(source).items, ["A booking form"]);
  assert.deepEqual(review("Required:\n- A landing page\n\n- A checkout page").items, ["A landing page"]);
});
test("launch scope can name two deliverables without setting a launch date", () => {
  const text = "For launch we need a venue map and a speaker directory. We might add ticket sales later.";
  const result = review(text);
  assert.deepEqual(result.items, ["a venue map", "a speaker directory"]);
  const scope = result.findings.find(f => f.status === "Confirmed");
  assert.equal(text.slice(scope.start, scope.end), "For launch we need a venue map and a speaker directory.");
  assert.ok(result.findings.some(f => f.field === "schedule" && f.status === "Missing"));
  assert.deepEqual(review("For launch, we might need a venue map and a speaker directory.").items, []);
  assert.deepEqual(review("At launch, please include a gallery and a booking form.").items, ["include a gallery", "a booking form"]);
  assert.deepEqual(review("Create a page about a hotel and a gallery.").items, ["Create a page about a hotel and a gallery"]);
});
test("asset delivery needs a stated supplier, action and material", () => {
  for (const source of ["I can send the photos.", "We will ask the venue to supply the images.", "Can you provide the PDF", "We will send a note asking who owns the photos.", "We own the photos."]) {
    const result = review(source);
    const finding = result.findings[0];
    assert.equal(finding.status, "Unclear", source);
    assert.equal(source.slice(finding.start, finding.end), source);
    assert.ok(result.questions.some(q => q.id === finding.id));
  }
  for (const source of ["The client will supply the images.", "I'll send you the menu text by Friday.", "Our team prepares the product photos.", "We will share the downloadable PDF."]) {
    const result = review(source);
    assert.equal(result.findings[0].status, "Confirmed", source);
    assert.deepEqual(result.items, []);
  }
});

test("excluded, conditional and withdrawn work stays off the launch checklist", () => {
  for (const request of ["We need neither a blog nor a booking form.", "We want neither a shop nor a gallery."]) {
    assert.deepEqual(review(request).items, []);
  }
  for (const request of ["Add a gallery, subject to approval.", "Build a blog and add a gallery pending client approval."]) {
    assert.deepEqual(review(request).items, []);
    assert.equal(review(request).findings[0].status, "Unclear");
  }
  assert.deepEqual(review("Add a menu page. Actually, skip the menu page.").items, []);
  assert.deepEqual(review("Build a gallery and a blog. Omit the gallery.").items, ["a blog"]);
  assert.deepEqual(review("Skip the gallery. Add a gallery.").items, ["Add a gallery"]);
});

test("conditional alternatives share one decision and stay out of generated scope", () => {
  const source = "If sponsors approve, add a booking form; otherwise use an email link. Build a gallery.";
  const result = review(source);
  assert.deepEqual(result.items, ["Build a gallery"]);
  assert.equal(result.conditional.length, 1);
  const [decision] = result.conditional;
  assert.equal(decision.condition, "sponsors approve");
  assert.deepEqual(decision.options, ["add a booking form", "use an email link"]);
  for (const finding of decision.findings) {
    assert.equal(finding.quote, source.slice(finding.start, finding.end));
    assert.ok(!result.questions.some(q => q.id === finding.id));
  }
  assert.equal(review("If sponsors approve, add a booking form. Build a gallery. Otherwise use an email link.").conditional.length, 0);
  for (const change of ["Skip the booking form.", "Don't add the booking form.", "Actually, omit the booking form."]) {
    const revised = review(source + " " + change + " If ready, add a map. Otherwise use a link.");
    assert.deepEqual(revised.conditional.map(d => d.options), [["add a map", "use a link"]]);
    assert.deepEqual(revised.items, ["Build a gallery"]);
    assert.ok(revised.questions[0].text.includes(change), change);
    assert.equal(revised.findings[0].quote, source.split(" Build")[0]);
  }
  assert.equal(review(source + " Skip the blog.").conditional.length,1);
  assert.equal(review(source + " Skip the booking form?").conditional.length,1);
  assert.equal(review(source + " Do not use the email link.").conditional.length,0);
  assert.equal(review("If funded, add a shop, otherwise add a gallery. Do not add the gallery.").conditional.length,0);
});

test("an immediate singular withdrawal removes the preceding item only", () => {
  assert.deepEqual(review("Build a gallery. Actually, skip it.").items, []);
  assert.deepEqual(review("Build a gallery and a blog. Actually, skip it.").items, ["Build a gallery", "a blog"]);
  assert.deepEqual(review("Build a gallery. Thanks. Actually, skip it.").items, ["Build a gallery"]);
});

test("approval gates and informal exclusions do not become launch commitments", () => {
  assert.deepEqual(review("We need a website, but the booking form is still up in the air.").items, []);
  assert.deepEqual(review("Build a gallery after the client signs off.").items, []);
  assert.deepEqual(review("Add a booking form once funding is secured.").items, []);
  assert.deepEqual(review("Add a blog. Scratch the blog.").items, []);
  assert.deepEqual(review("Build a gallery by 8 March. Add a booking form after the gallery opens.").items,
    ["Build a gallery by 8 March", "Add a booking form after the gallery opens"]);
});

test("inline conditional choices retain exact evidence and avoid treating questions as scope", () => {
  for (const quote of [
    "If approved, add a gallery. Otherwise add a gallery.",
    "If approved, add a shop; else build the shop.",
    "If approved, include a booking form, otherwise add the booking form.",
    "If funded, use an email link. If not, use the email link."
  ]) {
    const text = "Build a portfolio. " + quote + " Launch on 8 May.";
    const result = review(text);
    assert.equal(result.conditional.length,0,quote);
    assert.deepEqual(result.items,["Build a portfolio"]);
    const repeated = result.findings.filter(f => f.field === "scope" && f.status === "Unclear");
    assert.equal(repeated.length,1);
    assert.equal(text.slice(repeated[0].start,repeated[0].end),quote);
    assert.match(result.questions[0].text,/ship either way/);
  }
  assert.equal(review("If approved, build a gallery. Otherwise use the gallery.").conditional.length,1);
  assert.equal(review("If approved, add a gallery. Otherwise add a small gallery.").conditional.length,1);
  for (const chain of [
    "If approved, add a shop. Otherwise use a gallery. Otherwise use a blog.",
    "If funded, add a shop, otherwise add a gallery. Else add a blog.",
    "If funded, add a shop; else use a gallery; if not, add a blog.",
    "If funded, add a shop, else use a gallery, otherwise add a blog."
  ]) {
    const source = "Build a portfolio. " + chain + " If ready, add a map. Otherwise use a link.";
    const result = review(source);
    assert.deepEqual(result.items,["Build a portfolio"]);
    assert.deepEqual(result.conditional.map(c => c.options),[["add a map","use a link"]]);
    const f = result.findings.find(f => f.label === "Multiple fallback options");
    assert.equal(source.slice(f.start,f.end),chain);
    assert.equal(f.quote,chain);
    assert.match(result.questions[0].text,/Which fallback.*shop.*gallery.*blog/);
  }
  const source = "If funding clears, build a booking page, otherwise add a contact form. Build a gallery.";
  const result = review(source);
  assert.deepEqual(result.items, ["Build a gallery"]);
  assert.equal(result.conditional.length, 1);
  const [decision] = result.conditional;
  assert.deepEqual(decision.options, ["build a booking page", "add a contact form"]);
  assert.deepEqual(decision.findings.map(f => source.slice(f.start, f.end)), [
    "If funding clears, build a booking page", "otherwise add a contact form."
  ]);
  assert.equal(review("If funding clears, build a booking page, otherwise add a contact form?").conditional.length, 0);
  for (const ambiguous of [
    "If approved, add a shop. If not approved, add a gallery.",
    "If approved, add a shop. If not, add a gallery?",
    "If not, add a shop. Otherwise use a link.",
    "If approved, add a shop? Otherwise use a link.",
    "If approved, add a shop. Otherwise ADD  A SHOP.",
    "If approved, add a shop, else use a link, otherwise add a blog."
  ]) {
    const uncertain = review(ambiguous);
    assert.equal(uncertain.conditional.length, 0, ambiguous);
    assert.deepEqual(uncertain.items, [], ambiguous);
  }
  for (const join of [", else ", ". Else, ", "; else ", ", if not, ", ". If not, ", "; if not, ", ".\nIf not, "]) {
    const text = "Build a gallery. If funded, add a shop" + join + "use a contact form.";
    const grouped = review(text);
    assert.deepEqual(grouped.items, ["Build a gallery"]);
    assert.deepEqual(grouped.conditional[0].options, ["add a shop", "use a contact form"]);
    for (const f of grouped.conditional[0].findings) assert.equal(text.slice(f.start,f.end), f.quote);
  }
});
