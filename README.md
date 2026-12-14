# BriefReady

[Open the live BriefReady project](https://bhangaledhruv7-source.github.io/BriefReady/) · [Read the final Round 3 report](BriefReady_Round_3.pdf) · [Read the Round 2 project PDF](BriefReady_Round_2.pdf)

## Round 3 judge walkthrough

**Offline review.** Extract the complete ZIP and open `dist/index.html` in a browser. Keep `app.js`, `review.js` and `briefready.css` beside it. Choose **Try final-round example**, then press Enter to select the map phrase. The app works without a server. Copy your brief or save a PDF before refreshing or closing the tab.

**Try a wording change first.** In Scope preview, switch from **Maybe** to **Add** to **Skip**. Watch the blog enter and leave the checklist. Select the launch date to see why it belongs in the brief. Paste your own request to use the same preview locally. It shows up to six phrases and four tasks for messages up to 1,500 characters. The full review accepts 16,000.

[Start the three-step walkthrough](https://bhangaledhruv7-source.github.io/BriefReady/?demo=round3) or open `dist/index.html` offline and choose **Try final-round example**. If you already have a draft, use **Final-round example in a new tab** to keep your edits. No account, installation or server is needed.

1. **Correct the source.** Choose **Select map phrase**, or select “browse the stall map” in Reviewed source and click **Use selected text**. Choose **Confirmed launch deliverable** and **Save finding**. Check that the highlighted text appears in both the brief and checklist.
2. **Decide what ships.** Under **Conditional scope decisions**, choose **Otherwise: use an email link**. The booking form stays out of the checklist. Choose **Reopen decision** to return both options to the open decisions section. The map stays on the checklist. Choose the email link again to continue.
3. **Preview and undo.** Add your own note to the brief. Choose **Review date** or **Record a launch date change** and preview “Launch on 11 March.” The brief still says 8 March. Choose **Approve reply**, then **Undo last reply**. The original date and your note remain, and the reply returns to draft.

### Try all three steps without the guide

In a fresh [workspace](https://bhangaledhruv7-source.github.io/BriefReady/), open **Test a client scenario**, choose **Venue directory**, then **Review request**. You can also paste or edit the request yourself.

> Build a directory. Visitors can explore the venue. If funding clears, add a booking form. Otherwise use a contact link. Launch on 9 August.

1. The directory starts as the only checklist item. Select “explore the venue” in **Reviewed source**, choose **Use selected text**, select **Confirmed launch deliverable** and save.
2. Choose the contact link, reopen the decision and choose the link again. The checklist should now contain the directory, venue exploration and contact link.
3. Add “Keep the venue logo.” to the brief. Choose **Record a launch date change** and enter “Launch on 12 August.” Check that the preview shows 9 August changing to 12 August. Approve and undo. The brief should show 9 August again, with the logo note and all three tasks intact.

### Compare the first draft with your decisions

After approving the new date, choose **See changes** in the guide. Compare 8 March with 11 March, then choose **Undo date change**. Both dates disappear from the comparison because the current date matches the first draft again. Your own note, the map and the selected fallback remain.

Use **Compare drafts** under Project brief for any request. It compares the initial generated brief and checklist with your current edits, line by line. It counts repeated lines separately and ignores blank lines and reordering. The comparison is private to this tab and stays out of the client copy and PDF.

### Check a task that the client never requested

After the walkthrough, add “☐ Custom analytics” on its own line in the checklist. Select **Check task sources**. The map links to the words you corrected, the email link shows the selected fallback, and analytics has no match. Expand **Source correction** and choose **Show in request**, then **Return to task**. Change the fallback to the booking form and check that its source replaces the email option.

The comparison uses exact checklist wording, including the checkbox. It also links tasks added through approved replies and follow-ups. Duplicate lines and unmatched text need manual review. A match does not establish client consent. These review notes stay out of the client PDF.

### Check for omitted work

Delete the map line from the checklist after the guided review. Open **1 task missing or reworded** and choose **Restore task**. The original wording comes back and the other entries stay intact. If you deliberately reworded a task, compare it before restoring to avoid adding it twice.

### Try a new request

Paste “Build a contact page. Add a blog. Only if funded.” and review it. The checklist should contain only the contact page. The blog stays open for clarification. Under **Compare a new client message with this checklist**, try “Add a contact page and a gallery.” Only the gallery should be available for approval. **Print / Save PDF** includes the editable brief, checklist and shortlisted questions. The decision history stays in this tab.

## Run locally

BriefReady helps freelancers review one English-language web project request before quoting. Open `dist/index.html` directly in a browser, paste a request, and choose **Review request**. **Try café example** fills the input with the proposal’s demonstration case.

To review a downloaded source ZIP offline, extract the whole archive and open `dist/index.html` from the extracted folder. The stylesheet and both scripts load from that folder. No install or local server is needed to use the product.

The review limit is 16,000 characters. BriefReady keeps a longer paste editable so you can choose what to trim. An existing draft stays available to copy while you shorten the next request.

## Using the review

The original request sits beside findings grouped as Confirmed, Unclear and Missing. **Highlight source** moves focus to the exact passage in the reviewed message. Press Tab and activate **Return to finding** to resume at the same finding. Confirmed deliverables populate the checklist. Open decisions appear in the brief as “To be confirmed.”

For the organiser’s example, “Build a modern website quickly”, the candidate confirms the project type, quotes “modern” and “quickly” as unclear, and marks launch scope as missing. The copied brief keeps those labels. The checklist stays open until a deliverable is confirmed.

Edit the brief, checklist or questions directly. Copy the full brief or up to three prioritised questions. A client reply attaches to its selected question. The user approves it and explicitly chooses whether it adds a launch deliverable. Refreshing clears the draft.

The shortlist gives different open decisions a turn before showing a second question about the same topic. When you approve a reply, the next question on that topic can move into the shortlist.

For a plain-text email reply with an English “On … wrote:” header, BriefReady keeps subsequent lines beginning with `>` visible in the original message and leaves them out of the brief. It still reviews unquoted inline replies. For other thread formats, paste the current request on its own.

If the browser blocks automatic copying, BriefReady selects the requested text beside the copy button. Use the browser’s Copy command or press Ctrl+C or Command+C.

If you change the pasted message, the copy buttons identify the previous review. You can still copy your edited draft. Choose **Review request** and confirm to replace it with a review of the changed message.

## Implementation and changes from Round 1

The static site uses HTML, CSS and vanilla JavaScript. `dist/review.js` records clause offsets, recognises a limited set of English project phrases and prioritises questions. `dist/app.js` renders the original text as text nodes, manages user edits and performs explicit clipboard actions. Analysis runs in browser memory. The site sends no requests for analysis and has no accounts, storage, runtime dependencies or external APIs.

Round 1 proposed compromise.js. The prototype uses handwritten rules alone so the complete review can run from a downloaded copy. Broad English coverage is still a limitation. A clause can contain both a firm request and a vague modifier, and unknown phrasing can leave a valid task unresolved. Check the source and edit the draft before sharing.

The three named Round 1 demonstrations work in the candidate. **Trace a decision** highlights the café’s menu-text deadline. **Protect the checklist** adds “Add ordering” and keeps the tentative and excluded variants off the checklist. **Close one question** records the client’s phase-two reply while keeping the launch date open and the freelancer’s unrelated edits intact.

The proposal also placed manual finding creation in the first build. Round 2 lets the freelancer edit the brief, checklist and questions. Round 3 added the ability to select a missed phrase or reclassify a finding. The six synthetic requests cover development regressions. The proposed independent 12-request evaluation and four-person usability trial remain pending.

## Verification

The local Round 3 build passed **35 Node tests**. Two parameterized tests include 60 synthetic follow-ups and 160 variations of conditions stated after a request. The separate six-request audit found all nine labelled deliverable phrases and no labelled exclusions. These results measure development examples. Independent accuracy and usability studies are pending.

The offline Edge suite checks the guided example at 360 px, follow-up approval and PDF generation at 375 px, keyboard navigation, repeated phrases, ambiguous edits and undo. The tests also cover an immediate withdrawal such as “Build a gallery. Actually, skip it.”

**Limits.** The reviewer handles explicit adjacent and inline English branches using “if” with “otherwise”, “else” or “if not,”. When a client lists multiple consecutive fallbacks, the reviewer quotes the whole passage and asks which fallback to use. Questions and identical alternatives stay open for clarification. Nested conditions, ambiguous references and paraphrases need manual review. Checklist comparisons use wording. Undo applies only to the latest approval and stops if the affected text cannot be identified safely.

“I can send the photos” leaves content delivery open and generates a supplier question. “The client will supply the images” records a commitment and links it to the client's wording.

“For launch we need a venue map and a speaker directory” produces two checklist items. Both trace to the client's wording, and the launch date stays open.

Run `node tests/coverage-audit.cjs` to see missed and excluded checklist phrases for six synthetic development requests. The audit counts phrase matches and prints each checklist for inspection. Independent accuracy and user outcomes require separate evaluation.

A request such as “Our budget is capped at INR 85,000.50” keeps its exact amount and currency in the brief and source highlight. The checklist still contains only deliverables. A budget described as conditional remains a client question.

Automated rule checks cover the café example and additional client wording. “Maybe add a blog and include a newsletter” leaves both items open. “Launch on 8 March. Launch on 11 March.” produces one question quoting both dates. When a client explicitly identifies a previous launch date and gives a distinct current one, the review preserves the previous date as background and records the current date in the brief.

Run `node --test tests/review.test.cjs` for the rule checks. With Playwright and Chromium installed, run `node tests/browser.cjs` for the end-to-end check. Set `BROWSER_PATH` to use a local Chromium-based browser, or `REVIEW_URL` to exercise a hosted deployment. Automated checks are distinct from the planned independent labelling and user trials.

For a local file, the browser check disables networking before opening the page and checks for HTTP or HTTPS requests throughout the workflow. The candidate passed from a fresh extraction of its Git source archive, including source highlighting, client approval, editing and copying.

## Attribution

Team fumblers brought its Round 1 plan and café scenario into the build. Its planning declaration credits ChatGPT and Claude. Codex generated the initial interface, review rules, automated checks and project PDF from that handover. On the local review branch, Codex also implemented the subsequent rule and interface fixes, wrote and ran regressions, and updated the documentation. The development audit uses synthetic requests and expected phrases.

GitHub hosts the public source, and GitHub Pages serves the site. The review runs entirely in the browser. Node.js runs the rule tests. Playwright controls Microsoft Edge for workflow checks. ReportLab generated the PDF, pypdf assembled the updated pages, and Poppler rendered them for visual inspection.

The repository history starts with commit `7a8a466`, recorded on 6 December 2026 at 1:20 AM IST. Page 3 of the [Round 2 report](BriefReady_Round_2.pdf) lists planned Round 1 roles. These are planning records. Individual contributions and first-hand feedback still need team confirmation.

For Round 3, Codex implemented and tested the changes and drafted the final report. PyMuPDF was used to update the walkthrough, render pages and check links. Team members should confirm their individual contributions in their own words.
