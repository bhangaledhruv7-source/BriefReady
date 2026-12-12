// Set BROWSER_PATH to a Chromium executable when using an existing browser.
const {chromium} = require("playwright");
const {pathToFileURL} = require("node:url");
const path = require("node:path");
const assert = require("node:assert/strict");

async function check() {
  const browser = await chromium.launch({executablePath: process.env.BROWSER_PATH});
  try {
    const reviewUrl = process.env.REVIEW_URL || pathToFileURL(path.resolve(__dirname, "../dist/index.html")).href;
    const localFile = new URL(reviewUrl).protocol === "file:";
    const context = await browser.newContext({
      offline: localFile,
      viewport: {width: 1200, height: 850},
      permissions: ["clipboard-read", "clipboard-write"]
    });
    const remoteRequests = [];
    if (localFile) context.on("request", request => {
      if (/^https?:/i.test(request.url())) remoteRequests.push(request.url());
    });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.goto(reviewUrl);
    if (localFile) {
      assert.equal(await page.evaluate(() => navigator.onLine), false);
      assert.ok(await page.locator('link[rel="stylesheet"]').evaluate(link => Boolean(link.sheet)));
    }
    const requestInput = page.getByRole("textbox", {name:"Paste one client request in English"});
    assert.ok(await requestInput.isVisible());
    const organisersRequest = "Build a modern website quickly";
    await requestInput.fill(organisersRequest);
    const sampleButton = page.getByRole("button", {name:"Try café example"});
    const [samplePrompt] = await Promise.all([
      page.waitForEvent("dialog").then(async dialog => {
        await dialog.dismiss();
        return dialog.message();
      }),
      sampleButton.press("Enter")
    ]);
    assert.match(samplePrompt, /Replace the input text/);
    assert.equal(await requestInput.inputValue(), organisersRequest);
    assert.equal(await page.locator("#output").isVisible(), false);
    await page.locator("#review").click();
    assert.equal(await page.locator("#source").textContent(), organisersRequest);
    assert.equal(await page.locator("#checklist").inputValue(), "");
    await page.getByRole("button", {name:"Highlight source for Design reference: modern"}).click();
    assert.equal(await page.locator("#source mark").innerText(), "modern");
    await page.locator("#copyAll").click();
    const organiserBrief = await page.evaluate(async () => (await navigator.clipboard.readText()).replace(/\r\n/g, "\n"));
    assert.match(organiserBrief, /Confirmed details\nProject type — website\n/);
    assert.ok(organiserBrief.includes("Unclear · Design reference — To be confirmed (“modern”)"));
    assert.ok(organiserBrief.includes("Unclear · Launch date — To be confirmed (“quickly”)"));
    assert.ok(organiserBrief.includes("Missing · Launch scope — To be confirmed\n"));
    assert.ok(organiserBrief.includes("Deliverables checklist\nTo be confirmed"));
    assert.ok(organiserBrief.endsWith([
      "1. Which pages or features must be included at launch?",
      "2. What date should the project go live?",
      "3. Who will supply the project content?"
    ].join("\n")));
    const scopeQuestion = page.locator(".question").first();
    const firstDeliverable = "A menu page with prices.";
    await scopeQuestion.locator("summary").click();
    await scopeQuestion.getByLabel("Client’s reply").fill(firstDeliverable);
    await scopeQuestion.getByRole("checkbox").check();
    assert.equal(await page.locator("#checklist").inputValue(), "");
    await scopeQuestion.getByRole("button", {name:"Approve reply"}).click();
    await page.locator("#review").click(); // Reopening the current review must preserve the decision.
    assert.equal(await page.locator("#checklist").inputValue(), "☐ " + firstDeliverable);
    await page.locator("#copyAll").click();
    const approvedBrief = await page.evaluate(async () => (await navigator.clipboard.readText()).replace(/\r\n/g, "\n"));
    assert.ok(approvedBrief.includes("Client decision: Launch scope — " + firstDeliverable));
    assert.ok(approvedBrief.includes("Deliverables checklist\n☐ " + firstDeliverable + "\n\nQuestions for the client"));
    assert.ok(!approvedBrief.includes("Missing · Launch scope"));
    assert.ok(approvedBrief.includes("Unclear · Launch date — To be confirmed (“quickly”)"));
    assert.equal(await page.locator("#source").textContent(), organisersRequest);
    const dateFollowup = page.locator(".question").first();
    const editedDateQuestion = "Is 18 July the approved launch date?";
    await dateFollowup.getByLabel("Question 1", {exact:true}).fill(editedDateQuestion);
    await dateFollowup.locator("summary").click();
    await dateFollowup.getByLabel("Client’s reply").fill("Yes.");
    await dateFollowup.getByRole("button", {name:"Approve reply"}).click();
    const resolvedDate = page.locator(".finding").filter({hasText:"Approved reply: Yes."});
    assert.ok((await resolvedDate.innerText()).includes(editedDateQuestion));
    await resolvedDate.getByRole("button", {name:/Highlight source/}).click();
    assert.equal(await page.locator("#source mark").innerText(), "quickly");
    const resolvedScope = page.locator(".finding").filter({hasText:"Approved reply: " + firstDeliverable});
    assert.equal(await resolvedScope.getByRole("button", {name:/Highlight source/}).count(), 0);
    await page.locator("#copyAll").click();
    const datedReply = await page.evaluate(async () => (await navigator.clipboard.readText()).replace(/\r\n/g, "\n"));
    assert.ok(datedReply.includes("Client decision: Launch date — Yes.\nLinked question: " + editedDateQuestion));
    assert.equal(await page.locator("#source").textContent(), organisersRequest);
    const pending = page.locator(".question").first();
    await pending.locator("summary").click();
    await pending.getByLabel("Client’s reply").fill("Draft answer awaiting approval.");
    await page.locator("#brief").fill("Edited estimate awaiting review.");
    await page.locator("#checklist").fill("☐ Manually added estimate item");
    await requestInput.fill("Replacement request awaiting review.");
    await page.reload();
    assert.equal(await requestInput.inputValue(), "");
    assert.equal(await page.locator("#brief").inputValue(), "");
    assert.equal(await page.locator("#checklist").inputValue(), "");
    assert.equal(await page.locator("#source").textContent(), "");
    assert.equal(await page.locator(".question, .finding, #source mark").count(), 0);
    assert.equal(await page.locator("#output").isVisible(), false);
    assert.equal(await page.locator("#requestStatus").textContent(), "");
    await requestInput.fill("Build a portfolio page. Maybe add a blog. Maybe add a newsletter. Maybe add a booking form. Our budget is capped at INR 85000. I can send the photos.");
    await page.locator("#review").click();
    await page.locator("#copyQs").click();
    const shortlist = await page.evaluate(() => navigator.clipboard.readText());
    assert.match(shortlist, /^1\. [^\r\n]*blog/);
    assert.match(shortlist, /2\. What date should the project go live/);
    assert.match(shortlist, /3\. Who will supply the project content/);
    assert.doesNotMatch(shortlist, /newsletter|budget/);
    const scopeFollowup = page.locator(".question").first();
    await scopeFollowup.locator("summary").click();
    await scopeFollowup.getByLabel("Client’s reply").fill("Keep the blog for phase two.");
    await scopeFollowup.getByRole("button", {name:"Approve reply"}).click();
    assert.match(await page.getByLabel("Question 1", {exact:true}).inputValue(), /newsletter/);
    await page.reload();
    await requestInput.fill("Maybe add a booking form. Maybe add a gallery.");
    await page.locator("#review").click();
    const manualChecklist = "☐ Keep the existing contact link.\n\n";
    const multilineReply = "Add a booking form.\nKeep the existing phone number below it.";
    await page.locator("#checklist").fill(manualChecklist);
    const bookingQuestion = page.locator(".question").first();
    await bookingQuestion.locator("summary").click();
    await bookingQuestion.getByLabel("Client’s reply").fill(multilineReply);
    await bookingQuestion.getByRole("checkbox").check();
    await bookingQuestion.getByRole("button", {name:"Approve reply"}).click();
    const expectedChecklist = manualChecklist + "☐ Add a booking form.\n  Keep the existing phone number below it.";
    assert.equal(await page.locator("#checklist").inputValue(), expectedChecklist);
    assert.ok((await page.locator("#brief").inputValue()).includes(multilineReply));
    const resolvedReply = page.getByText("Approved reply:", {exact:false});
    assert.equal(await resolvedReply.innerText(), "Approved reply: " + multilineReply);
    assert.match(await page.getByLabel("Question 1", {exact:true}).inputValue(), /gallery/);
    await page.locator("#copyAll").click();
    const multilineExport = await page.evaluate(async () => (await navigator.clipboard.readText()).replace(/\r\n/g, "\n"));
    assert.ok(multilineExport.includes("Deliverables checklist\n" + expectedChecklist + "\n\nQuestions for the client"));
    await page.reload();
    const currentMessage = "Build a menu page. Launch on 10 May.";
    for (const boundary of ["---------- Forwarded message ---------", "-----Original Message-----", "Begin forwarded message:"]) {
      const forwarded = [currentMessage, boundary, "Subject: Earlier proposal", "Build an online shop. Launch on 1 May."].join("\n");
      await requestInput.fill(forwarded);
      assert.equal(await requestInput.inputValue(), forwarded);
      assert.match(await page.locator("#forwardHint").innerText(), /remove earlier requests/);
    }
    await requestInput.fill(currentMessage);
    assert.equal(await page.locator("#forwardHint").textContent(), "");
    await page.getByRole("button", {name:"Review request"}).click();
    assert.equal(await page.locator("#checklist").inputValue(), "☐ Build a menu page");
    assert.match(await page.locator("#brief").inputValue(), /Launch date — Launch on 10 May/);
    const savedDraft = (await page.locator("#brief").inputValue()) + "\nKeep my estimate.";
    await page.locator("#brief").fill(savedDraft);
    const finalTask = "Build a booking form.";
    const oversized = currentMessage.padEnd(16000, " ") + finalTask;
    await page.evaluate(text => navigator.clipboard.writeText(text), oversized);
    await requestInput.focus();
    await page.keyboard.press("Control+a");
    await page.keyboard.press("Control+v");
    assert.equal((await requestInput.inputValue()).length, oversized.length, "Keep the complete paste for editing");
    assert.ok((await requestInput.inputValue()).endsWith(finalTask));
    assert.match(await page.locator("#requestStatus").textContent(), /16,000/);
    assert.equal(await page.locator("#review").isDisabled(), true);
    await page.locator("#copyAll").click();
    const priorDraft = await page.evaluate(() => navigator.clipboard.readText());
    assert.ok(priorDraft.includes("Keep my estimate."));
    assert.ok(!priorDraft.includes(finalTask));
    await requestInput.fill(finalTask);
    assert.equal(await page.locator("#review").isEnabled(), true);
    page.once("dialog", dialog => dialog.accept());
    await page.locator("#review").click();
    assert.equal(await page.locator("#checklist").inputValue(), "☐ Build a booking form");
    await page.reload();
    await page.getByRole("button", {name:"Review request"}).click();
    assert.ok(await page.locator("#request").evaluate(node => node === document.activeElement));
    await page.getByRole("button", {name:"Try café example"}).click();
    await page.getByRole("button", {name:"Review request"}).click();
    assert.match(await page.locator("#checklist").inputValue(), /café menu page/);
    await page.getByRole("button", {name:/Highlight source for Content ownership/}).click();
    assert.equal(await page.locator("mark").innerText(), "I’ll send the menu text by 10 January.");
    const brief = page.locator("#brief");
    await brief.fill((await brief.inputValue()) + "\nKeep my edit.");
    const launchDate = page.locator(".question").nth(1);
    assert.match(await launchDate.getByLabel("Question 2").inputValue(), /go live/);
    const editedLaunchDate = "Which date should the menu go live?\n\n1. Before the opening\n2. On opening day";
    await launchDate.getByLabel("Question 2").fill(editedLaunchDate);
    await launchDate.locator("summary").click();
    await launchDate.getByLabel("Client’s reply").fill("Publish the menu on 12 March.");
    await launchDate.getByRole("checkbox").check();
    const question = page.locator(".question").first();
    await question.locator("summary").click();
    await question.getByLabel("Client’s reply").fill("Keep ordering for phase two.");
    await question.getByRole("button", {name:"Approve reply"}).click();
    assert.match(await brief.inputValue(), /Keep my edit/);
    assert.match(await brief.inputValue(), /Keep ordering for phase two/);
    assert.doesNotMatch(await page.locator("#checklist").inputValue(), /ordering/i);
    const remainingDate = page.locator(".question").first();
    assert.equal(await remainingDate.getByLabel("Question 1").inputValue(), editedLaunchDate);
    await remainingDate.locator("summary").click();
    assert.equal(await remainingDate.getByLabel("Client’s reply").inputValue(), "Publish the menu on 12 March.");
    assert.equal(await remainingDate.getByRole("checkbox").isChecked(), true);
    assert.doesNotMatch(await brief.inputValue(), /Publish the menu on 12 March/);
    await page.getByLabel("Question 2", {exact:true}).fill("  \n  ");
    const nextQuestion = await page.getByLabel("Question 3", {exact:true}).inputValue();
    const expectedQuestions = "1. Which date should the menu go live?\n\n   1. Before the opening\n   2. On opening day\n2. " + nextQuestion;
    await page.locator("#copyAll").click();
    const editedExport = await page.evaluate(async () => (await navigator.clipboard.readText()).replace(/\r\n/g, "\n"));
    assert.match(editedExport, /Keep my edit/);
    assert.ok(editedExport.endsWith("Questions for the client\n" + expectedQuestions));
    await page.locator("#copyQs").click();
    const editedQuestions = await page.evaluate(async () => (await navigator.clipboard.readText()).replace(/\r\n/g, "\n"));
    assert.equal(editedQuestions, expectedQuestions);
    assert.doesNotMatch(editedQuestions, /Publish the menu on 12 March/);
    await page.setViewportSize({width:360, height:800});
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.locator("#request").fill("Add a booking page. Maybe add a blog and include a newsletter. We may launch in June. Content deadline is 6 July.");
    page.once("dialog", dialog => dialog.accept());
    await page.getByRole("button", {name:"Review request"}).click();
    assert.equal(await page.locator("#checklist").inputValue(), "☐ Add a booking page");
    assert.match(await brief.inputValue(), /Launch date — To be confirmed.*We may launch in June/);
    await page.getByRole("link", {name:"Edit brief and checklist"}).click();
    assert.ok(await brief.evaluate(node => node === document.activeElement));
    const taskDates = ["Build the artist gallery by 4 May", "create a booking form by 11 May."];
    await requestInput.fill(taskDates.join(" and "));
    page.once("dialog", dialog => dialog.accept());
    await page.locator("#review").click();
    const datedChecklist = "☐ Build the artist gallery by 4 May\n☐ create a booking form by 11 May";
    assert.equal(await page.locator("#checklist").inputValue(), datedChecklist);
    for (const clause of taskDates) {
      await page.getByRole("button", {name:"Highlight source for Launch scope: " + clause, exact:true}).click();
      assert.equal(await page.locator("#source mark").innerText(), clause);
    }
    await page.locator("#copyAll").click();
    const datedExport = await page.evaluate(async () => (await navigator.clipboard.readText()).replace(/\r\n/g, "\n"));
    assert.ok(datedExport.includes("Deliverables checklist\n" + datedChecklist + "\n"));
    assert.ok(datedExport.includes("Missing · Launch date — To be confirmed"));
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
    await page.locator("#request").fill("Add a booking page with a modern design. Our old launch date was 10 May. Launch on 20 May. Please confirm whether we need a blog.");
    page.once("dialog", dialog => dialog.accept());
    await page.getByRole("button", {name:"Review request"}).click();
    assert.equal(await page.locator("#checklist").inputValue(), "☐ Add a booking page");
    await page.getByRole("button", {name:/Highlight source for Design reference: with a modern design/}).click();
    assert.equal(await page.locator("mark").innerText(), "with a modern design.");
    await page.getByRole("button", {name:/Highlight source for Previous launch date/}).click();
    assert.equal(await page.locator("mark").innerText(), "Our old launch date was 10 May.");
    await page.locator("#copyAll").click();
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    assert.match(copied, /Launch date — Launch on 20 May/);
    assert.match(copied, /Unclear · Design reference — To be confirmed/);
    assert.doesNotMatch(copied, /What date should the project go live/);
    await page.locator("#request").fill("Build a gallery. Add a booking form. Include a contact page. Our budget is capped at INR 85,000.50.");
    page.once("dialog", dialog => dialog.accept());
    await page.getByRole("button", {name:"Review request"}).click();
    await page.getByRole("button", {name:/Highlight source for Project budget/}).click();
    assert.equal(await page.locator("mark").innerText(), "Our budget is capped at INR 85,000.50.");
    assert.equal((await page.locator("#checklist").inputValue()).split("\n").length, 3);
    await page.locator("#copyAll").click();
    assert.match(await page.evaluate(() => navigator.clipboard.readText()), /Project budget — Our budget is capped at INR 85,000\.50\./);
    // Fill the advertised limit exactly. The final task detects a truncated review or export.
    const workshops = Array.from({length:435}, (_, i) => "Add a booking form for workshop " + (i + 1) + ".");
    const longRequest = [...workshops, "Build a blog."].join("\n");
    assert.equal(longRequest.length, 16000);
    await page.reload();
    await page.locator("#request").fill(longRequest);
    assert.equal(await page.locator("#request").inputValue(), longRequest);
    await page.evaluate(() => {
      document.querySelector("#review").addEventListener("click", () => {
        performance.mark("limit-review-start");
        requestAnimationFrame(() => requestAnimationFrame(() => {
          performance.measure("limit-review-two-frames", "limit-review-start");
        }));
      }, {capture:true, once:true});
    });
    await page.locator("#request").press("Tab");
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => performance.getEntriesByName("limit-review-two-frames").length > 0);
    const duration = await page.evaluate(() => performance.getEntriesByName("limit-review-two-frames")[0].duration);
    console.log(`16,000 characters, 436 tasks, 360px viewport: ${Math.round(duration)} ms from click to second animation frame.`);
    const fullChecklist = (await page.locator("#checklist").inputValue()).split("\n");
    assert.equal(fullChecklist.length, 436);
    assert.equal(fullChecklist.at(-1), "☐ Build a blog");
    await page.keyboard.press("Tab"); // Edit brief and checklist
    await page.keyboard.press("Tab"); // First finding's source
    const firstSource = page.getByRole("button", {name:/Highlight source.*workshop 1\.$/});
    assert.ok(await firstSource.evaluate(node => node === document.activeElement));
    await page.keyboard.press("Enter");
    const mark = page.locator("#source mark");
    const position = await mark.evaluate(node => ({
      top: Math.round(node.getBoundingClientRect().top),
      bottom: Math.round(node.getBoundingClientRect().bottom),
      height: innerHeight,
      focused: node === document.activeElement
    }));
    assert.ok(position.top >= 0 && position.bottom <= position.height && position.focused, JSON.stringify(position));
    assert.equal(await mark.innerText(), "Add a booking form for workshop 1.");
    await page.keyboard.press("Tab");
    await page.keyboard.press("Enter");
    assert.ok(await firstSource.evaluate(node => node === document.activeElement));
    await page.getByRole("button", {name:"Highlight source for Launch scope: Build a blog."}).click();
    assert.equal(await mark.innerText(), "Build a blog.");
    assert.equal(await page.locator("#source").textContent(), longRequest);
    const originalDraft = (await brief.inputValue()) + "\nKeep the earlier estimate.";
    await brief.fill(originalDraft);
    const openQuestion = page.locator(".question").first();
    await openQuestion.locator("summary").click();
    await openQuestion.getByLabel("Client’s reply").fill("Pending launch reply.");
    await page.locator("#request").fill("Create a portfolio page.");
    assert.equal(await page.locator("#copyAll").innerText(), "Copy previous brief");
    assert.equal(await page.locator("#copyQs").innerText(), "Copy previous questions");
    page.once("dialog", dialog => dialog.dismiss());
    await page.locator("#review").click();
    assert.equal(await brief.inputValue(), originalDraft);
    assert.equal(await requestInput.inputValue(), "Create a portfolio page.");
    assert.equal(await page.locator("#source").textContent(), longRequest);
    assert.equal(await openQuestion.getByLabel("Client’s reply").inputValue(), "Pending launch reply.");
    await page.locator("#copyAll").click();
    const previousCopy = await page.evaluate(() => navigator.clipboard.readText());
    assert.match(previousCopy, /Keep the earlier estimate/);
    assert.ok(previousCopy.includes(fullChecklist.join("\n")) || previousCopy.includes(fullChecklist.join("\r\n")));
    assert.doesNotMatch(previousCopy, /portfolio page/);
    assert.doesNotMatch(previousCopy, /Pending launch reply/);
    await page.locator("#request").fill(longRequest);
    assert.equal(await page.locator("#copyAll").innerText(), "Copy full brief");
    await page.locator("#request").fill("Create a portfolio page.");
    page.once("dialog", dialog => dialog.accept());
    await page.locator("#review").click();
    assert.equal(await page.locator("#copyAll").innerText(), "Copy full brief");
    assert.match(await brief.inputValue(), /portfolio page/);
    assert.doesNotMatch(await brief.inputValue(), /Keep the earlier estimate/);
    await page.locator("#request").fill("Please build:\n- A services page\n- A quote request form\nOptional:\n- Add a testimonials page");
    page.once("dialog", dialog => dialog.accept());
    await page.locator("#review").click();
    assert.equal(await page.locator("#checklist").inputValue(), "☐ A services page\n☐ A quote request form");
    await page.getByRole("button", {name:"Highlight source for Launch scope: A quote request form"}).click();
    assert.equal(await page.locator("#source mark").innerText(), "A quote request form");
    const conference = "For launch we need a venue map and a speaker directory. We might add ticket sales later.";
    await page.locator("#request").fill(conference);
    page.once("dialog", dialog => dialog.accept());
    await page.locator("#review").click();
    assert.equal(await page.locator("#checklist").inputValue(), "☐ a venue map\n☐ a speaker directory");
    await page.getByRole("button", {name:/Highlight source for Launch scope: For launch/}).click();
    assert.equal(await page.locator("#source mark").innerText(), conference.split(".")[0] + ".");
    assert.match(await brief.inputValue(), /Launch date — To be confirmed/);
    const thread = ["Hi team,", "Build a gallery. Launch on 20 May.", "Thanks,", "Sam",
      "On Tuesday, Alex wrote:", "> Launch on 10 May. Add a booking form.", ">> Launch on 2 May.",
      "Please include a contact page."].join("\n");
    await page.locator("#request").fill(thread);
    page.once("dialog", dialog => dialog.accept());
    await page.locator("#review").click();
    assert.equal(await page.locator("#source").textContent(), thread);
    assert.equal(await page.locator("#quoteNote").isVisible(), true);
    assert.equal(await page.locator("#checklist").inputValue(), "☐ Build a gallery\n☐ include a contact page");
    await page.getByRole("button", {name:/Highlight source for Launch scope: Please include a contact page/}).click();
    assert.equal(await page.locator("#source mark").innerText(), "Please include a contact page.");
    await page.locator("#copyAll").click();
    const emailBrief = await page.evaluate(() => navigator.clipboard.readText());
    assert.match(emailBrief, /Launch date — Launch on 20 May/);
    assert.doesNotMatch(emailBrief, /10 May|2 May|booking form|Which launch date/);

    await page.locator("#request").fill("Build a gallery. Launch on 8 March. The client will supply the images.");
    page.once("dialog", dialog => dialog.accept());
    await page.locator("#review").click();
    const finalQuestion = page.getByLabel("Question 1", {exact:true});
    assert.equal(await page.locator("#quoteNote").isVisible(), false);
    const signoff = await finalQuestion.inputValue();
    assert.match(signoff, /approve the work/);
    await finalQuestion.fill("   ");
    const emptyCopyDisabled = await page.locator("#copyQs").isDisabled();
    await page.locator("#copyAll").click();
    const pendingBrief = await page.evaluate(() => navigator.clipboard.readText());
    await finalQuestion.fill(signoff);
    assert.equal(await page.locator("#copyQs").isEnabled(), true);
    await page.locator(".question summary").click();
    await page.getByLabel("Client’s reply").fill("The owner will sign off after checking the gallery.");
    await page.getByRole("button", {name:"Approve reply"}).press("Enter");
    assert.deepEqual({
      emptyCopyDisabled,
      pendingDecisionPreserved: /Sign-off — To be confirmed/.test(pendingBrief),
      markedAsClosedWhilePending: pendingBrief.endsWith("None open."),
      focusAfterApproval: await page.evaluate(() => document.activeElement.id)
    }, {
      emptyCopyDisabled:true, pendingDecisionPreserved:true,
      markedAsClosedWhilePending:false, focusAfterApproval:"copyAll"
    });
    assert.equal(await page.locator("#copyQs").isDisabled(), true);
    await page.keyboard.press("Enter");
    const completedBrief = await page.evaluate(() => navigator.clipboard.readText());
    assert.match(completedBrief, /The owner will sign off after checking the gallery/);
    assert.ok(completedBrief.endsWith("None open."));

    await page.locator("#request").fill("Build a gallery. I can send the photos.");
    page.once("dialog", dialog => dialog.accept());
    await page.locator("#review").click();
    assert.match(await brief.inputValue(), /Content ownership — To be confirmed.*I can send the photos/);
    await page.locator("#copyQs").click();
    assert.match(await page.evaluate(() => navigator.clipboard.readText()), /Who will supply the project content/);
    // A browser may deny asynchronous writes and still support the older copy command.
    const readClipboard = () => page.evaluate(async () => (await navigator.clipboard.readText()).replace(/\r\n/g, "\n"));
    const questionsToCopy = await readClipboard();
    await page.evaluate(() => {
      navigator.clipboard.writeText = async () => { throw new DOMException("Denied", "NotAllowedError"); };
    });
    await page.locator("#copyAll").click();
    const fullBrief = await readClipboard();
    assert.equal(await page.locator("#notice").textContent(), "Copied to clipboard.");
    assert.ok(fullBrief.startsWith(await brief.inputValue()));
    assert.ok(fullBrief.endsWith(questionsToCopy));

    // A user can finish the copy even when both automatic routes are unavailable.
    await page.evaluate(() => { document.execCommand = undefined; });
    await page.locator("#copyQs").click();
    const selected = page.getByRole("textbox", {name:"Text ready to copy"});
    assert.equal(await selected.count(), 1, "Expose the selected question text for manual copy");
    assert.equal(await selected.inputValue(), questionsToCopy);
    assert.equal(await selected.evaluate(box => document.activeElement === box &&
      box.selectionStart === 0 && box.selectionEnd === box.value.length), true);
    await page.keyboard.press("Control+c");
    assert.equal(await readClipboard(), questionsToCopy);
    await page.evaluate(() => { document.execCommand = () => { throw new DOMException("Denied", "NotAllowedError"); }; });
    await page.locator("#copyAll").click();
    assert.equal(await selected.inputValue(), fullBrief);
    assert.match(await page.locator("#notice").textContent(), /Choose Copy/);
    await page.keyboard.press("Escape");
    assert.equal(await selected.count(), 0);
    assert.equal(await page.evaluate(() => document.activeElement.id), "copyAll");
    assert.equal(await page.locator("#notice").textContent(), "");
    assert.equal(await readClipboard(), questionsToCopy);
    await page.locator("#copyAll").click();
    await brief.focus();
    assert.equal(await selected.count(), 0);
    assert.equal(await page.locator("#notice").textContent(), "");
    await page.reload();
    await page.getByRole("button", {name:"Try final-round example"}).click();
    await page.locator("#review").click();
    assert.equal(await page.locator("#checklist").inputValue(), "");
    assert.ok(await page.getByRole("heading", {name:"Try the three improvements"}).isVisible());
    await page.getByRole("link", {name:"Resolve the condition"}).click();
    assert.equal(await page.evaluate(() => document.activeElement.id), "conditionalHeading");
    assert.equal(await page.locator("#conditions fieldset").count(), 1);
    await page.getByRole("button", {name:"Otherwise: use an email link"}).click();
    assert.equal(await page.locator("#checklist").inputValue(), "☐ use an email link");
    assert.match(await page.locator("#guideConditionResult").textContent(), /use an email link/);
    await page.getByRole("button", {name:"Correct the source"}).click();
    assert.equal(await page.evaluate(() => document.activeElement.id), "source");
    const selectedPhrase = "browse the stall map";
    await page.locator("#source").evaluate((source, phrase) => {
      const range = document.createRange();
      const offset = source.textContent.indexOf(phrase);
      range.setStart(source.firstChild, offset);
      range.setEnd(source.firstChild, offset + phrase.length);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
    }, selectedPhrase);
    await page.getByRole("button", {name:"Use selected text"}).click();
    assert.equal(await page.locator("#correctionQuote").textContent(), selectedPhrase);
    await page.getByLabel("Classify the selected text").selectOption("deliverable");
    await page.getByRole("button", {name:"Save finding"}).click();
    assert.equal(await page.locator("#source mark").textContent(), selectedPhrase);
    assert.equal(await page.locator("#checklist").inputValue(), "☐ use an email link\n☐ browse the stall map");
    assert.match(await page.locator("#guideSourceResult").textContent(), /launch checklist/);
    const manualBrief = "\nAccessibility review agreed separately.";
    await brief.fill((await brief.inputValue()) + manualBrief);
    await page.getByRole("button", {name:"Preview a date change"}).click();
    const dateAnswer = page.locator("details[open]").getByLabel("Client’s reply");
    await dateAnswer.fill("Launch on 11 March.");
    assert.match(await page.locator(".reply-preview:visible").textContent(), /Launch date conflict: 8 March → 11 March/);
    assert.match(await brief.inputValue(), /Launch on 8 March/);
    await page.locator("details[open]").getByRole("button", {name:"Approve reply"}).click();
    assert.match(await brief.inputValue(), /Client decision: Launch date — Launch on 11 March/);
    assert.doesNotMatch(await brief.inputValue(), /Launch on 8 March/);
    await brief.fill((await brief.inputValue()) + "\nKeep the separate migration estimate.");
    await page.getByRole("button", {name:"Go to undo"}).click();
    assert.equal(await page.evaluate(() => document.activeElement.id), "undoReply");
    await page.getByRole("button", {name:"Undo last reply"}).click();
    assert.match(await brief.inputValue(), /Launch on 8 March/);
    assert.doesNotMatch(await brief.inputValue(), /Launch on 11 March/);
    assert.ok((await brief.inputValue()).endsWith(manualBrief + "\nKeep the separate migration estimate."));
    assert.equal(await dateAnswer.inputValue(), "Launch on 11 March.");
    assert.equal(await page.locator("#guideReplyResult").textContent(), "Original date restored.");
    console.log("Passed all three final-round judge workflows.");
    assert.deepEqual(errors, []);
    if (localFile) {
      assert.deepEqual(remoteRequests, []);
      console.log("Local file workflow passed offline with no HTTP or HTTPS requests.");
    }
    console.log("Passed café workflow, clipboard, mobile navigation, tentative scope, and conflicting-date resolution.");
  } finally {
    await browser.close();
  }
}
check().catch(error => { console.error(error); process.exitCode = 1; });
