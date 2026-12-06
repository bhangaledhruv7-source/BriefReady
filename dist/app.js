"use strict";
const el = id => document.getElementById(id);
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
  source.replaceChildren(snapshot.slice(0, finding.start), element("mark", snapshot.slice(finding.start, finding.end)), snapshot.slice(finding.end));
  source.scrollIntoView({block: "nearest"});
  notify("Original phrase highlighted.");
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
        button.setAttribute("aria-label", "Highlight source for " + f.label + ": " + f.quote);
        button.onclick = () => showSource(f);
        row.append(button);
      } else if (!f.reply) row.append(element("p", "To be confirmed", "note"));
      if (f.reply) row.append(element("p", "Approved reply: " + f.reply));
      list.append(row);
    }
  }
}
function activeQuestions() {
  return analysis.questions.filter(q => !q.closed).slice(0,3);
}
function unresolvedLine(f) {
  return f.label + " — To be confirmed" + (f.quote ? " (“" + f.quote + "”)" : "");
}
function approve(question, answer, include) {
  const reply = answer.value.trim();
  if (!reply) { answer.focus(); notify("Enter the client’s reply before approving it."); return; }
  const ids = question.relatedIds || [question.id];
  const resolved = analysis.findings.filter(finding => ids.includes(finding.id));
  question.closed = true;
  const decision = (question.relatedIds ? "Launch date" : resolved[0].label) + " — " + reply;
  const lines = el("brief").value.split("\n");
  for (const f of resolved) {
    f.reply = reply;
    const position = lines.indexOf(unresolvedLine(f));
    if (position >= 0) lines.splice(position, 1);
  }
  const openHeading = lines.indexOf("Open decisions");
  if (openHeading >= 0) lines.splice(openHeading, 0, "Client decision: " + decision, "");
  else lines.push("Client decision: " + decision);
  el("brief").value = lines.join("\n");
  if (include.checked) {
    const checklist = el("checklist");
    checklist.value = [checklist.value.trimEnd(), "☐ " + reply].filter(Boolean).join("\n");
  }
  drawFindings();
  drawQuestions();
  el("copyQs").focus();
  notify("Reply approved and added to the brief.");
}
function drawQuestions() {
  const list = el("questions");
  list.replaceChildren();
  const open = activeQuestions();
  el("copyQs").disabled = !open.length;
  if (!open.length) list.append(element("p", "All suggested questions have been answered."));
  for (const [index,q] of open.entries()) {
    const row = element("div", undefined, "question");
    const input = element("textarea");
    input.id = "question-" + q.id;
    input.rows = 2;
    input.value = q.text;
    input.oninput = () => { q.text = input.value; };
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
  if (!raw.trim()) { notify("Paste a client request first."); el("request").focus(); return; }
  if (analysis && raw === snapshot) { el("review-heading").focus(); notify("Review is up to date."); return; }
  if (analysis && !window.confirm("Replace the current review, including edits and replies, with a new draft?")) return;
  snapshot = raw;
  analysis = BriefReady.review(raw);
  el("source").textContent = raw;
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
async function copy(text) {
  try {
    if (!navigator.clipboard?.writeText) throw Error("Clipboard unavailable");
    await navigator.clipboard.writeText(text);
  } catch {
    const box = element("textarea");
    box.value = text;
    document.body.append(box);
    box.select();
    if (!document.execCommand("copy")) {
      box.setAttribute("aria-label", "Text ready to copy");
      box.addEventListener("blur", () => box.remove(), {once:true});
      notify("Press Ctrl+C or Command+C to copy the selected text.");
      return;
    }
    box.remove();
  }
  notify("Copied to clipboard.");
}
function count() { el("count").textContent = el("request").value.length.toLocaleString() + " / 16,000"; }
function questionText() { return activeQuestions().map(q => q.text.trim()).filter(Boolean).map((q,i) => (i+1) + ". " + q).join("\n"); }
el("request").oninput = count;
el("sample").onclick = () => {
  if (el("request").value.trim() && el("request").value !== sample && !window.confirm("Replace the input text with the café example?")) return;
  el("request").value = sample; count(); el("review").focus();
};
el("review").onclick = runReview;
el("copyQs").onclick = () => copy(questionText());
el("copyAll").onclick = () => copy([el("brief").value, "Deliverables checklist\n" + (el("checklist").value || "To be confirmed"), "Questions for the client\n" + (questionText() || "None open.")].join("\n\n"));
