# BriefReady

[Open the live BriefReady project](https://bhangaledhruv7-source.github.io/BriefReady/) · [Read the Round 2 project PDF](BriefReady_Round_2.pdf)

The live demo serves the tested Round 2 release. To run the same app offline, open `dist/index.html` from this checkout.

BriefReady helps freelancers review one English-language web project request before quoting. Open `dist/index.html` directly in a browser, paste a request, and choose **Review request**. **Try café example** fills the input with the proposal’s demonstration case.

To review a downloaded source ZIP offline, extract the whole archive and open `dist/index.html` from the extracted folder. The stylesheet and both scripts load from that folder. No install or local server is needed to use the product.

The review limit is 16,000 characters. The Round 2 release keeps a longer paste editable so you can choose what to trim. An existing draft stays available to copy while you shorten the next request.

## Using the review

The original request sits beside findings grouped as Confirmed, Unclear and Missing. **Highlight source** moves focus to the exact passage in the reviewed message. Press Tab and activate **Return to finding** to resume at the same finding. Confirmed deliverables populate the checklist. Open decisions appear in the brief as “To be confirmed.”

For the organiser’s example, “Build a modern website quickly”, the candidate confirms the project type, quotes “modern” and “quickly” as unclear, and marks launch scope as missing. The copied brief keeps those labels. The checklist stays open until a deliverable is confirmed.

Edit the brief, checklist or questions directly. Copy the full brief or up to three prioritised questions. A client reply attaches to its selected question. The user approves it and explicitly chooses whether it adds a launch deliverable. Refreshing clears the draft.

The shortlist gives different open decisions a turn before showing a second question about the same topic. When you approve a reply, the next question on that topic can move into the shortlist.

For a plain-text email reply with an English “On … wrote:” header, the Round 2 release keeps subsequent lines beginning with `>` visible in the original message and leaves them out of the brief. It still reviews unquoted inline replies. For other thread formats, paste the current request on its own.

If the browser blocks automatic copying, the Round 2 release selects the requested text beside the copy button. Use the browser’s Copy command or press Ctrl+C or Command+C.

If you change the pasted message, the copy buttons identify the previous review. You can still copy your edited draft. Choose **Review request** and confirm to replace it with a review of the changed message.

## Implementation and changes from Round 1

The static site uses HTML, CSS and vanilla JavaScript. `dist/review.js` records clause offsets, recognises a limited set of English project phrases and prioritises questions. `dist/app.js` renders the original text as text nodes, manages user edits and performs explicit clipboard actions. Analysis runs in browser memory. The site sends no requests for analysis and has no accounts, storage, runtime dependencies or external APIs.

Round 1 proposed compromise.js. The prototype uses handwritten rules alone so the complete review can run from a downloaded copy. Broad English coverage is still a limitation. A clause can contain both a firm request and a vague modifier, and unknown phrasing can leave a valid task unresolved. Check the source and edit the draft before sharing.

The three named Round 1 demonstrations work in the candidate. **Trace a decision** highlights the café’s menu-text deadline. **Protect the checklist** adds “Add ordering” and keeps the tentative and excluded variants off the checklist. **Close one question** records the client’s phase-two reply while keeping the launch date open and the freelancer’s unrelated edits intact.

The proposal also placed manual finding creation in the first build. Round 2 lets the freelancer edit the brief, checklist and questions. Selecting a missed phrase and changing its finding is deferred to Round 3. The six synthetic requests cover development regressions. The proposed independent 12-request evaluation and four-person usability trial remain pending.

## Verification

The 8 December release passed 25 rule tests. Explicit exclusions, approval conditions and withdrawals that repeat the feature name stay off the checklist in the tested cases. A pronoun-only correction such as “Actually, skip it” can still leave an earlier feature in scope.

“I can send the photos” leaves content delivery open and generates a supplier question. “The client will supply the images” records a commitment and links it to the client's wording.

In the Round 2 release, “For launch we need a venue map and a speaker directory” produces two checklist items. Both trace to the client's wording, and the launch date stays open.

Run `node tests/coverage-audit.cjs` to see missed and excluded checklist phrases for six synthetic development requests. The audit counts phrase matches and prints each checklist for inspection. Independent accuracy and user outcomes require separate evaluation.

A request such as “Our budget is capped at INR 85,000.50” keeps its exact amount and currency in the brief and source highlight. The checklist still contains only deliverables. A budget described as conditional remains a client question.

Automated rule checks cover the café example and additional client wording. “Maybe add a blog and include a newsletter” leaves both items open. “Launch on 8 March. Launch on 11 March.” produces one question quoting both dates. When a client explicitly identifies a previous launch date and gives a distinct current one, the review preserves the previous date as background and records the current date in the brief.

Run `node --test tests/review.test.cjs` for the rule checks. With Playwright and Chromium installed, run `node tests/browser.cjs` for the end-to-end check. Set `BROWSER_PATH` to use a local Chromium-based browser, or `REVIEW_URL` to exercise a hosted deployment. Automated checks are distinct from the planned independent labelling and user trials.

For a local file, the browser check disables networking before opening the page and checks for HTTP or HTTPS requests throughout the workflow. The candidate passed from a fresh extraction of its Git source archive, including source highlighting, client approval, editing and copying.

## Three proposed Round 3 improvements

| Proposed improvement | What the Round 2 candidate does today | How a judge could verify the Round 3 addition |
| --- | --- | --- |
| Correct a finding at its source | “Visitors should be able to browse the stall map” appears under Unclear. A freelancer can highlight the quote and edit the draft manually. | Select “browse the stall map” in the original request and mark it as a confirmed deliverable. Check that the brief and checklist update and the finding points back to those exact words. |
| Resolve conditional scope | “If sponsors approve, add a booking form. Otherwise use an email link.” leaves both clauses open and the checklist empty. | Inspect the two alternatives as one decision. Choose the email link and verify that it is the only option added to the launch checklist. |
| Preview and undo a client reply | Approving a reply updates the brief immediately. A checkbox lets the freelancer include it in the checklist. | With 8 March already confirmed, enter a reply proposing 11 March. See the date conflict and proposed edits before approval. Approve, then undo and verify that 8 March returns and an unrelated manual edit survives. |

## Attribution

Team fumblers brought its Round 1 plan and café scenario into the build. Its planning declaration credits ChatGPT and Claude. Codex generated the initial interface, review rules, automated checks and project PDF from that handover. On the local review branch, Codex also implemented the subsequent rule and interface fixes, wrote and ran regressions, and updated the documentation. The development audit uses synthetic requests and expected phrases.

GitHub hosts the public source, and GitHub Pages serves the site. The review runs entirely in the browser. Node.js runs the rule tests. Playwright controls Microsoft Edge for workflow checks. ReportLab generated the PDF, pypdf assembled the updated pages, and Poppler rendered them for visual inspection.

The repository history starts with commit `7a8a466`, recorded on 6 December 2026 at 1:20 AM IST. The team’s Round 1 roles are listed on PDF page 3. Each member’s actual Round 2 contribution and any first-hand user feedback still need team confirmation.
