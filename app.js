"use strict";
const el = id => document.getElementById(id);
const requestLimit = 16000;
const sample = "We need a café menu page with a PDF download. Use our existing logo. I’ll send the menu text by 10 January. Maybe add online ordering. Make it modern and launch ASAP.";
const judgeSample = "Build a website. Visitors should be able to browse the stall map. If sponsors approve, add a booking form. Otherwise use an email link. Launch on 8 March.";
let snapshot = "";
let analysis;
let timer;
let selection;
let correction;
let latestReply;
let demoDateRestored = false;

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
function confirmedLine(finding) {
  return finding.label + " — " + finding.quote;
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
        if (!analysis.conditional.some(decision => decision.findings.includes(f)) && !f.reply) {
          const edit = element("button", "Correct finding", "link finding-action");
          edit.onclick = () => openCorrection({start:f.start, end:f.end}, f);
          row.append(edit);
        }
        if (f.field === "schedule" && f.status === "Confirmed" && !f.reply) {
          const change = element("button", "Record a launch date change", "link finding-action");
          change.id = "change-date-" + f.id;
          change.onclick = () => {
            let q = analysis.questions.find(question => question.id === f.id);
            if (!q) {
              q = {id:f.id, text:"What is the revised launch date?", dateChange:true};
              analysis.questions.unshift(q);
              drawQuestions();
            }
            const answer = el("answer-" + q.id);
            answer.closest("details").open = true;
            answer.focus();
          };
          row.append(change);
        }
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
function captureSelection() {
  const selected = window.getSelection();
  const source = el("source");
  if (!selected.rangeCount || selected.isCollapsed) return;
  const range = selected.getRangeAt(0);
  if (!source.contains(range.startContainer) || !source.contains(range.endContainer)) return;
  const before = document.createRange();
  before.selectNodeContents(source);
  before.setEnd(range.startContainer, range.startOffset);
  const offset = before.toString().length;
  const text = range.toString();
  const trimmed = text.trim();
  selection = trimmed ? {start:offset + text.indexOf(trimmed), end:offset + text.indexOf(trimmed) + trimmed.length} : undefined;
}
function openCorrection(span, finding) {
  correction = {span, finding};
  el("correctionQuote").textContent = snapshot.slice(span.start, span.end);
  el("correctionType").value = !finding || finding.items.length ? "deliverable" : (finding.status === "Confirmed" ? "detail" : "unclear");
  el("sourceCorrection").hidden = false;
  el("correctionType").focus();
}
function insertBriefLine(text, line, open) {
  const lines = text.split("\n");
  const heading = lines.indexOf("Open decisions");
  if (open || heading < 0) lines.push(line);
  else lines.splice(heading, 0, line, "");
  return lines.join("\n");
}
function addChecklist(text, item) {
  if (text.split("\n").includes(item)) return text;
  return text + (text && !text.endsWith("\n") ? "\n" : "") + item;
}
function saveCorrection(event) {
  event.preventDefault();
  const {span, finding} = correction;
  const type = el("correctionType").value;
  const quote = snapshot.slice(span.start, span.end);
  const updated = {...span, quote, id:finding?.id ?? analysis.findings.length + 1,
    label:type === "deliverable" ? "Launch scope" : "Project detail",
    status:type === "unclear" ? "Unclear" : "Confirmed", field:type === "deliverable" ? "scope" : "detail",
    items:type === "deliverable" ? [quote] : []};
  const brief = el("brief");
  const checklist = el("checklist");
  if (finding) {
    const original = finding.status === "Confirmed" ? confirmedLine(finding) : unresolvedLine(finding);
    brief.value = brief.value.split("\n").filter(line => line !== original).join("\n");
    analysis.questions = analysis.questions.filter(q => q.id !== finding.id && !q.relatedIds?.includes(finding.id));
    analysis.findings[finding.id - 1] = updated;
    for (const item of finding.items) {
      if (!analysis.findings.some(other => other !== updated && other.items.includes(item))) {
        checklist.value = checklist.value.split("\n").filter(line => line !== "☐ " + item).join("\n");
      }
    }
  } else analysis.findings.push(updated);
  if (updated.status === "Unclear") {
    analysis.questions.push({id:updated.id,text:"What should we record for “" + quote + "”?"});
  } else if (updated.items.length) {
    checklist.value = addChecklist(checklist.value, listItemText("☐ ", quote));
    for (const missing of analysis.findings.filter(f => f.field === "scope" && f.status === "Missing")) {
      brief.value = brief.value.split("\n").filter(line => line !== unresolvedLine(missing)).join("\n");
      const question = analysis.questions.find(q => q.id === missing.id);
      if (question) question.closed = true;
      missing.status = "Confirmed";
      missing.label = "Launch scope clarified";
    }
  }
  brief.value = insertBriefLine(brief.value, updated.status === "Confirmed" ? confirmedLine(updated) : unresolvedLine(updated), updated.status === "Unclear");
  el("sourceCorrection").hidden = true;
  drawFindings();
  drawQuestions();
  showSource(updated);
  updateWalkthrough();
  notify("Finding saved and draft updated.");
}
function drawConditions(focusDecision) {
  el("conditionalScope").hidden = el("jumpConditions").hidden = !analysis.conditional.length;
  const container = el("conditions");
  container.replaceChildren();
  for (const decision of analysis.conditional) {
    const group = element("fieldset");
    group.append(element("legend", "If " + decision.condition));
    for (const [index, option] of decision.options.entries()) {
      const button = element("button", (index ? "Otherwise: " : "If approved: ") + option, "secondary");
      button.disabled = Boolean(decision.chosen);
      button.onclick = () => {
        const selected = decision.findings[index];
        for (const finding of decision.findings) {
          el("brief").value = el("brief").value.split("\n").filter(line => line !== unresolvedLine(finding)).join("\n");
          finding.status = "Confirmed";
          finding.label = finding === selected ? "Selected launch option" : "Scope restriction or deferral";
        }
        selected.items = [option];
        decision.chosen = option;
        el("brief").value = insertBriefLine(el("brief").value, "Selected launch option — " + option, false);
        el("checklist").value = addChecklist(el("checklist").value, "☐ " + option);
        drawConditions(decision);
        drawFindings();
        updateWalkthrough();
        notify("Selected option added to launch scope.");
      };
      group.append(button);
    }
    if (decision.chosen) {
      const result = element("p", "Selected for launch: " + decision.chosen, "note");
      result.tabIndex = -1;
      group.append(result);
    }
    container.append(group);
    if (decision === focusDecision) group.querySelector("[tabindex]").focus();
  }
}
function replyPlan(question, reply, include) {
  const ids = question.relatedIds || [question.id];
  const resolved = analysis.findings.filter(f => ids.includes(f.id));
  const label = question.relatedIds ? "Launch date" : resolved[0].label;
  const linkedQuestion = question.text.trim();
  const decision = "Client decision: " + label + " — " + reply + (linkedQuestion ? "\nLinked question: " + linkedQuestion : "");
  const removed = resolved.map(f => f.status === "Confirmed" ? confirmedLine(f) : unresolvedLine(f));
  const currentBrief = el("brief").value;
  const currentLines = currentBrief.split("\n");
  const existingDate = question.dateChange ? currentLines.indexOf(removed[0]) : -1;
  const editedBrief = currentLines.filter(line => !removed.includes(line)).join("\n");
  if (existingDate >= 0) currentLines.splice(existingDate, 1, decision);
  const proposed = resolved[0].field === "schedule" ? BriefReady.dateIn(reply) : undefined;
  const previous = question.dateChange ? BriefReady.dateIn(resolved[0].quote) : undefined;
  return {resolved, linkedQuestion, decision,
    conflict:previous && proposed && previous.toLowerCase() !== proposed.toLowerCase() ? "Launch date conflict: " + previous + " → " + proposed : "",
    brief:existingDate >= 0 ? currentLines.join("\n") : insertBriefLine(editedBrief, decision, false),
    checklist:include ? addChecklist(el("checklist").value, listItemText("☐ ", reply)) : el("checklist").value};
}
function textPatch(before, after) {
  const left = before.split("\n");
  const right = after.split("\n");
  let start = 0;
  while (start < left.length && start < right.length && left[start] === right[start]) start++;
  let end = 0;
  while (end < left.length - start && end < right.length - start && left.at(-1 - end) === right.at(-1 - end)) end++;
  return {removed:left.slice(start, left.length - end), added:right.slice(start, right.length - end)};
}
function undoPatch(value, patch) {
  if (!patch.added.length && !patch.removed.length) return value;
  const lines = value.split("\n");
  const hits = lines.map((_, i) => i).filter(i => patch.added.every((line, j) => lines[i + j] === line));
  if (hits.length !== 1) return undefined;
  lines.splice(hits[0], patch.added.length, ...patch.removed);
  return lines.join("\n");
}
function approve(question, answer, include) {
  const reply = answer.value.trim();
  if (!reply) { answer.focus(); notify("Enter the client’s reply before approving it."); return; }
  const plan = replyPlan(question, reply, include.checked);
  latestReply = {question, resolved:plan.resolved,
    brief:textPatch(el("brief").value, plan.brief), checklist:textPatch(el("checklist").value, plan.checklist)};
  question.closed = true;
  for (const f of plan.resolved) {
    f.reply = reply;
    f.linkedQuestion = plan.linkedQuestion;
  }
  el("brief").value = plan.brief;
  el("checklist").value = plan.checklist;
  el("lastReply").textContent = "Latest decision: " + reply;
  el("replyHistory").hidden = false;
  drawFindings();
  drawQuestions();
  const nextAction = el("copyQs").disabled ? el("copyAll") : el("copyQs");
  nextAction.focus();
  updateWalkthrough();
  notify("Reply approved and added to the brief.");
}
function undoReply() {
  const brief = undoPatch(el("brief").value, latestReply.brief);
  const checklist = undoPatch(el("checklist").value, latestReply.checklist);
  if (brief === undefined || checklist === undefined) {
    notify("The approved reply’s text was edited. Restore that text before undoing so your edits are preserved.");
    return;
  }
  el("brief").value = brief;
  el("checklist").value = checklist;
  latestReply.question.closed = false;
  for (const finding of latestReply.resolved) {
    delete finding.reply;
    delete finding.linkedQuestion;
  }
  const id = latestReply.question.id;
  if (latestReply.question.dateChange) demoDateRestored = true;
  latestReply = undefined;
  el("replyHistory").hidden = true;
  drawFindings();
  drawQuestions();
  const answer = el("answer-" + id);
  if (answer) {
    answer.closest("details").open = true;
    answer.focus();
  } else el("copyQs").focus();
  updateWalkthrough();
  notify("Approval undone. The reply is back in draft.");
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

    const replyLabel = element("label","Client’s reply");
    replyLabel.htmlFor = answer.id;
    const check = element("input");
    check.type = "checkbox";
    check.checked = Boolean(q.include);

    check.style.width = "auto";
    const include = element("label");
    include.append(check, " Add this reply as a launch checklist item");
    const approveButton = element("button","Approve reply","secondary");
    approveButton.onclick = () => approve(q,answer,check);
    const preview = element("div", undefined, "reply-preview");
    preview.hidden = true;
    const updatePreview = () => {
      q.draft = answer.value;
      q.include = check.checked;
      preview.hidden = !answer.value.trim();
      if (preview.hidden) return;
      const plan = replyPlan(q, answer.value.trim(), check.checked);
      preview.replaceChildren(element("strong", "Proposed changes"));
      if (plan.conflict) preview.append(element("p", plan.conflict));
      preview.append(element("p", plan.decision, "quote"),
        element("p", check.checked ? "Checklist: add this reply as a launch item." : "Checklist: no change."));
    };
    answer.oninput = check.onchange = updatePreview;
    updatePreview();
    details.append(element("summary","Add client reply"),replyLabel,answer,include,preview,approveButton);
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
  selection = correction = latestReply = undefined;
  demoDateRestored = false;
  el("sourceCorrection").hidden = true;
  el("replyHistory").hidden = true;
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
  drawConditions();
  updateWalkthrough();
  (raw === judgeSample ? el("walkthroughHeading") : el("review-heading")).focus();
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
function loadSample(text, name) {
  if (el("request").value.trim() && el("request").value !== text && !window.confirm("Replace the input text with the " + name + " example?")) return;
  el("request").value = text;
  updateRequestState();
  el("review").focus();
}
el("sample").onclick = () => loadSample(sample, "café");
el("round3Sample").onclick = () => loadSample(judgeSample, "final round");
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

document.addEventListener("selectionchange", captureSelection);
el("correctSelection").onpointerdown = captureSelection;
el("correctSelection").onclick = () => {
  if (!selection) { notify("Select words in the reviewed request first."); return; }
  const overlaps = analysis.findings.filter(f => selection.start < f.end && selection.end > f.start);
  if (overlaps.length > 1 || overlaps.some(f => f.reply || analysis.conditional.some(d => d.findings.includes(f)))) {
    notify("Select words from a single unresolved or confirmed finding outside a conditional decision.");
    return;
  }
  openCorrection(selection, overlaps[0]);
};
el("cancelCorrection").onclick = () => { el("sourceCorrection").hidden = true; el("correctSelection").focus(); };
el("sourceCorrection").onsubmit = saveCorrection;
el("undoReply").onclick = undoReply;

function updateWalkthrough() {
  el("judgeWalkthrough").hidden = snapshot !== judgeSample;
  if (snapshot !== judgeSample) return;
  el("guideSourceResult").textContent = analysis.findings.some(f => f.items.includes("browse the stall map"))
    ? "The selected phrase is in the launch checklist." : "";
  const choice = analysis.conditional[0]?.chosen;
  el("guideConditionResult").textContent = choice ? "Launch option selected: " + choice : "";
  const changeApproved = latestReply?.question.dateChange;
  el("guideReply").textContent = changeApproved ? "Go to undo" : "Preview a date change";
  el("guideReplyResult").textContent = changeApproved ? "Date change approved. Undo to restore 8 March."
    : demoDateRestored ? "Original date restored." : "";
}
el("guideSource").onclick = () => el("source").focus();
el("guideReply").onclick = () => {
  if (latestReply?.question.dateChange) {
    el("undoReply").focus();
    return;
  }
  const date = analysis.findings.find(f => f.field === "schedule" && f.status === "Confirmed" && !f.reply);
  if (date) el("change-date-" + date.id).click();
  else notify("The launch date finding has changed. Load the final-round example in a fresh tab to repeat the walkthrough.");
};
