"use strict";
const el = id => document.getElementById(id);
const requestLimit = 16000;
const sample = "We need a café menu page with a PDF download. Use our existing logo. I’ll send the menu text by 10 January. Maybe add online ordering. Make it modern and launch ASAP.";
const judgeSample = "Build a website. Visitors should be able to browse the stall map. If sponsors approve, add a booking form. Otherwise use an email link. Launch on 8 March.";
let snapshot = "";
let analysis;
let timer;
let pointerSelection;
let correction;
let latestReply;
let demoDateRestored = false;
const conditionalChecklistEntries = new Set();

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
  return finding.label + " — " + finding.quote.replace(/\s*\r?\n\s*/g, " ");
}
function markSource(finding) {
  pointerSelection = undefined;
  const source = el("source");
  const mark = element("mark", snapshot.slice(finding.start, finding.end));
  mark.tabIndex = -1;
  source.replaceChildren(snapshot.slice(0, finding.start), mark, snapshot.slice(finding.end));
  return mark;
}
function showSource(finding, origin) {
  const mark = markSource(finding);
  const back = el("returnFinding");
  back.hidden = false;
  back.textContent = origin ? "Return to task" : "Return to finding";
  back.onclick = () => (origin?.isConnected ? origin : el("source-for-" + finding.id) || el("evidenceTitle")).focus();
  mark.focus({preventScroll: true});
  mark.scrollIntoView({block: "start"});
}
function drawFindings() {
  el("previewJump").hidden = true;
  el("review-heading").textContent = "Findings";
  const list = el("findings");
  list.replaceChildren();
  const visible = analysis.findings.filter(f => !f.coveredByCorrection);
  el("total").textContent = visible.length + " findings";
  const groups = ["Confirmed","Unclear","Missing"];
  if (analysis.findings.some(f => f.reply)) groups.push("Resolved by client");
  for (const status of groups) {
    const group = visible.filter(f => (f.reply ? "Resolved by client" : f.status) === status);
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
            }
            if (!el("answer-" + q.id)) prioritizeQuestion(q);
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
function prioritizeQuestion(question) {
  analysis.questions = [question, ...analysis.questions.filter(q => q !== question)];
  drawQuestions();
}
function rankedQuestions() {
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
  return [...firstByField, ...followups];
}
function activeQuestions() {
  return rankedQuestions().slice(0, 3);
}
function unresolvedLine(f) {
  return f.status + " · " + f.label + " — To be confirmed" + (f.quote ? " (“" + f.quote.replace(/\s*\r?\n\s*/g, " ") + "”)" : "");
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
  if (!trimmed) return;
  const start = offset + text.indexOf(trimmed);
  return {start, end:start + trimmed.length};
}
function openCorrection(span, finding) {
  const type = el("correctionType");
  if (!el("sourceCorrection").hidden) {
    const same = correction.span.start === span.start && correction.span.end === span.end;
    if (same || (type.value !== correction.initialType &&
        !window.confirm("Discard the unsaved classification and edit the other phrase?"))) {
      markSource(correction.span);
      el("returnFinding").hidden = true;
      type.focus();
      return;
    }
  }
  const initialType = !finding || finding.items.length ? "deliverable" : (finding.status === "Confirmed" ? "detail" : "unclear");
  correction = {span, finding, initialType};
  markSource(span);
  el("returnFinding").hidden = true;
  el("correctionQuote").textContent = snapshot.slice(span.start, span.end);
  type.value = initialType;
  el("sourceCorrection").hidden = false;
  previewCorrection();
  type.focus();
}
const emptyDetails = "No confirmed details identified.";
const headingHint = "Keep one heading named “Open decisions” in the brief, then try again.";
function hasDecisionHeading(lines) {
  const i = lines.indexOf("Open decisions");
  return i >= 0 && i === lines.lastIndexOf("Open decisions");
}
function insertBriefLine(text, line, open) {
  const lines = text.split("\n");
  const heading = lines.indexOf("Open decisions");
  if (!open && lines[0] === "Confirmed details" && lines[1] === emptyDetails) lines[1] = line;
  else if (open || heading < 0) lines.push(line);
  else lines.splice(heading, 0, line, "");
  return lines.join("\n");
}
function checklistEntries(text) {
  // A reply can contain paragraphs. Only join blank lines to a task when
  // another indented continuation follows, keeping adjacent tasks separate.
  const entries = [];
  let blanks = 0;
  for (const line of text.split("\n")) {
    if (!line) { blanks++; continue; }
    if (entries.length && line.startsWith("  ")) {
      entries[entries.length - 1] += "\n".repeat(blanks + 1) + line;
    } else entries.push(line);
    blanks = 0;
  }
  return entries.filter(line => line.trim());
}
function addChecklist(text, item) {
  if (checklistEntries(text).includes(item)) return text;
  return text + (text && !text.endsWith("\n") ? "\n" : "") + item;
}
// Match each generated line to its finding in draft order. A corrected finding moves
// to the end of its section. Leave ambiguous edits untouched.
function draftPositions(lines) {
  const positions = new Map();
  lines.forEach((line,i) => {
    if (!positions.has(line)) positions.set(line, []);
    positions.get(line).push(i);
  });
  const peers = new Map();
  for (const f of analysis.findings) {
    if (f.reply) continue;
    const line = f.status === "Confirmed" ? confirmedLine(f) : unresolvedLine(f);
    if (!peers.has(line)) peers.set(line, []);
    peers.get(line).push(f);
  }
  const result = new Map();
  for (const [line, group] of peers) {
    const matches = positions.get(line);
    if (matches?.length !== group.length) continue;
    group.sort((a,b) => (a.draftOrder ?? a.id) - (b.draftOrder ?? b.id));
    group.forEach((f,i) => result.set(f, matches[i]));
  }
  return result;
}
function hasOtherSource(item, excluded) {
  return analysis.findings.some(f => f !== excluded && f.items.includes(item)) ||
    analysis.approvals.some(entry => entry !== excluded && entry.items.includes(item));
}
function correctionPlan() {
  if (!hasDecisionHeading(el("brief").value.split("\n"))) return {error:headingHint};
  const {span, finding} = correction;
  const type = el("correctionType").value;
  const quote = snapshot.slice(span.start, span.end);
  const alreadyClassified = finding && span.start === finding.start && span.end === finding.end && (
    (type === "deliverable" && finding.items.length > 0) ||
    (type === "detail" && finding.status === "Confirmed" && !finding.items.length) ||
    (type === "unclear" && finding.status === "Unclear")
  );
  const current = el("checklist").value;
  const lines = current.split("\n");
  const removed = [];
  let previousLine;
  let dateRepair;
  if (!alreadyClassified && finding) {
    if (finding.reply || analysis.findings[finding.id - 1] !== finding) {
      return {error:"This finding changed while the correction was open. Cancel and review the current decision."};
    }
    const positions = draftPositions(el("brief").value.split("\n"));
    previousLine = positions.get(finding);
    if (previousLine === undefined) {
      return {error:"The brief line was edited or duplicated. Restore the original wording before correcting it."};
    }
    const question = analysis.questions.find(q => q.relatedIds?.includes(finding.id));
    if (question && question.relatedIds.length > 1) {
      const remaining = analysis.findings.filter(f => f !== finding && question.relatedIds.includes(f.id));
      const quotes = remaining.map(f => "“" + f.quote + "”").join(" / ");
      const text = remaining.length === 1 ? "Please confirm the launch date. " + quotes : "Which launch date should we use? " + quotes;
      if (remaining.length === 1 && !positions.has(remaining[0])) {
        return {error:"Restore the other launch-date line before correcting this conflict."};
      }
      dateRepair = {question, remaining, text, position:positions.get(remaining[0])};
    }
    for (const item of finding.items) {
      const line = "☐ " + item;
      const index = lines.indexOf(line);
      if (index < 0 || hasOtherSource(item, finding)) continue;
      if (index !== lines.lastIndexOf(line)) return {error:"This checklist entry appears twice. Remove the duplicate before correcting it."};
      if (!checklistEntries(current).includes(line)) return {error:"This task has an indented note. Move it to a separate line without indentation before correcting the task."};
      lines.splice(index, 1);
      removed.push(item);
    }
  }
  const kept = lines.join("\n");
  const checklist = type === "deliverable" && !alreadyClassified ? addChecklist(kept, listItemText("☐ ", quote)) : kept;
  return {span, finding, type, quote, alreadyClassified, previousLine, dateRepair, checklist, removed, added:checklist !== kept};
}
function previewCorrection() {
  const plan = correctionPlan();
  if (snapshot === judgeSample) syncGuideAction();
  const box = el("correctionPreview");
  box.replaceChildren();
  if (plan.error) box.append(element("p", plan.error));
  else if (plan.alreadyClassified) box.append(element("p","Already classified. No changes."));
  else {
    box.append(element("strong", plan.type === "unclear" ? "Move to open decisions" : "Record in confirmed details"));
    if (plan.dateRepair) box.append(element("p", plan.dateRepair.question.edited
      ? "Your edited date question will stay in place. Check it against the remaining dates."
      : "Updated question — " + plan.dateRepair.text));
    for (const item of plan.removed) box.append(element("p","Remove from checklist — " + item));
    if (plan.added) box.append(element("p","Add to checklist — " + plan.quote));
    else if (!plan.removed.length) box.append(element("p","Checklist unchanged."));
  }
}
el("correctionType").onchange = previewCorrection;
function saveCorrection(event) {
  event.preventDefault();
  const plan = correctionPlan();
  if (plan.error) { previewCorrection(); notify(plan.error); return; }
  const {span, finding, type, quote, alreadyClassified} = plan;
  if (alreadyClassified) {
    el("sourceCorrection").hidden = true;
    if (snapshot === judgeSample) syncGuideAction();
    showSource(finding);
    notify("The finding already has this classification.");
    return;
  }
  const updated = {...span, quote, id:finding?.id ?? analysis.findings.length + 1,
    draftOrder:++analysis.lastDraftOrder,
    label:type === "deliverable" ? "Launch scope" : "Project detail",
    status:type === "unclear" ? "Unclear" : "Confirmed", field:type === "deliverable" ? "scope" : "detail",
    items:type === "deliverable" ? [quote] : []};
  const brief = el("brief");
  const checklist = el("checklist");
  if (finding) {
    const lines = brief.value.split("\n");
    if (plan.dateRepair) {
      const {question, remaining, text, position} = plan.dateRepair;
      question.id = remaining[0].id;
      question.relatedIds = remaining.map(f => f.id);
      if (!question.edited) question.text = text;
      if (remaining.length === 1) {
        remaining[0].label = "Launch date to reconfirm";
        lines[position] = unresolvedLine(remaining[0]);
      }
    }
    lines.splice(plan.previousLine, 1);
    if (updated.status === "Unclear" && finding.status === "Confirmed" &&
        lines[0] === "Confirmed details" && lines.indexOf("Open decisions") > 0 &&
        lines.slice(1, lines.indexOf("Open decisions")).every(line => !line.trim())) {
      lines.splice(1, 0, emptyDetails);
    }
    brief.value = lines.join("\n");
    analysis.questions = analysis.questions.filter(q => q.id !== finding.id && !q.relatedIds?.includes(finding.id));
    analysis.findings[finding.id - 1] = updated;
  } else analysis.findings.push(updated);
  checklist.value = plan.checklist;
  if (updated.status === "Unclear") {
    if (finding?.items.length && !analysis.findings.some(f => f.field === "scope" && f.status === "Missing" && !f.reply)) {
      updated.field = "scope";
      updated.label = "Launch scope";
      analysis.questions.unshift({id:updated.id,text:"Should this be included at launch? “" + quote + "”"});
    } else analysis.questions.push({id:updated.id,text:"What should we record for “" + quote + "”?"});
  }
  // Keep the original missing-scope prompt and its edits until a client resolves it.
  const missing = analysis.findings.find(f => f.field === "scope" && f.status === "Missing" && !f.reply);
  if (missing) {
    const covered = analysis.findings.some(f => f.items.length);
    if (covered !== Boolean(missing.coveredByCorrection)) {
      const line = unresolvedLine(missing);
      const lines = brief.value.split("\n");
      if (covered && lines.indexOf(line) >= 0 && lines.indexOf(line) === lines.lastIndexOf(line)) {
        lines.splice(lines.indexOf(line), 1);
      } else if (!covered && !lines.includes(line)) lines.push(line);
      brief.value = lines.join("\n");
      missing.coveredByCorrection = covered;
      const question = analysis.questions.find(q => q.id === missing.id);
      if (question) question.closed = covered;
    }
  }
  brief.value = insertBriefLine(brief.value, updated.status === "Confirmed" ? confirmedLine(updated) : unresolvedLine(updated), updated.status === "Unclear");
  el("sourceCorrection").hidden = true;
  drawFindings();
  drawQuestions();
  showSource(updated);
  recordDecision(updated.status + " · " + updated.label + " — " + quote);
  refreshDraft();
  notify("Finding saved and draft updated.");
}
function selectedScopeLine(decision, option) {
  const number = analysis.conditional.indexOf(decision) + 1;
  const branch = option === decision.options[0] ? "primary" : "fallback";
  return "Selected launch option — " + option + " (Decision " + number + ", " + branch + " for “If " + decision.condition + "”)";
}
function chooseScopeOption(decision, index) {
  const reopen = index === null;
  const option = decision.options[index];
  const selected = decision.findings[index];
  const previous = decision.findings.find(finding => finding.items.includes(decision.chosen));
  const brief = el("brief");
  const checklist = el("checklist");
  const nextItem = "☐ " + option;
  const previousItem = "☐ " + decision.chosen;
  const nextLine = reopen ? null : selectedScopeLine(decision, option);
  const lines = brief.value.split("\n");
  const items = checklist.value.split("\n");
  if ((!previous || reopen) && !hasDecisionHeading(lines)) {
    notify(headingHint);
    brief.focus();
    return;
  }
  if (previous) {
    const previousLine = selectedScopeLine(decision, decision.chosen);
    const lineIndex = lines.indexOf(previousLine);
    const itemIndex = items.indexOf(previousItem);
    const removeItem = conditionalChecklistEntries.has(decision.chosen) &&
      !hasOtherSource(decision.chosen, previous);
    if (lineIndex < 0 || lineIndex !== lines.lastIndexOf(previousLine) ||
        (removeItem && (itemIndex < 0 || itemIndex !== items.lastIndexOf(previousItem) ||
          !checklistEntries(checklist.value).includes(previousItem)))) {
      notify("The earlier option was edited. Restore its generated text before changing the choice.");
      return;
    }
    if (removeItem) {
      items.splice(itemIndex, 1);
      conditionalChecklistEntries.delete(decision.chosen);
    }
    previous.items = [];
    if (reopen) {
      const oldChoice = decision.chosen;
      lines.splice(lineIndex, decision.addedSeparator && lines[lineIndex + 1] === "" ? 2 : 1);
      const heading = lines.indexOf("Open decisions");
      if (lines[0] === "Confirmed details" && !lines.slice(1,heading).some(line => line.trim())) {
        lines.splice(1, 0, emptyDetails);
      }
      const positions = draftPositions(lines);
      const openStart = lines.indexOf("Open decisions");
      const next = analysis.findings.find(f => f.id > decision.findings[1].id &&
        f.status !== "Confirmed" && positions.get(f) > openStart);
      for (const f of decision.findings) {
        f.status = "Unclear";
        f.label = "Conditional scope";
      }
      lines.splice(next ? positions.get(next) : lines.length, 0, ...decision.findings.map(unresolvedLine));
      decision.chosen = undefined;
      decision.reopened = true;
      brief.value = lines.join("\n");
      checklist.value = items.join("\n");
      recordDecision("Reopened decision for “If " + decision.condition + "” — " + oldChoice);
      drawConditions(decision);
      drawFindings();
      refreshDraft();
      notify("Decision reopened. Both options are back in the brief for review.");
      return;
    }
    lines[lineIndex] = nextLine;
    brief.value = lines.join("\n");
  } else {
    const positions = draftPositions(lines);
    const targets = decision.findings.map(f => positions.get(f));
    if (targets.includes(undefined)) {
      notify("A conditional line was edited or duplicated. Restore its original wording before choosing an option.");
      return;
    }
    for (const index of targets.sort((a,b) => b - a)) lines.splice(index, 1);
    decision.addedSeparator = lines.includes("Open decisions") &&
      !(lines[0] === "Confirmed details" && lines[1] === emptyDetails);
    decision.replacedPlaceholder = lines[0] === "Confirmed details" && lines[1] === emptyDetails;
    brief.value = insertBriefLine(lines.join("\n"), nextLine, false);
  }
  for (const finding of decision.findings) {
    finding.status = "Confirmed";
    finding.label = finding === selected ? "Selected launch option" : "Scope restriction or deferral";
  }
  selected.items = [option];
  recordDecision(decision.chosen ? "Switched from “" + decision.chosen + "” to “" + option + "”" : "Selected for launch — " + option);
  decision.chosen = option;
  decision.reopened = false;
  if (!items.includes(nextItem)) conditionalChecklistEntries.add(option);
  checklist.value = addChecklist(items.join("\n"), nextItem);
  drawConditions(decision);
  drawFindings();
  refreshDraft();
  notify("Launch scope updated.");
}
function drawConditions(focusDecision) {
  el("conditionalScope").hidden = el("jumpConditions").hidden = !analysis.conditional.length;
  const container = el("conditions");
  container.replaceChildren();
  for (const decision of analysis.conditional) {
    const group = element("fieldset");
    group.append(element("legend", "If " + decision.condition));
    for (const [index, option] of decision.options.entries()) {
      const button = element("button", (index ? "Otherwise: " : "Then: ") + option, "secondary");
      button.disabled = decision.chosen === option;
      button.onclick = () => chooseScopeOption(decision, index);
      group.append(button);
      if (!button.disabled) group.append(element("p", decision.chosen ? "Replaces “" + decision.chosen + "” as the launch choice." : "Selects this option for the launch checklist.", "note"));
    }
    if (decision.chosen) {
      const result = element("p", "Selected for launch: " + decision.chosen, "note");
      result.tabIndex = -1;
      const reopen = element("button", "Reopen decision", "link");
      reopen.onclick = () => chooseScopeOption(decision, null);
      group.append(result, reopen);
    } else if (decision.reopened) {
      const result = element("p", "Decision reopened. Both options are back under Open decisions. Choose one when the client confirms.", "note");
      result.tabIndex = -1;
      group.querySelector("legend").after(result);
    }
    container.append(group);
    if (decision === focusDecision) (group.querySelector("[tabindex]") || group.querySelector("button")).focus();
  }
}
function replyPlan(question, reply, include) {
  const ids = question.relatedIds || [question.id];
  const resolved = analysis.findings.filter(f => ids.includes(f.id));
  const label = question.relatedIds ? "Launch date" : resolved[0].label;
  const linkedQuestion = question.text.trim();
  const decision = "Client decision: " + label + " — " + reply + (linkedQuestion ? "\nLinked question: " + linkedQuestion : "");
  const currentBrief = el("brief").value;
  const currentLines = currentBrief.split("\n");
  if (!question.dateChange && !hasDecisionHeading(currentLines)) return {error:headingHint};
  const positions = draftPositions(currentLines);
  const targets = new Set(resolved.map(f => positions.get(f)));
  if (targets.has(undefined)) return {error:"A linked brief line was edited or duplicated. Restore its original wording before approving this reply."};
  const existingDate = question.dateChange ? positions.get(resolved[0]) : -1;
  const removals = [];
  if (existingDate >= 0) currentLines.splice(existingDate, 1, decision);
  else {
    for (let index = currentLines.length - 1; index >= 0; index--) {
      if (!targets.has(index)) continue;
      removals.push({line:currentLines[index], before:currentLines[index - 1], after:currentLines[index + 1]});
      currentLines.splice(index, 1);
    }
  }
  const editedBrief = currentLines.join("\n");
  const nextBrief = existingDate >= 0 ? editedBrief : insertBriefLine(editedBrief, decision, false);
  // An affirmative answer can confirm one date proposed in an edited question.
  // Changes and conflicts always require a date in the reply itself.
  const needsDate = question.dateChange || question.relatedIds?.length > 0 || resolved[0].field === "schedule";
  let proposed = needsDate ? BriefReady.definiteReplyDate(reply) : undefined;
  if (needsDate && question.edited && !question.dateChange && !question.relatedIds?.length &&
      /^(?:yes|confirmed|approved|correct)[.!]?$/i.test(reply) &&
      /^(?:is|are|can|will|shall|do|does|should)\b/i.test(linkedQuestion) &&
      /\b(?:launch|go live|release|publish|deadline|ship)\b/i.test(linkedQuestion) &&
      !/\b(?:cancel|cancelled|canceled|postpone|delay|avoid|reject|move from)\b/i.test(linkedQuestion)) {
    proposed = BriefReady.definiteReplyDate(linkedQuestion.replace(/\?$/, ""));
  }
  const error = needsDate && !proposed ? "Enter one confirmed launch date, such as 11 March."
    : "";
  const previous = question.dateChange ? BriefReady.definiteReplyDate(resolved[0].quote) : undefined;
  return {resolved, linkedQuestion, decision, error,
    conflict:previous && proposed && BriefReady.dateKey(previous) !== BriefReady.dateKey(proposed) ? "Launch date conflict: " + previous + " → " + proposed : "",
    brief:nextBrief, briefPatch:textPatch(existingDate >= 0 ? currentBrief : editedBrief, nextBrief), removals,
    checklist:include ? addChecklist(el("checklist").value, listItemText("☐ ", reply)) : el("checklist").value};
}
function textPatch(before, after) {
  // Empty drafts contain no lines to restore before later manual entries.
  const left = before === "" ? [] : before.split("\n");
  const right = after === "" ? [] : after.split("\n");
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
function undoFollowupBrief(value, patch) {
  const lines = value.split("\n");
  const expected = patch.added.filter(Boolean);
  const targets = new Set(expected);
  if (!expected.length || targets.size !== expected.length) return undefined;
  const positions = [];
  for (const [index,line] of lines.entries()) {
    if (!targets.has(line)) continue;
    if (line !== expected[positions.length]) return undefined;
    positions.push(index);
  }
  if (positions.length !== expected.length) return undefined;
  // Remove the separator we generated only if it still follows the last addition.
  const separator = positions.at(-1) + 1;
  if (patch.added.at(-1) === "" && lines[separator] === "") lines.splice(separator,1);
  for (const position of positions.reverse()) lines.splice(position,1);
  lines.splice(positions.at(-1),0,...patch.removed);
  return lines.join("\n");
}
function restoreBrief(value, patch, removals, followup) {
  const reverted = followup ? undoFollowupBrief(value, patch) : undoPatch(value, patch);
  if (reverted === undefined) return undefined;
  const lines = reverted.split("\n");
  // A later independent confirmation can outlive the first approved reply.
  const heading = lines.indexOf("Open decisions");
  // Reopening a choice can leave only this reply in the confirmed section.
  if (heading > 0 && lines[0] === "Confirmed details" &&
      analysis.conditional.some(d => d.reopened && d.replacedPlaceholder) &&
      !lines.slice(1, heading).some(line => line.trim())) {
    lines.splice(1, 0, emptyDetails);
  }
  if (patch.removed[0] === emptyDetails && lines[1] === emptyDetails &&
      heading > 2 && lines.slice(2, heading).some(line => line.trim())) {
    lines.splice(1, lines[2] === "" ? 2 : 1);
  }
  for (const {line, before, after} of [...removals].reverse()) {
    const positions = Array.from({length:lines.length + 1}, (_, index) => index);
    const both = positions.filter(index => lines[index - 1] === before && lines[index] === after);
    const following = positions.filter(index => lines[index] === after);
    const preceding = positions.filter(index => lines[index - 1] === before);
    const match = [both, following, preceding].find(matches => matches.length === 1);
    if (!match) return undefined;
    lines.splice(match[0], 0, line);
  }
  return lines.join("\n");
}
function undoWarning(id) {
  const note = element("p", "Only the latest approval can be undone. Approving now removes the undo option for the previous decision. ", "note");
  note.id = id;
  const link = element("a", "Review the previous decision", "link");
  link.href = "#undoReply";
  note.append(link);
  return note;
}
function approve(question, answer, include) {
  const reply = answer.value.trim();
  if (!reply) { answer.focus(); notify("Enter the client’s reply before approving it."); return; }
  const plan = replyPlan(question, reply, include.checked);
  if (plan.error) { notify(plan.error); return; }
  latestReply = {question, resolved:plan.resolved, changedDate:Boolean(plan.conflict),
    brief:plan.briefPatch, removals:plan.removals, checklist:textPatch(el("checklist").value, plan.checklist)};
  if (include.checked) {
    latestReply.evidence = {items:[reply], label:"Approved reply", quote:reply, context:plan.linkedQuestion};
    analysis.approvals.push(latestReply.evidence);
  }
  question.closed = true;
  for (const f of plan.resolved) {
    f.reply = reply;
    f.linkedQuestion = plan.linkedQuestion;
  }
  el("brief").value = plan.brief;
  el("checklist").value = plan.checklist;
  el("lastReply").textContent = "Latest decision: " + reply;
  recordDecision("Approved reply — " + reply);
  el("replyHistory").hidden = false;
  drawFindings();
  drawQuestions();
  const nextAction = el("copyQs").disabled ? el("copyAll") : el("copyQs");
  nextAction.focus();
  refreshDraft();
  notify("Reply approved and added to the brief.");
}
function undoFollowupTasks(value, patch, sharedLines) {
  // Each selected follow-up is a separate checklist line. Manual tasks can
  // sit between them, but every approved line must still be identifiable.
  const lines = value.split("\n");
  const added = new Set(patch.added);
  const matches = new Set();
  for (const line of lines) {
    if (!added.has(line)) continue;
    if (matches.has(line)) return undefined;
    matches.add(line);
  }
  if (matches.size !== added.size) return undefined;
  const result = lines.filter(line => !added.has(line) || sharedLines.has(line));
  if (patch.removed.length && !sharedLines.size) {
    result.splice(lines.indexOf(patch.added[0]), 0, ...patch.removed);
  }
  return result.join("\n");
}
function undoReply() {
  const brief = restoreBrief(el("brief").value, latestReply.brief, latestReply.removals, latestReply.followup);
  const {evidence, checklist:patch} = latestReply;
  // Replace the approved block in place so a shared task keeps its position
  // relative to any manual entries the reviewer added afterward.
  const sharedLines = new Set();
  const entries = new Set(checklistEntries(el("checklist").value));
  for (const item of evidence?.items || []) {
    const task = listItemText("☐ ", item);
    if (hasOtherSource(item, evidence)) sharedLines.add(task);
    // A line patch can match the first line of an edited task. Never detach
    // its continuation when undoing an approval or a switched condition.
    else if ((patch.added.includes(task.split("\n")[0]) || conditionalChecklistEntries.has(item)) &&
             !entries.has(task)) {
      notify("The approved task was edited or removed. Restore the full task before undoing. Both drafts are unchanged.");
      return;
    }
  }
  const retained = patch.added.filter(line => sharedLines.has(line));
  let checklist = latestReply.followup
    ? undoFollowupTasks(el("checklist").value, patch, sharedLines)
    : undoPatch(el("checklist").value, retained.length ? {...patch, removed:retained} : patch);
  if (checklist !== undefined && evidence) {
    for (const item of evidence.items) {
      const line = listItemText("☐ ", item);
      if (!sharedLines.has(line) && conditionalChecklistEntries.has(item) && !patch.added.includes(line)) {
        // A conditional selection created this line before the reply and has since switched.
        checklist = undoPatch(checklist, {added:[line], removed:[]});
        if (checklist === undefined) break;
      }
    }
  }
  if (brief === undefined || checklist === undefined) {
    notify("Undo could not locate the approved text or its original place. The draft has been kept as edited.");
    return;
  }
  el("brief").value = brief;
  el("checklist").value = checklist;
  analysis.approvals = analysis.approvals.filter(entry => entry !== latestReply.evidence);
  for (const item of evidence?.items || []) {
    if (!hasOtherSource(item)) conditionalChecklistEntries.delete(item);
    else if (patch.added.includes(listItemText("☐ ", item)) && analysis.conditional.some(d => d.chosen === item)) {
      conditionalChecklistEntries.add(item);
    }
  }
  recordDecision("Undid “" + el("lastReply").textContent + "”");
  if (latestReply.followup) {
    const message = el("newMessage");
    if (!message.value.trim()) message.value = latestReply.followup;
    const newerDraft = message.value.trim() !== latestReply.followup;
    latestReply = undefined;
    el("replyHistory").hidden = true;
    el("followup").open = true;
    refreshDraft();
    message.focus();
    notify(newerDraft ? "Additions undone. Your newer message is unchanged." : "Additions undone. Review the message again.");
    return;
  }
  latestReply.question.closed = false;
  for (const finding of latestReply.resolved) {
    delete finding.reply;
    delete finding.linkedQuestion;
  }
  const restored = latestReply.question;
  if (latestReply.changedDate) demoDateRestored = true;
  latestReply = undefined;
  el("replyHistory").hidden = true;
  drawFindings();
  // A priority change can push the restored draft outside the visible three.
  if (!activeQuestions().includes(restored)) prioritizeQuestion(restored);
  else drawQuestions();
  const answer = el("answer-" + restored.id);
  if (answer) {
    answer.closest("details").open = true;
    answer.focus();
  } else el("copyQs").focus();
  refreshDraft();
  notify("Approval undone. The reply is back in draft.");
}
function drawQuestions() {
  const list = el("questions");
  list.replaceChildren();
  const ranked = rankedQuestions();
  const open = ranked.slice(0, 3);
  if (ranked.length > 3) {
    const queue = element("details");
    queue.append(element("summary", "Choose from " + (ranked.length - 3) + " more · only the top three are copied"));
    for (const q of ranked.slice(3)) {
      const row = element("div", undefined, "question-choice");
      const move = element("button", "Ask first", "link");
      move.onclick = () => {
        prioritizeQuestion(q);
        el("question-" + q.id).focus();
      };
      row.append(element("p", q.text.trim() || "Blank question", "quote"), move);
      if (q.draft?.trim()) row.append(element("span", " · Reply drafted", "note"));
      queue.append(row);
    }
    list.append(queue);
  }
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
      q.edited = true;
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
      approveButton.removeAttribute("aria-describedby");
      q.draft = answer.value;
      q.include = check.checked;
      preview.hidden = !answer.value.trim();
      if (preview.hidden) return;
      const plan = replyPlan(q, answer.value.trim(), check.checked);
      preview.replaceChildren(element("strong", "Proposed changes"));
      if (plan.error) {
        preview.append(element("p", plan.error));
        return;
      }
      if (plan.conflict) preview.append(element("p", plan.conflict));
      else if (q.dateChange) preview.append(element("p", snapshot === judgeSample
        ? "Same launch date. Try 11 March to see a date change and undo it."
        : "Same launch date. Approval records the new wording."));
      preview.append(element("p", plan.decision, "quote"),
        element("p", plan.checklist !== el("checklist").value ? "Checklist: add this reply as a launch item." : "Checklist: no change."));
      for (const row of BriefReady.compareScope(answer.value, el("checklist").value)) {
        if (row.kind !== "review") preview.append(element("p", comparisonLabels[row.kind] + " — " + row.text, "note"));
      }
      if (latestReply) {
        const warning = undoWarning("undo-warning-" + q.id);
        preview.append(warning);
        approveButton.setAttribute("aria-describedby", warning.id);
      }
    };
    answer.oninput = check.onchange = updatePreview;
    input.addEventListener("input", updatePreview);
    row.refreshPreview = updatePreview;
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
  pointerSelection = correction = latestReply = undefined;
  demoDateRestored = false;
  conditionalChecklistEntries.clear();
  el("sourceCorrection").hidden = true;
  el("replyHistory").hidden = true;
  analysis = BriefReady.review(raw);
  analysis.approvals = [];
  analysis.lastDraftOrder = analysis.findings.length;
  el("events").replaceChildren();
  recordDecision("Reviewed request · " + analysis.findings.length + " findings");
  el("newMessage").value = "";
  el("followup").open = el("history").open = false;
  updateRequestState();
  el("source").textContent = raw;
  el("quoteNote").hidden = !analysis.hasQuotedHistory;
  el("returnFinding").hidden = true;
  el("output").hidden = false;
  el("jumpBrief").hidden = false;
  el("jumpEvidence").hidden = false;
  el("sourceBox").hidden = false;
  drawFindings();
  const confirmed = analysis.findings.filter(f => f.status === "Confirmed");
  const unresolved = analysis.findings.filter(f => f.status !== "Confirmed");
  el("brief").value = ["Confirmed details", ...confirmed.map(confirmedLine), ...(confirmed.length ? [] : [emptyDetails]), "", "Open decisions", ...unresolved.map(unresolvedLine)].join("\n");
  el("checklist").value = analysis.items.map(item => "☐ " + item).join("\n");
  analysis.initial = {brief:el("brief").value,checklist:el("checklist").value};
  toggleComparison(false, false);
  el("checklist").placeholder = "No launch deliverables confirmed yet.";
  drawQuestions();
  drawConditions();
  refreshDraft();
  (raw === judgeSample ? el("guideNext") : el("review-heading")).focus();
  // Focus and the finding count announce the review. Keep the viewport
  // clear for the first action, especially on small screens.
  clearTimeout(timer);
  el("notice").textContent = "";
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
// Preview uses a separate review so exploring wording never edits an approved draft.
let previewTimer;
let variant = 0;
function previewRequest() {
  if (analysis) return;
  const raw = el("request").value;
  const example = !raw.trim();
  el("previewJump").textContent = example ? "Try changing one word ↓" : "See scope preview ↓";
  const long = raw.length > 1500;
  const wording = ["Maybe add a blog.", "Add a blog.", "Skip the blog."];
  const message = example ? "Build a gallery. " + wording[variant] + " Launch on 8 March." : raw;
  const phrases = el("phrases");
  phrases.replaceChildren();
  el("variants").hidden = !example || long;
  el("openPreview").hidden = long;
  el("openPreview").textContent = example ? "Review this example →" : "Open full review →";
  el("total").textContent = long ? "Long request" : example ? "Example" : "Your request";
  el("preview").querySelector(".caption").hidden = long;
  el("miniTasks").replaceChildren();
  el("taskCount").textContent = "";
  if (long) {
    el("impact").textContent = raw.length > requestLimit ? "Shorten your request to review it." : "Select Review request to analyse the complete message.";
    return;
  }
  const result = BriefReady.review(message);
  const quotes = result.findings.filter(f => f.quote);
  const visible = quotes.slice(0, 6);
  function explain(f) {
    phrases.querySelectorAll("button").forEach((button, i) =>
      button.setAttribute("aria-pressed", String(visible[i] === f)));
    const reason = f.items?.length ? "Included in the launch checklist."
      : f.label === "Scope restriction or deferral" ? "Kept out of the launch checklist."
      : f.status === "Unclear" ? "Ask the client before committing."
      : "Recorded in the brief as a detail.";
    el("impact").textContent = f.label + " · " + reason;
  }
  for (const f of visible) {
    const button = element("button", f.quote, f.status === "Unclear" ? "uncertain" : f.items?.length ? "included" : "detail");
    button.onclick = () => explain(f);
    phrases.append(button, " ");
  }
  if (quotes.length > visible.length) phrases.append(element("p", "+" + (quotes.length - visible.length) + " more in full review", "note"));
  if (visible.length) explain(visible[example ? 1 : 0]);
  else el("impact").textContent = "No clear request found. Try adding a specific task.";
  [...el("variants").children].forEach((button, i) => {
    button.setAttribute("aria-pressed", String(i === variant));
    button.onclick = () => { variant = i; previewRequest(); };
  });
  el("taskCount").textContent = "Launch checklist · " + result.items.length;
  for (const item of result.items.slice(0, 4)) el("miniTasks").append(element("li", item));
  if (result.items.length > 4) el("miniTasks").append(element("li", "+" + (result.items.length - 4) + " more in full review", "note"));
  el("openPreview").onclick = () => {
    if (el("request").value !== raw) return previewRequest();
    if (example) el("request").value = message;
    runReview();
  };
}
previewRequest();
function updateRequestState() {
  clearTimeout(previewTimer);
  if (!analysis) previewTimer = setTimeout(previewRequest, 180);
  const request = el("request");
  const raw = request.value;
  const hasDraft = Boolean(analysis || raw.trim());
  el("round3Sample").hidden = hasDraft;
  el("freshDemo").hidden = !hasDraft;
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
    el("printBrief").textContent = changed ? "Print previous brief" : "Print / Save PDF";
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
el("round3Sample").onclick = () => {
  if (analysis || el("request").value.trim()) return el("freshDemo").click();
  loadSample(judgeSample, "final round");
  runReview();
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

// Capture before pointer focus can collapse the range. Keyboard activation reads
// the current range instead of reusing a selection from an earlier interaction.
el("correctSelection").onpointerdown = () => { pointerSelection = captureSelection(); };
el("correctSelection").onpointercancel = () => { pointerSelection = undefined; };
el("correctSelection").onclick = event => {
  const span = event.detail ? pointerSelection : captureSelection();
  pointerSelection = undefined;
  correctSpan(span);
};
function correctSpan(selection) {
  if (!selection) { notify("Select words in the reviewed request first."); return; }
  const overlaps = analysis.findings.filter(f => selection.start < f.end && selection.end > f.start);
  if (overlaps.length > 1 || overlaps.some(f => f.reply || analysis.conditional.some(d => d.findings.includes(f)))) {
    notify("Select words from a single unresolved or confirmed finding outside a conditional decision.");
    return;
  }
  openCorrection(selection, overlaps[0]);
}
el("cancelCorrection").onclick = () => {
  pointerSelection = undefined;
  window.getSelection().removeAllRanges();
  el("source").textContent = snapshot;
  el("returnFinding").hidden = true;
  el("sourceCorrection").hidden = true;
  if (snapshot === judgeSample) syncGuideAction();
  el("correctSelection").focus();
};
el("sourceCorrection").onsubmit = saveCorrection;
el("undoReply").onclick = undoReply;

let guideStep;
function syncGuideAction() {
  if (!guideStep) return;
  let [label, action] = guideStep;
  if (!el("sourceCorrection").hidden) {
    const isMap = el("correctionQuote").textContent === "browse the stall map";
    if (isMap && el("correctionType").value === "deliverable") {
      label = "Save map task";
      action = () => el("sourceCorrection").requestSubmit();
    } else {
      label = "Review finding";
      action = () => el("correctionType").focus();
    }
  }
  if (el("guideNext").textContent !== label) el("guideNext").textContent = label;
  el("guideNext").onclick = action;
}
function updateWalkthrough(counts) {
  el("judgeWalkthrough").hidden = snapshot !== judgeSample;
  el("guideNav").hidden = snapshot !== judgeSample;
  if (snapshot !== judgeSample) return;
  const map = "browse the stall map";
  const corrected = analysis.findings.some(f => f.items.includes(map));
  const choice = analysis.conditional[0]?.chosen;
  const issue = item => {
    if (!item) return "";
    const count = counts.get("☐ " + item);
    if (!count) return "Missing or reworded. Check the original task before restoring it.";
    return count > 1 ? "Duplicate task. Keep one copy in the checklist." : "";
  };
  const sourceIssue = issue(corrected && map);
  const choiceIssue = issue(choice);
  const sourceDone = corrected && !sourceIssue;
  const setStatus = (id, text) => {
    if (el(id).textContent !== text) el(id).textContent = text;
  };
  setStatus("guideSourceResult", sourceIssue || (sourceDone ? "The selected phrase is in the launch checklist." : ""));
  setStatus("guideConditionResult", choiceIssue || (choice ? "Launch option selected: " + choice
    : analysis.conditional[0]?.reopened ? "Decision reopened. Choose the email link again to continue." : ""));
  function checkTask(item) {
    if (counts.has("☐ " + item)) {
      el("checklist").focus();
      notify("Duplicate task. Keep one copy of “" + item + "”.");
      return;
    }
    el("missingTasks").open = true;
    el("missingTasks").querySelector("summary").focus();
  }
  const dateApproved = latestReply?.question?.dateChange;
  const sameDate = dateApproved && !latestReply.changedDate;
  const dateUnavailable = !dateApproved && !walkthroughDate();
  setStatus("guideReply", dateApproved ? "Go to undo" : dateUnavailable ? "Open a fresh demo in a new tab" : "Preview a date change");
  setStatus("guideReplyResult", sameDate ? "8 March was reconfirmed. Undo this reply and try 11 March."
    : dateApproved ? "Date change approved. Undo to restore 8 March."
    : dateUnavailable ? "The original launch date is no longer available for this step. Your edits will stay in this tab."
    : demoDateRestored ? "Original date restored." : "");
  const completed = Number(sourceDone) + Number(Boolean(choice) && !choiceIssue) + Number(demoDateRestored && !dateApproved);
  el("guideProgress").value = completed;
  setStatus("guideCount", completed + " of 3");
  el("guideCompare").hidden = completed < 3 && !dateApproved;
  guideStep = dateApproved ? [sameDate ? "Undo reply" : "Undo date change", () => {
      undoReply();
      if (!latestReply && !el("revisionPanel").hidden) toggleComparison(true);
    }]
    : sourceIssue ? ["Check map task", () => checkTask(map)]
    : choiceIssue ? ["Check scope task", () => checkTask(choice)]
    : !sourceDone ? ["Select map phrase", () => {
      const phrase = "browse the stall map";
      const start = snapshot.indexOf(phrase);
      correctSpan({start, end:start + phrase.length});
      if (!el("sourceCorrection").hidden && el("correctionQuote").textContent === phrase) {
        el("correctionType").value = "deliverable";
        previewCorrection();
      }
    }]
    : !choice ? ["Choose scope", () => el("conditionalHeading").focus()]
    : dateUnavailable && !demoDateRestored ? ["New demo tab ↗", () => el("freshDemo").click()]
    : !demoDateRestored ? ["Review date", () => el("guideReply").click()]
    : ["View brief", () => el("brief").focus()];
  syncGuideAction();
}
el("guideSource").onclick = () => el("source").focus();
function walkthroughDate() {
  return analysis.findings.find(f => f.field === "schedule" && f.status === "Confirmed" && !f.reply);
}
el("guideReply").onclick = () => {
  if (latestReply?.question?.dateChange) {
    el("undoReply").focus();
    return;
  }
  const date = walkthroughDate();
  if (date) {
    const firstPreview = !analysis.questions.some(q => q.id === date.id);
    el("change-date-" + date.id).click();
    const answer = el("answer-" + date.id);
    if (firstPreview && answer && !answer.value) {
      answer.value = "Launch on 11 March.";
      answer.dispatchEvent(new Event("input", {bubbles:true}));
    }
  }
  else el("freshDemo").click();
};

function recordDecision(text) {
  el("events").append(element("li", text));
}
// Cancel identical lines one occurrence at a time, preserving the order of
// unmatched lines on each side. No quadratic diff table for large requests.
function unmatchedLines(left, right) {
  const remaining = new Map();
  for (const line of right) remaining.set(line, (remaining.get(line) || 0) + 1);
  return left.filter(line => {
    const count = remaining.get(line);
    if (!count) return true;
    remaining.set(line,count - 1);
    return false;
  });
}
function drawComparisonOfDrafts() {
  if (el("revisionPanel").hidden) return;
  const target = el("revisionLines");
  target.replaceChildren();
  const lines = value => value.split("\n").filter(line => line.trim());
  for (const [field,title] of [["checklist","Launch checklist"],["brief","Brief"]]) {
    const before = lines(analysis.initial[field]);
    const after = lines(el(field).value);
    const removed = unmatchedLines(before, after);
    const added = unmatchedLines(after, before);
    if (!removed.length && !added.length) continue;
    const group = element("section");
    group.append(element("h4", title));
    const columns = element("div",undefined,"revision-columns");
    for (const [label,entries] of [["Removed",removed],["Added",added]]) {
      const column = element("div");
      column.append(element("strong",label + " · " + entries.length));
      if (!entries.length) column.append(element("p","None","note"));
      else {
        const list = element("ul");
        for (const entry of entries) list.append(element("li",entry.replace(/^☐ /,"")));
        column.append(list);
      }
      columns.append(column);
    }
    group.append(columns);
    target.append(group);
  }
  if (!target.childElementCount) target.append(element("p","No lines added or removed. Blank lines and changes in order are ignored."));
}
function toggleComparison(open, focus = true) {
  el("revisionPanel").hidden = !open;
  el("compareDraft").setAttribute("aria-expanded", String(open));
  el("compareDraft").textContent = open ? "Hide changes" : "Compare drafts";
  if (open) drawComparisonOfDrafts();
  else el("revisionLines").replaceChildren();
  if (focus) {
    const destination = el(open ? "revisionHeading" : "compareDraft");
    destination.focus({preventScroll:true});
    destination.scrollIntoView({block:"start"});
  }
}
el("compareDraft").onclick = () => toggleComparison(el("revisionPanel").hidden);
el("guideCompare").onclick = () => toggleComparison(true);
el("closeRevision").onclick = () => toggleComparison(false);
function drawEvidence() {
  const sources = new Map();
  const register = (item, source) => {
    const line = listItemText("☐ ", item);
    if (!sources.has(line)) sources.set(line, []);
    sources.get(line).push(source);
  };
  for (const f of analysis.findings) {
    for (const item of f.items) register(item, f);
  }
  for (const entry of analysis.approvals) {
    for (const item of entry.items) register(item, entry);
  }
  const lines = checklistEntries(el("checklist").value);
  const counts = new Map();
  for (const line of lines) counts.set(line, (counts.get(line) || 0) + 1);
  const absent = [...sources.keys()].filter(line => !counts.has(line));
  const missing = el("missingTasks");
  missing.hidden = !absent.length;
  if (missing.hidden) missing.open = false;
  missing.querySelector("summary").textContent = absent.length + (absent.length === 1 ? " task missing" : " tasks missing") + " or reworded";
  const missingRows = el("missingRows");
  missingRows.replaceChildren();
  function showMissing() {
    if ((!missing.open && absent.length > 12) || missingRows.childElementCount) return;
    // Match the first line separately so an indented note cannot turn a
    // still-present task into a duplicate through the restore action.
    const edited = new Map();
    const checklist = el("checklist");
    let offset = 0;
    for (const entry of lines) {
      const start = checklist.value.indexOf(entry, offset);
      offset = start + entry.length;
      if (entry.includes("\n")) edited.set(entry.split("\n", 1)[0], {start, end:offset});
    }
    for (const line of absent) {
      const row = element("div",undefined,"missing-row");
      const match = edited.get(line.split("\n", 1)[0]);
      if (match) {
        const review = element("button","Review edited task","secondary");
        row.append(element("strong",line.slice(2)),review);
        review.onclick = () => {
          checklist.focus();
          checklist.setSelectionRange(match.start, match.end);
          notify("This task has additional or changed lines. Check the highlighted entry before editing.");
        };
        missingRows.append(row);
        continue;
      }
      const restore = element("button","Restore task","secondary");
      row.append(element("strong",line.slice(2)),restore);
      restore.onclick = () => {
        checklist.value = addChecklist(checklist.value,line);
        recordDecision("Restored checklist entry — " + line.slice(2));
        refreshDraft();
        (missing.hidden ? el("evidenceTitle") : missing.querySelector("summary")).focus();
        notify("Task restored. Your other checklist entries are unchanged.");
      };
      missingRows.append(row);
    }
  }
  missing.ontoggle = showMissing;
  showMissing();
  const list = el("taskSources");
  list.replaceChildren();
  let linked = 0;
  for (const line of lines) if (counts.get(line) === 1 && sources.has(line)) linked++;
  function appendTask(line) {
    const matches = sources.get(line) || [];
    const duplicate = counts.get(line) > 1;
    const row = element("div", undefined, "task-source");
    row.append(element("strong", line.replace(/^☐ /,"")));
    if (!matches.length || duplicate) {
      row.classList.add("unlinked");
      row.append(element("span", duplicate ? "Duplicate · check wording" : "No exact match · check with client"));
    } else {
      for (const source of matches) {
        const detail = element("details");
        const label = source.id === undefined ? source.label : source.draftOrder ? "Source correction"
          : source.label === "Selected launch option" ? "Selected option" : "Original request";
        detail.append(element("summary", label));
        if (source.context) detail.append(element("p",source.context,"note"));
        if (label === "Selected option") {
          const decision = analysis.conditional.find(d => d.findings.includes(source));
          if (decision) detail.append(element("p","If " + decision.condition,"note"));
        }
        detail.append(element("blockquote",source.quote));
        if (source.id !== undefined) {
          const jump = element("button","Show in request","link");
          jump.onclick = () => showSource(source,jump);
          detail.append(jump);
        }
        row.append(detail);
      }
    }
    list.append(row);
  }
  let cursor = 0;
  const more = element("button", "Show more tasks", "secondary");
  function showBatch() {
    more.remove();
    const batch = lines.slice(cursor, cursor + 12);
    batch.forEach(appendTask);
    cursor += batch.length;
    if (cursor < lines.length) {
      more.textContent = "Show more tasks (" + (lines.length - cursor) + " remaining)";
      list.append(more);
    }
  }
  more.onclick = () => {
    const first = cursor;
    showBatch();
    const row = list.children[first];
    row.tabIndex = -1;
    row.focus();
  };
  showBatch();
  el("evidenceCount").textContent = absent.length
    ? [linked + " matched", lines.length > linked ? (lines.length - linked) + " to check" : "", absent.length + " missing or edited"].filter(Boolean).join(" · ")
    : linked + " of " + lines.length + " matched";
  el("evidenceCount").classList.toggle("needs-check", Boolean(absent.length || linked < lines.length));
  el("evidenceHint").textContent = !lines.length && !absent.length ? "Add a confirmed deliverable to see its source."
    : "Expand a match to check the wording. Matching text alone doesn’t prove client approval.";
  return {count: lines.length, missingCount:absent.length, counts};
}
function refreshDraft() {
  if (!analysis) return;
  drawComparisonOfDrafts();
  if (!el("sourceCorrection").hidden) previewCorrection();
  const {count, missingCount, counts} = drawEvidence();
  updateWalkthrough(counts);
  const checks = el("checks");
  checks.replaceChildren();
  const add = (title, status, ok) => {
    const item = element("div", undefined, ok ? "checked" : "pending");
    item.append(element("strong", title), element("span", status));
    checks.append(item);
  };
  add("Deliverables", missingCount ? missingCount + " missing or edited" : count ? count + " listed" : "None listed", count && !missingCount);
  for (const [field,title] of Object.entries({schedule:"Launch date",budget:"Budget",content:"Content",approval:"Sign-off"})) {
    const facts = analysis.findings.filter(f => f.field === field);
    const open = facts.some(f => !f.reply && f.status !== "Confirmed");
    add(title, !facts.length ? "Not detected" : open ? "Needs review" : facts.some(f => f.reply) ? "Reply recorded" : "Recorded", facts.length && !open);
  }
  const pending = analysis.conditional.filter(d => !d.chosen).length;
  if (analysis.conditional.length) add("Conditions", pending ? pending + " undecided" : "Resolved", !pending);
  drawComparison();
  for (const row of el("questions").children) row.refreshPreview?.();
}
el("checklist").oninput = el("brief").oninput = refreshDraft;

const comparisonLabels = {new:"Possible addition", existing:"Already listed", review:"Review manually"};
const followupWarning = undoWarning("followupUndoWarning");
followupWarning.hidden = true;
el("changeActions").before(followupWarning);
function updateFollowupApproval(selected) {
  const approve = el("acceptItems");
  approve.disabled = !selected.size;
  followupWarning.hidden = !latestReply || approve.disabled;
  if (followupWarning.hidden) approve.removeAttribute("aria-describedby");
  else approve.setAttribute("aria-describedby", followupWarning.id);
}
let pendingComparison;
function drawComparison() {
  const box = el("comparison");
  const message = el("newMessage").value.trim();
  const current = el("checklist").value;
  // Brief edits do not change the proposed tasks. A changed checklist can
  // invalidate individual picks, and a new client message resets every pick.
  const prior = pendingComparison?.message === message ? pendingComparison : undefined;
  if (prior?.current === current) return updateFollowupApproval(prior.selected);
  const rows = BriefReady.compareScope(message, current);
  const eligible = new Set(rows.filter(row => row.kind === "new").map(row => row.text));
  const selected = new Set([...(prior?.selected || [])].filter(item => eligible.has(item)));
  pendingComparison = {message, current, selected};
  box.replaceChildren();
  el("changeActions").hidden = !rows.length;
  updateFollowupApproval(selected);
  if (!rows.length) return;
  box.append(element("p", "Matches use wording, not meaning. Select only agreed additions. Dates and removals need separate review.", "note"));
  for (const row of rows) {
    const line = element(row.kind === "new" ? "label" : "p", undefined, "comparison-line");
    if (row.kind === "new") {
      const input = element("input");
      input.type = "checkbox";
      input.checked = selected.has(row.text);
      input.onchange = () => {
        if (input.checked) selected.add(row.text);
        else selected.delete(row.text);
        updateFollowupApproval(selected);
      };
      line.append(input);
    }
    line.append(element("strong", comparisonLabels[row.kind]), " — " + row.text);
    box.append(line);
  }
  el("copyChanges").onclick = event => copy(["Scope comparison for review", ...rows.map(row => comparisonLabels[row.kind] + " — " + row.text)].join("\n"), event.currentTarget);
  el("acceptItems").onclick = () => {
    if (current !== el("checklist").value || message !== el("newMessage").value.trim()) return drawComparison();
    if (!selected.size) return;
    const before = el("brief").value;
    if (!hasDecisionHeading(before.split("\n"))) {
      notify(headingHint);
      el("brief").focus();
      return;
    }
    const items = [...selected];
    const after = insertBriefLine(before, items.map(item => "Approved addition — " + item).join("\n"), false);
    const next = items.reduce((draft,item) => addChecklist(draft, "☐ " + item), current);
    pendingComparison = undefined;
    latestReply = {followup:message, brief:textPatch(before,after), checklist:textPatch(current,next), removals:[]};
    latestReply.evidence = {items, label:"Approved follow-up", quote:message};
    analysis.approvals.push(latestReply.evidence);
    el("brief").value = after;
    el("checklist").value = next;
    el("lastReply").textContent = "Approved additions — " + items.join(", ");
    recordDecision(el("lastReply").textContent);
    el("replyHistory").hidden = false;
    refreshDraft();
    el("undoReply").focus();
    notify("Selected additions approved. Other requests are unchanged.");
  };
}
el("newMessage").oninput = drawComparison;
el("tryChange").onclick = () => {
  if (el("newMessage").value.trim() && !confirm("Replace the follow-up message with an example?")) return;
  el("newMessage").value = "Can you also add online payments and a customer dashboard? Maybe add a blog.";
  drawComparison();
  el("newMessage").focus();
};
for (const [title, text] of [
  ["Venue directory", "Build a directory. Visitors can explore the venue. If funding clears, add a booking form. Otherwise use a contact link. Launch on 9 August."],
  ["Conflicting dates", "Build a portfolio. Launch on 8 March. Launch on 11 March."],
  ["Expanding scope", "Build a gallery. Add online payments. Launch on 12 June."],
  ["Funding pending", "If funding clears, build a booking page, otherwise add a contact form."],
  ["Changed plans", "Build a gallery. Actually, skip it. Add a newsletter. No online payments."]
]) {
  const button = element("button", title, "link");
  button.onclick = () => loadSample(text, title);
  el("scenarios").append(button);
}
function preparePrint() {
  if (!analysis) return;
  const sheet = el("printSheet");
  sheet.replaceChildren(element("p", "BriefReady   /   Project brief", "print-brand"));
  for (const [title, content] of [
    ["Scope and decisions", el("brief").value],
    ["Deliverables", el("checklist").value || "To be confirmed"],
    ["Questions for the client", questionText()]
  ]) {
    if (content) sheet.append(element("h2", title), element("p", content));
  }
  document.body.classList.add("print-ready");
}
window.addEventListener("beforeprint", preparePrint);
el("printBrief").onclick = () => {
  preparePrint();
  window.print();
};
// Only the fixed example can be launched by URL. Drafts stay in their own tab.
if (new URLSearchParams(location.search).get("demo") === "round3" && !el("request").value) {
  el("round3Sample").click();
}
