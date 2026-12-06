# BriefReady

[Open the live BriefReady project](https://bhangaledhruv7-source.github.io/BriefReady/) · [Read the Round 2 project PDF](BriefReady_Round_2.pdf)

BriefReady helps freelancers review one English-language web project request before quoting. Open `dist/index.html` directly in a browser, paste a request, and choose **Review request**. **Try café example** fills the input with the proposal’s demonstration case.

## Using the review

The original request sits beside findings grouped as Confirmed, Unclear and Missing. Highlight source selects the exact passage in the reviewed message. Confirmed deliverables populate the checklist. Open decisions appear in the brief as “To be confirmed.”

Edit the brief, checklist or questions directly. Copy the full brief or up to three prioritised questions. A client reply attaches to its selected question. The user approves it and explicitly chooses whether it adds a launch deliverable. Refreshing clears the draft.

## Implementation and changes from Round 1

The static site uses HTML, CSS and vanilla JavaScript. `dist/review.js` records clause offsets, recognises a limited set of English project phrases and prioritises questions. `dist/app.js` renders the original text as text nodes, manages user edits and performs explicit clipboard actions. Analysis runs in browser memory. The site sends no requests for analysis and has no accounts, storage, runtime dependencies or external APIs.

Round 1 proposed compromise.js. The prototype uses handwritten rules alone so the complete review can run from a downloaded copy. Broad English coverage is still a limitation. A clause can contain both a firm request and a vague modifier, and unknown phrasing can leave a valid task unresolved. Check the source and edit the draft before sharing.

## Verification

Twelve automated rule checks cover the café example and additional client wording. For example, “Maybe add a blog and include a newsletter” leaves both items open. “Launch on 8 March. Launch on 11 March.” produces one question quoting both dates. Approving the answer updates that decision and leaves other open questions available.

Run `node --test tests/review.test.cjs` for the rule checks. With Playwright and Chromium installed, run `node tests/browser.cjs` for the end-to-end check. Set `BROWSER_PATH` to use a local Chromium-based browser, or `REVIEW_URL` to exercise a hosted deployment. Automated checks are distinct from the planned independent labelling and user trials.

## Three proposed Round 3 improvements

1. Let the user select a missed phrase, create or correct its finding, and update the brief and checklist while retaining the exact evidence.
2. Handle scope alternatives and conditional dependencies within one sentence. Show the alternatives for a client decision and add only the approved choice to launch.
3. Preview a client reply’s changes to the linked field and checklist, flag conflicts with earlier decisions, and allow an approved change to be undone without losing other edits.

## Attribution

Team fumblers proposed the product and café scenario in Round 1. The team’s planning declaration credits ChatGPT and Claude. Codex generated the initial Round 2 interface, rules, automated checks and submission draft from the team’s handover and organiser instructions. Node.js runs the rule tests. Playwright and a Chromium-based browser are used for interface verification. The submission PDF was prepared with ReportLab. Individual build contributions and user trial outcomes must be recorded from the team’s actual work.
