// Set BROWSER_PATH to a Chromium executable when using an existing browser.
const {chromium} = require("playwright");
const {pathToFileURL} = require("node:url");
const path = require("node:path");
const assert = require("node:assert/strict");

async function check() {
  const browser = await chromium.launch({executablePath: process.env.BROWSER_PATH});
  try {
    const context = await browser.newContext({
      viewport: {width: 1200, height: 850},
      permissions: ["clipboard-read", "clipboard-write"]
    });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.goto(process.env.REVIEW_URL || pathToFileURL(path.resolve(__dirname, "../dist/index.html")).href);
    await page.getByRole("button", {name:"Review request"}).click();
    assert.ok(await page.locator("#request").evaluate(node => node === document.activeElement));
    await page.getByRole("button", {name:"Try café example"}).click();
    await page.getByRole("button", {name:"Review request"}).click();
    assert.match(await page.locator("#checklist").inputValue(), /café menu page/);
    await page.getByRole("button", {name:/Highlight source for Content ownership/}).click();
    assert.equal(await page.locator("mark").innerText(), "I’ll send the menu text by 10 January.");
    const brief = page.locator("#brief");
    await brief.fill((await brief.inputValue()) + "\nKeep my edit.");
    const question = page.locator(".question").first();
    await question.locator("summary").click();
    await question.getByLabel("Client’s reply").fill("Keep ordering for phase two.");
    await question.getByRole("button", {name:"Approve reply"}).click();
    assert.match(await brief.inputValue(), /Keep my edit/);
    assert.match(await brief.inputValue(), /Keep ordering for phase two/);
    assert.doesNotMatch(await page.locator("#checklist").inputValue(), /ordering/i);
    await page.locator("#copyAll").click();
    assert.match(await page.evaluate(() => navigator.clipboard.readText()), /Keep my edit/);
    await page.locator("#copyQs").click();
    assert.match(await page.evaluate(() => navigator.clipboard.readText()), /go live/);
    await page.setViewportSize({width:360, height:800});
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.locator("#request").fill("Add a booking page. Maybe add a blog and include a newsletter. We may launch in June. Content deadline is 6 July.");
    page.once("dialog", dialog => dialog.accept());
    await page.getByRole("button", {name:"Review request"}).click();
    assert.equal(await page.locator("#checklist").inputValue(), "☐ Add a booking page");
    assert.match(await brief.inputValue(), /Launch date — To be confirmed.*We may launch in June/);
    await page.getByRole("link", {name:"Edit brief and checklist"}).click();
    assert.ok(await brief.evaluate(node => node === document.activeElement));
    await page.locator("#request").fill("Add a booking page. Launch on 8 March. Launch on 11 March.");
    page.once("dialog", dialog => dialog.accept());
    await page.getByRole("button", {name:"Review request"}).click();
    const dateQuestion = page.locator(".question").first();
    assert.match(await dateQuestion.locator("textarea").first().inputValue(), /8 March.*11 March/);
    await dateQuestion.locator("summary").click();
    await dateQuestion.getByLabel("Client’s reply").fill("Use 11 March.");
    await dateQuestion.getByRole("button", {name:"Approve reply"}).click();
    assert.match(await brief.inputValue(), /Client decision: Launch date — Use 11 March/);
    assert.doesNotMatch(await brief.inputValue(), /Conflicting launch date — To be confirmed/);
    assert.match(await brief.inputValue(), /Content ownership — To be confirmed/);
    assert.deepEqual(errors, []);
    console.log("Passed café workflow, clipboard, mobile navigation, tentative scope, and conflicting-date resolution.");
  } finally {
    await browser.close();
  }
}
check().catch(error => { console.error(error); process.exitCode = 1; });
