/* One finding refers to one span in the unmodified request. */
(function () {
  "use strict";
  const deliverable = /\b(?:page|pages|websites?|sites?|apps?|portals?|dashboards?|downloads?|pdfs?|search|ordering|checkout|bookings?|forms?|blogs?|galleries|gallery|directories|directory|newsletter|maps?|logos?|profiles?|catalog(?:ue)?s?|payments?|logins?|registration|filters?|reports?|uploads?|calendars?|integrations?|cart|menus?|shop|portfolio|screens?|subscriptions?|accounts?)\b/i;
  const scopeVerb = /^(?:please\s+)?(?:(?:we|i)\s+(?:would\s+like|want|need)|(?:we['’]d|i['’]d)\s+like|our team\s+(?:needs|wants|requires)|(?:the\s+(?:site|app|website|product|page)\s+)?(?:must|shall|needs? to|should)|need|want|build|create|include|add|provide|implement|design|develop|allow|enable|integrate|support|display|show|use|make|deliver|set up)\b/i;
  const vague = /\b(?:modern|simple|quickly|asap|soon|user[- ]friendly|clean|sleek|fast|professional|intuitive|beautiful|easy to use)\b/i;
  const approvalCondition = /\b(?:subject to|pending|conditional on|contingent on)\s+(?:(?:client|team|budget|final|written|sponsor)\s+)*approval\b/i;
  const decisionCondition = /\b(?:once|after|when)\s+(?:(?:the|our|their)\s+)?(?:(?:client|customer|sponsor|owner|team)\s+(?:signs?\s+off|approves?|gives?\s+(?:the\s+)?(?:go-ahead|approval))|(?:funding|budget|approval)\s+(?:is|has been|comes?)\s*(?:secured|confirmed|approved|through)?)\b/i;
  const hedge = /\b(?:maybe|perhaps|might|could|possibly|optional|potentially|unsure|if|unless|depending|either|or|consider(?:ing)?|undecided|tbd|not sure|up in the air|would be nice|nice to have)\b/i;
  const investigation = /^(?:please\s+)?(?:(?:(?:i|we)\s+(?:need|want)|our team\s+(?:needs|wants))\s+to\s+)?(?:explore|investigate|evaluate|look into|decide|discuss|check|confirm)\b/i;
  function tentative(text) {
    return approvalCondition.test(text) || decisionCondition.test(text) || hedge.test(text) || /\bwhether\b/i.test(text) || investigation.test(text) || /\bmay\s+(?:(?:also|potentially|still|only)\s+)?(?:be|need|want|add|include|launch|go|require|use|supply|send|build|have|provide|publish|change|deliver)\b/i.test(text);
  }
  const negative = /\b(?:neither|no|not|never|without|exclude|skip|omit|scratch|avoid|later|defer(?:red)?|phase (?:2|two)|future phase|don['’]t|won['’]t|can['’]t|cannot|isn['’]t)\b/i;
  const assetAction = /\b(?:send|supply|provide|write|prepare|share|deliver|own|supplies|provides|sends|writes|prepares|shares|delivers|owns)\b/i;
  const asset = /\b(?:copy|text|photos?|images?|logo|content|pdf|assets?|files?|materials?)\b/i;
  const actor = /\b(?:we|i|client|team|designer|agency|you|owner|vendor|freelancer)\b/i;
  function statesAssetDelivery(sentence) {
    // An offer, a question or a promise to ask someone else does not assign delivery.
    const subject = /^(?:(?:the|our|your)\s+)?(?:we|i|client|team|designer|agency|you|owner|vendor|freelancer)(?:['’]ll|\s+(?:will|shall|agrees? to|has agreed to))?\s+/i.exec(sentence);
    if (!subject) return false;
    const predicate = sentence.slice(subject[0].length);
    const action = predicate.match(assetAction);
    if (!action || action.index !== 0 || /^owns?$/i.test(action[0])) return false;
    const object = predicate.slice(action[0].length).trimStart();
    const material = object.match(asset);
    if (!material) return false;
    return /^(?:(?:you|us)\s+)?(?:(?:all|a|an|the|our|your|my|their|some|existing|final|edited|new|updated|brand|menu|website|site|product|event|staff|profile|downloadable|original|written)\s+)*$/i.test(object.slice(0, material.index));
  }
  const launch = /\b(?:launch|go live|go-live|publish|live by|release date|deadline)\b/i;
  const date = /\b(?:\d{4}-\d{2}-\d{2}|\d{1,2}[/-]\d{1,2}(?:[/-]\d{2,4})?|(?:\d{1,2}(?:st|nd|rd|th)?\s+)?(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)(?:\s+\d{1,2})?|monday|tuesday|wednesday|thursday|friday|saturday|sunday|tomorrow|next week)\b/i;
  const acceptance = /\b(?:sign[- ]?off|acceptance criteria|approved (?:when|by)|complete when|done when)\b/i;
  const budgetSubject = /^(?:(?:our|the|my)\s+)?(?:project\s+)?budget\b(?=\s*(?:[:?.!]|$|(?:is|was|of|could|might|may|will|has|should|needs)\b))/i;
  const statedBudget = /^(?:(?:our|the|my)\s+)?(?:project\s+)?budget\s*(?::|is\b|of\b)\s*(?:(?:capped at|up to|at most)\s+)?(?:INR|USD|EUR|GBP|[$£€₹])\s*\d+(?:,\d{2,3})*(?:\.\d{1,2})?[.!]?$/i;
  const fields = {
    scope: ["Launch scope", "Which pages or features must be included at launch?", 0],
    schedule: ["Launch date", "What date should the project go live?", 1],
    pdf: ["PDF ownership", "Who will prepare the downloadable PDF?", 2],
    budget: ["Project budget", "What budget and currency should we use for the estimate?", 2],
    content: ["Content ownership", "Who will supply the project content?", 3],
    style: ["Design reference", "Which examples show the look or experience you want?", 4],
    approval: ["Sign-off", "Who will approve the work, and what will count as complete?", 5],
    detail: ["Project detail", "What should the brief say about this point?", 6]
  };

  function clauses(source, offset = 0) {
    const spans = [];
    // Split independent statements. A question or condition can govern its whole sentence.
    // Keep decimal amounts together so the evidence includes the entire value.
    for (const match of source.matchAll(/(?:[^.!?;\n]|(?<=\d)\.(?=\d))+[.!?]?/g)) {
      const sentence = match[0];
      let startIndex = 0;
      function append(endIndex) {
        const piece = sentence.slice(startIndex, endIndex);
        const trimmed = piece.trim();
        if (trimmed) {
          const start = offset + match.index + startIndex + piece.indexOf(trimmed);
          spans.push({quote: trimmed, start, end: start + trimmed.length});
        }
      }
      if (!sentence.trimEnd().endsWith("?") && !approvalCondition.test(sentence) && !decisionCondition.test(sentence) && !/\b(?:if|unless|depending)\b/i.test(sentence)) {
        const boundary = /(?:,\s*|\s+)(but|and)\s+(?=(?:add|include|build|create|use|launch|make|keep|leave|we|i|do not|don['’]t|maybe|exclude|defer|please)\b)|,\s*but\s+(?=[^,;]+\bis\s+(?:still\s+)?up in the air\b)|,\s*(?=(?:maybe|perhaps|do not|don['’]t|we will|we['’]ll)\b)/gi;
        for (const separator of sentence.matchAll(boundary)) {
          const left = sentence.slice(startIndex, separator.index);
          const next = separator.index + separator[0].length;
          // Keep "I will supply the photos and create ..." with its stated owner.
          if (/^(?:build|create)\b/i.test(sentence.slice(next)) &&
              !/^(?:please\s+)?(?:build|create|add|include|design|deliver|develop|implement)\b/i.test(left.trimStart())) continue;
          // A shared modal or negation can govern both verbs in a coordinated request.
          if (separator[1]?.toLowerCase() === "and" && (tentative(left) || negative.test(left)) &&
              !/^(?:we|i)\b/i.test(sentence.slice(next))) continue;
          append(separator.index);
          startIndex = next;
        }
      }
      append(sentence.length);
    }
    return spans;
  }

  function simpleDeliverable(text) {
    const words = text.replace(/[.!]$/, "").split(/\s+/);
    return words.length <= 7 && (words.length === 1 || /^(?:an?|the)\s/i.test(text)) &&
      words.every(word => /^[\p{L}\d-]+$/u.test(word)) && deliverable.test(words.at(-1)) &&
      !/\b(?:is|was|can|can’t|will|would|may|pending|existing|already)\b/i.test(text);
  }

  function classify(span, listKind) {
    const afterLaunchPrefix = span.quote.replace(/^(?:for|at)\s+launch[,:]?\s+/i, "");
    const s = deliverable.test(afterLaunchPrefix) && (scopeVerb.test(afterLaunchPrefix) || tentative(afterLaunchPrefix))
      ? afterLaunchPrefix : span.quote;
    const requestedDownload = scopeVerb.test(s) && /\b(?:provide|include|add|build|create)\s+(?:an? |the )?PDF download\b/i.test(s);
    const ownsAsset = !requestedDownload && actor.test(s) && assetAction.test(s) && asset.test(s);
    const assetDeadline = /\b(?:copy|text|photos?|images?|content|assets?)\s+(?:delivery\s+)?(?:deadline|due)\b|\bdeadline\s+for\s+(?:the\s+)?(?:copy|text|photos?|images?|content|assets?)\b/i.test(s);
    let field = "detail";
    if (ownsAsset) field = /\bpdf\b/i.test(s) ? "pdf" : "content";
    else if (assetDeadline) field = "detail";
    else if (launch.test(s)) field = "schedule";
    else if (acceptance.test(s)) field = "approval";
    else if (deliverable.test(s)) field = "scope";
    else if (vague.test(s)) field = "style";
    const result = { ...span, field, status: "Unclear", label: fields[field][0], items: [] };
    if (listKind === "optional") return result;
    if (budgetSubject.test(s)) {
      return {...result, field:"budget", label:fields.budget[0],
        status:statedBudget.test(s) ? "Confirmed" : "Unclear"};
    }
    if (s.endsWith("?") || tentative(s)) return result;
    const completedWork = /^(?:the|our)\s+[^,]+?\s+(?:launched|went live|(?:was|were) (?:completed|finished|done|launched))\s+(?:on|by|in)\s+(.+?)\s*[.!]?$/i.exec(s);
    if ((field === "scope" || field === "schedule") && completedWork &&
        completedWork[1].match(date)?.[0] === completedWork[1] && !negative.test(s)) {
      return {...result, field:"detail", label:"Completed work", status:"Confirmed"};
    }
    if (field === "schedule" && /\b(?:original(?:ly)?|previous(?:ly)?|former(?:ly)?|old|had planned|used to|was (?:planned|scheduled|expected)|no longer)\b/i.test(s)) {
      return {...result, label:"Launch date to reconfirm"};
    }
    if (field === "scope" && /\bneither\b.+\bnor\b/i.test(s)) {
      return {...result, label:"Scope restriction or deferral", status:"Confirmed"};
    }
    const exclusion = /^(?:(?:please|but)\s+)*(?:do not|don['’]t|never|exclude|skip|omit|scratch|avoid|defer|leave|no(?!\s+(?:idea|decision|information|details)))\b/i;
    const keepForLater = /^(?:please\s+)?keep\s+.+\s+for\s+(?:later|phase (?:2|two)|a future phase)[.!]?$/i;
    if (field === "scope" && negative.test(s) && (exclusion.test(s.replace(/^actually[,\s]+/i, "")) || keepForLater.test(s))) {
      // Preserve the client's wording for exclusions without turning it into a launch task.
      return {...result, label: "Scope restriction or deferral", status: "Confirmed"};
    }
    if (negative.test(s)) return result;
    if (assetDeadline && date.test(s) && !launch.test(s.replace(/\bdeadline\b/gi, ""))) {
      return {...result, label:"Content deadline", status:"Confirmed"};
    }
    if (field === "schedule" && (!date.test(s) || vague.test(s))) return result;
    if (ownsAsset) return {...result, status:statesAssetDelivery(s) ? "Confirmed" : "Unclear"};
    if ((field === "schedule" && date.test(s)) ||
        (field === "approval" && /\b(?:when|by|once)\b/i.test(s))) {
      return {...result, status: "Confirmed"};
    }
    if (vague.test(s)) return result;
    if (/^(?:please\s+)?use\b/i.test(s)) return {...result, field: "detail", label: "Constraint", status: "Confirmed"};
    const listedNoun = listKind === "required" && simpleDeliverable(s);
    if ((scopeVerb.test(s) || listedNoun) && field === "scope") {
      const work = s.replace(/^(?:(?:we|i)\s+(?:need|want)|please|(?:we|i)['’]d like)\s+/i, "").replace(/[.,!]$/, "");
      const coordinated = work.split(/\s+and\s+(?=(?:an?|the)\s)/i);
      if (coordinated.length > 1 && !/\b(?:of|for|from|about|with|without|to)\b/i.test(work) &&
          coordinated.every(item => simpleDeliverable(item.replace(/^(?:add|include|build|create)\s+/i, "")))) {
        return {...result, status:"Confirmed", items:coordinated};
      }
      const items = work.split(/\s+(?:with|and)\s+(?=(?:a |an |the )?(?:pdf download|contact form|booking form|menu search)\b)/i);
      return {...result, status: "Confirmed", items};
    }
    return result;
  }

  function reviewClause(span) {
    const styleSuffix = /\s+(with (?:an? )?(?:modern|clean|sleek|professional|minimalist) (?:design|look)[.!]?)$/i.exec(span.quote);
    if (styleSuffix) {
      const scopeQuote = span.quote.slice(0, styleSuffix.index).trimEnd();
      const scope = classify({quote:scopeQuote, start:span.start, end:span.start + scopeQuote.length});
      if (scope.status === "Confirmed" && scope.items.length) {
        const quote = styleSuffix[1];
        const style = {
          quote, start:span.end - quote.length, end:span.end,
          field:"style", label:fields.style[0], status:"Unclear", items:[]
        };
        return [scope, style];
      }
    }
    const finding = classify(span);
    // A broad website request can establish the project type while leaving its
    // design, schedule and pages open. Keep each quote tied to the original.
    const general = span.quote.match(/^(?:please\s+)?(?:build|create|design|(?:we|i)\s+(?:need|want))\s+(?:a|an)\s+(?:(modern|simple|clean|sleek|professional)\s+)?(website|site)(?:\s+(quickly|soon|asap))?[.!]?$/i);
    if (!general) return [finding];
    function phrase(value, field, status, label) {
      const offset = span.quote.toLowerCase().lastIndexOf(value.toLowerCase());
      const start = span.start + offset;
      return {quote:value, start, end:start + value.length, field, status, label, items:[]};
    }
    const parts = [phrase(general[2], "detail", "Confirmed", "Project type")];
    if (general[1]) parts.push(phrase(general[1], "style", "Unclear", "Design reference"));
    if (general[3]) parts.push(phrase(general[3], "schedule", "Unclear", "Launch date"));
    return parts;
  }
  function readFindings(source) {
    const findings = [];
    let listKind;
    let afterReplyHeader = false;
    let hasQuotedHistory = false;
    for (const line of source.matchAll(/[^\n]*\n|[^\n]+$/g)) {
      const text = line[0].trim();
      if (/^On\s+.+\s+wrote:$/i.test(text)) {
        afterReplyHeader = true;
        listKind = undefined;
        continue;
      }
      if (afterReplyHeader && text.startsWith(">")) {
        hasQuotedHistory = true;
        listKind = undefined;
        continue;
      }
      if (/^(?:(?:please\s+)?(?:build|include|add)|required(?: deliverables| features)?|must[- ]haves):$/i.test(text)) {
        listKind = "required";
        continue;
      }
      if (/^(?:optional(?: features| deliverables)?|nice[- ]to[- ]haves?|ideas):$/i.test(text)) {
        listKind = "optional";
        continue;
      }
      const bullet = listKind && /^(?:[-*•]|\d+[.)])\s+(.+)$/.exec(text);
      if (bullet) {
        const body = bullet[1];
        if (body.endsWith(":")) {
          listKind = "optional";
          continue;
        }
        const start = line.index + line[0].indexOf(text) + text.length - body.length;
        for (const span of clauses(body, start)) findings.push(classify(span, listKind));
      } else {
        listKind = undefined;
        findings.push(...clauses(line[0], line.index).flatMap(reviewClause));
      }
    }
    return {findings, hasQuotedHistory};
  }
  function review(source) {
    const {findings, hasQuotedHistory} = readFindings(source);
    const conditional = [];
    for (let i = 0; i + 1 < findings.length; i++) {
      const first = findings[i];
      const second = findings[i + 1];
      const branch = /^if\s+([^,]+),\s*(.+)$/i.exec(first.quote);
      const fallback = /^otherwise[,\s]+(.+)$/i.exec(second.quote);
      if (!branch || !fallback || !/^[;\s]*$/.test(source.slice(first.end, second.start))) continue;
      const options = [branch[2], fallback[1]].map(text => text.replace(/[.!]$/, "").trim());
      if (!options.every(text => /^(?:add|include|build|create|use|provide|display|show|send|offer|accept|enable|switch to)\s+\S/i.test(text) &&
        !tentative(text) && !negative.test(text))) continue;
      for (const finding of [first, second]) {
        finding.field = "scope";
        finding.label = "Conditional scope";
        finding.status = "Unclear";
        finding.items = [];
      }
      conditional.push({condition: branch[1], options, findings: [first, second]});
      i++;
    }
    const requestedItems = new Map();
    const itemName = text => text.toLowerCase().replace(/^(?:add|include|build|create)\s+/, "")
      .replace(/^(?:a|an|the)\s+/, "").replace(/[.!]$/, "").trim();
    for (const [index, finding] of findings.entries()) {
      const previous = findings[index - 1];
      const pronounWithdrawal = /^actually[,\s]+(?:please\s+)?(?:skip|omit|exclude|scratch|do not (?:add|include|build|create)) it[.!]?$/i.test(finding.quote);
      const priorItem = pronounWithdrawal && previous?.items.length === 1 ? previous.items[0] : undefined;
      if (priorItem) {
        finding.field = "scope";
        finding.label = "Scope restriction or deferral";
        finding.status = "Confirmed";
      }
      const withdrawal = finding.label === "Scope restriction or deferral" &&
        /^(?:actually[,\s]+)?(?:please\s+)?(?:skip|omit|exclude|scratch|do not (?:add|include|build|create))\s+(.+)$/i.exec(finding.quote);
      if (withdrawal || priorItem) {
        const name = itemName(priorItem || withdrawal[1]);
        for (const prior of requestedItems.get(name) || []) {
          prior.items = prior.items.filter(item => itemName(item) !== name);
          prior.label = "Earlier scope revised by client";
          prior.status = "Unclear";
        }
        requestedItems.delete(name);
      }
      for (const item of finding.items) {
        const name = itemName(item);
        if (!requestedItems.has(name)) requestedItems.set(name, new Set());
        requestedItems.get(name).add(finding);
      }
    }
    function missing(field) {
      findings.push({field, status: "Missing", label: fields[field][0], quote: "", items: []});
    }
    if (!findings.some(f => f.field === "scope" && (f.items.length || f.status === "Unclear"))) missing("scope");
    // Conflicting schedules are decisions for the client.
    const schedules = findings.filter(f => f.field === "schedule" && f.status === "Confirmed" && date.test(f.quote));
    const currentDates = new Set(schedules.map(f => f.quote.match(date)[0].toLowerCase()));
    if (currentDates.size > 1) {
      for (const f of schedules) { f.status = "Unclear"; f.label = "Conflicting launch date"; }
    } else if (currentDates.size === 1) {
      for (const f of findings) {
        if (f.label !== "Launch date to reconfirm") continue;
        const oldDate = f.quote.match(date);
        const explicitHistory = /\b(?:old|previous|former|original)\s+(?:launch date|release date|deadline)\s+was\b|\b(?:we|i)\s+had planned to launch\b/i;
        if (oldDate && explicitHistory.test(f.quote) && !currentDates.has(oldDate[0].toLowerCase())) {
          f.field = "detail";
          f.label = "Previous launch date";
          f.status = "Confirmed";
        }
      }
    }
    for (const field of ["schedule","content","approval"]) {
      if (!findings.some(f => f.field === field)) missing(field);
    }
    if (findings.some(f => f.items.some(item => /\bpdf\b/i.test(item))) && !findings.some(f => f.field === "pdf")) missing("pdf");
    findings.forEach((f, i) => { f.id = i + 1; });
    const grouped = new Set(conditional.flatMap(decision => decision.findings));
    const open = findings.filter(f => f.status !== "Confirmed" && !grouped.has(f));
    const questions = open.map(f => ({
      id: f.id, priority: fields[f.field][2],
      text: f.field === "scope" && f.quote ? "Should this be included at launch? “" + f.quote + "”"
        : f.field === "detail" && f.quote ? "What should we record for “" + f.quote + "”?" : fields[f.field][1]
    })).sort((a,b) => a.priority - b.priority);
    const byText = new Map();
    for (const q of questions) {
      const group = byText.get(q.text) || [];
      group.push(q);
      byText.set(q.text, group);
    }
    const mergedQuestions = [];
    for (const group of byText.values()) {
      const conflicts = group.filter(q => findings[q.id - 1].label === "Conflicting launch date");
      if (conflicts.length > 1) {
        const choices = conflicts.map(q => "“" + findings[q.id - 1].quote + "”");
        const first = conflicts[0];
        first.relatedIds = conflicts.map(q => q.id);
        first.text = "Which launch date should we use? " + choices.join(" / ");
        mergedQuestions.push(first);
      }
      if (group.length < 2) continue;
      for (const q of group) {
        if (conflicts.includes(q) && conflicts.length > 1) continue;
        const f = findings[q.id - 1];
        if (f.quote) q.text += " (Regarding “" + f.quote + "”)";
      }
    }
    const mergedIds = new Set(mergedQuestions.flatMap(q => q.relatedIds.slice(1)));
    return {findings, hasQuotedHistory, conditional, questions: questions.filter(q => !mergedIds.has(q.id)), items: [...new Set(findings.flatMap(f => f.items))]};
  }
  if (typeof module !== "undefined" && module.exports) module.exports = {review};
  else globalThis.BriefReady = {review, dateIn: text => text.match(date)?.[0]};
})();
