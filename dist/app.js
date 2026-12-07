"use strict";
const el = id => document.getElementById(id);
const requestLimit = 16000;
const sample = "We need a café menu page with a PDF download. Use our existing logo. I’ll send the menu text by 10 January. Maybe add online ordering. Make it modern and launch ASAP.";
let snapshot = "";
let analysis;
let timer;

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}
function notify(message) {
  el("notice").textContent = message;
  clearTimeout(timer);
  timer = setTimeout(() => { el("notice").textContent = ""; }, 6000);
}
function showSource(finding) {
  const source = el("source");
  const mark = element("mark", snapshot.slice(finding.start, finding.end));
  mark.tabIndex = -1;
  source.replaceChildren(snapshot.slice(0, finding.start), mark, snapshot.slice(finding.end));
  const back = el("returnFinding");
  back.hidden = false;
  back.onclick = () => el("source-for-" + finding.id).focus();
  mark.focus({preventScroll: true});
  mark.scrollIntoView({block: "start"});
}
function drawFindings() {
  const list = el("findings");
  list.replaceChildren();
  el("total").textContent = analysis.findings.length + " findings";
  const groups = ["Confirmed","Unclear","Missing"];
  if (analysis.findings.some(f => f.reply)) groups.push("Resolved by client");
  for (const status of groups) {
    const group = analysis.findings.filter(f => (f.reply ? "Resolved by client" : f.status) === status);
    list.append(element("h3", status + " (" + group.length + ")", "group-title"));
    if (!group.length) list.append(element("p", "None identified.", "note"));
    for (const f of group) {
      const row = element("div", undefined, "finding");
      row.append(element("strong", f.label));
      if (f.quote) {
        row.append(element("p", "“" + f.quote + "”", "quote"));
        const button = element("button", "Highlight source", "link");
        button.id = "source-for-" + f.id;
        button.setAttribute("aria-label", "Highlight source for " + f.label + ": " + f.quote);
        button.onclick = () => showSource(f);
        row.append(button);
      } else if (!f.reply) row.append(element("p", "To be confirmed", "note"));
      if (f.linkedQuestion) row.append(element("p", "Linked question: " + f.linkedQuestion, "note"));
      if (f.reply) row.append(element("p", "Approved reply: " + f.reply, "quote"));
      list.append(row);
    }
  }
}
function activeQuestions() {
  const firstByField = [];
  const followups = [];
  const seenFields = new Set();
  for (const question of analysis.questions) {
    if (question.closed) continue;
    const field = analysis.findings[question.id - 1].field;
    if (seenFields.has(field)) followups.push(question);
    else firstByField.push(question);
    seenFields.add(field);
  }
  return [...firstByField, ...followups].slice(0, 3);
}
function unresolvedLine(f) {
  return f.status + " · " + f.label + " — To be confirmed" + (f.quote ? " (“" + f.quote + "”)" : "");
}
function listItemText(marker, text) {
  const indent = " ".repeat(marker.length);
  return marker + text.replace(/\n(?=[^\n])/g, "\n" + indent);
}
function approve(question, answer, include) {
  const reply = answer.value.trim();
  if (!reply) { answer.focus(); notify("Enter the client’s reply before approving it."); return; }
  const ids = question.relatedIds || [question.id];
  const resolved = analysis.findings.filter(finding => ids.includes(finding.id));
  question.closed = true;
  const label = question.relatedIds ? "Launch date" : resolved[0].label;
  const linkedQuestion = question.text.trim();
  const decision = ["Client decision: " + label + " — " + reply];
  if (linkedQuestion) decision.push("Linked question: " + linkedQuestion);
  const lines = el("brief").value.split("\n");
  for (const f of resolved) {
    f.reply = reply;
    f.linkedQuestion = linkedQuestion;
    const position = lines.indexOf(unresolvedLine(f));
    if (position >= 0) lines.splice(position, 1);
  }
  const openHeading = lines.indexOf("Open decisions");
  if (openHeading >= 0) lines.splice(openHeading, 0, ...decision, "");
  else lines.push(...decision);
  el("brief").value = lines.join("\n");
  if (include.checked) {
    const checklist = el("checklist");
    const needsNewline = checklist.value.length > 0 && !checklist.value.endsWith("\n");
    const checklistItem = listItemText("☐ ", reply);
    checklist.value += (needsNewline ? "\n" : "") + checklistItem;
  }
  drawFindings();
  drawQuestions();
  const nextAction = el("copyQs").disabled ? el("copyAll") : el("copyQs");
  nextAction.focus();
  notify("Reply approved and added to the brief.");
}
function drawQuestions() {
  const list = el("questions");
  list.replaceChildren();
  const open = activeQuestions();
  updateQuestionCopyButton();
  if (!open.length) list.append(element("p", "All suggested questions have been answered."));
  for (const [index,q] of open.entries()) {
    const row = element("div", undefined, "question");
    const input = element("textarea");
    input.id = "question-" + q.id;
    input.rows = 2;
    input.value = q.text;
    input.oninput = () => {
      q.text = input.value;
      updateQuestionCopyButton();
    };
    const label = element("label", "Question " + (index + 1));
    label.htmlFor = input.id;
    const details = element("details");
    const answer = element("textarea");
    answer.id = "answer-" + q.id;
    answer.rows = 2;
    answer.value = q.draft || "";
    answer.oninput = () => { q.draft = answer.value; };
    const replyLabel = element("label","Client’s reply");
    replyLabel.htmlFor = answer.id;
    const check = element("input");
    check.type = "checkbox";
    check.checked = Boolean(q.include);
    check.onchange = () => { q.include = check.checked; };
    check.style.width = "auto";
    const include = element("label");
    include.append(check, " Add this reply as a launch checklist item");
    const approveButton = element("button","Approve reply","secondary");
    approveButton.onclick = () => approve(q,answer,check);
    details.append(element("summary","Add client reply"),replyLabel,answer,include,approveButton);
    row.append(label,input,details);
    list.append(row);
  }
}
function runReview() {
  const raw = el("request").value;
  if (raw.length > requestLimit) { updateRequestState(); el("request").focus(); return; }
  if (!raw.trim()) { notify("Paste a client request first."); el("request").focus(); return; }
  if (analysis && raw === snapshot) { el("review-heading").focus(); notify("Review is up to date."); return; }
  if (analysis && !window.confirm("Replace the current review, including edits and replies, with a new draft?")) return;
  snapshot = raw;
  analysis = BriefReady.review(raw);
  updateRequestState();
  el("source").textContent = raw;
  el("quoteNote").hidden = !analysis.hasQuotedHistory;
  el("returnFinding").hidden = true;
  el("output").hidden = false;
  el("jumpBrief").hidden = false;
  el("sourceBox").hidden = false;
  drawFindings();
  const confirmed = analysis.findings.filter(f => f.status === "Confirmed");
  const unresolved = analysis.findings.filter(f => f.status !== "Confirmed");
  el("brief").value = ["Confirmed details", ...confirmed.map(f => f.label + " — " + f.quote), ...(confirmed.length ? [] : ["No confirmed details identified."]), "", "Open decisions", ...unresolved.map(unresolvedLine)].join("\n");
  el("checklist").value = analysis.items.map(item => "☐ " + item).join("\n");
  el("checklist").placeholder = "No launch deliverables confirmed yet.";
  drawQuestions();
  el("review-heading").focus();
  notify("Review ready. You can now edit and copy the brief.");
}
async function copy(text, button) {
  try {
    if (!navigator.clipboard?.writeText) throw Error("Clipboard unavailable");
    await navigator.clipboard.writeText(text);
  } catch {
    const box = element("textarea");
    box.value = text;
    box.readOnly = true;
    box.setAttribute("aria-label", "Text ready to copy");
    button.closest(".section-head").after(box);
    box.focus({preventScroll:true});
    box.select();
    let copied = false;
    try {
      copied = document.execCommand?.("copy");
    } catch {
      // Some browsers reject both clipboard APIs. Keep the text selected for the user.
    }
    if (!copied) {
      const copyHint = "Choose Copy for the selected text, or press Ctrl+C or Command+C.";
      box.addEventListener("blur", () => {
        box.remove();
        const notice = el("notice");
        if (notice.textContent === copyHint) notice.textContent = "";
      }, {once:true});
      box.addEventListener("keydown", event => {
        if (event.key !== "Escape") return;
        event.preventDefault();
        button.focus({preventScroll:true});
      });
      box.scrollIntoView({block:"nearest"});
      notify(copyHint);
      return;
    }
    box.remove();
    button.focus({preventScroll:true});
  }
  notify("Copied to clipboard.");
}
function updateRequestState() {
  const request = el("request");
  const raw = request.value;
  const overLimit = raw.length > requestLimit;
  const hasForward = !overLimit && /^[ \t]*(?:-+[ \t]*(?:forwarded message|original message)[ \t]*-+|begin forwarded message:)[ \t]*\r?$/im.test(raw);
  const hint = hasForward ? "This looks like an email thread. Keep the message you want to review and remove earlier requests so their dates and deliverables stay out of the brief." : "";
  if (el("forwardHint").textContent !== hint) el("forwardHint").textContent = hint;
  const changed = analysis && raw !== snapshot;
  const limitLabel = requestLimit.toLocaleString("en");
  el("count").textContent = raw.length.toLocaleString("en") + " / " + limitLabel;
  el("review").disabled = overLimit;
  request.setAttribute("aria-invalid", String(overLimit));
  let message = changed ? "The request has changed. Review it again to update the brief and questions." : "";
  if (overLimit) message = "Your full message is here. Shorten it to " + limitLabel + " characters or fewer to review it.";
  const status = el("requestStatus");
  if (status.textContent !== message) {
    status.textContent = message;
    el("copyAll").textContent = changed ? "Copy previous brief" : "Copy full brief";
    el("copyQs").textContent = changed ? "Copy previous questions" : "Copy questions";
  }
}
function questionText() {
  const included = activeQuestions().map(question => question.text.trim()).filter(Boolean);
  return included.map((text, index) => listItemText((index + 1) + ". ", text)).join("\n");
}
function updateQuestionCopyButton() {
  el("copyQs").disabled = !questionText();
}
el("request").oninput = updateRequestState;
el("sample").onclick = () => {
  if (el("request").value.trim() && el("request").value !== sample && !window.confirm("Replace the input text with the café example?")) return;
  el("request").value = sample; updateRequestState(); el("review").focus();
};
el("review").onclick = runReview;
el("copyQs").onclick = event => copy(questionText(), event.currentTarget);
el("copyAll").onclick = event => {
  const questions = questionText() || (activeQuestions().length ? "No questions included." : "None open.");
  const sections = [
    el("brief").value,
    "Deliverables checklist\n" + (el("checklist").value || "To be confirmed"),
    "Questions for the client\n" + questions
  ];
  copy(sections.join("\n\n"), event.currentTarget);
};
