/* One finding refers to one span in the unmodified request. */
(function () {
  "use strict";
  const deliverable = /\b(?:page|pages|websites?|sites?|apps?|portals?|dashboards?|downloads?|pdfs?|search|ordering|checkout|bookings?|forms?|blogs?|galleries|gallery|newsletter|maps?|logos?|profiles?|catalog(?:ue)?s?|payments?|logins?|registration|filters?|reports?|uploads?|calendars?|integrations?|cart|menus?|shop|portfolio|screens?|subscriptions?|accounts?)\b/i;
  const scopeVerb = /^(?:(?:we|i)\s+(?:(?:would|['’]d)\s+like|want|need)|(?:we['’]d|i['’]d)\s+like|(?:the\s+(?:site|app|website|product|page)\s+)?(?:must|shall|needs? to|should)|please|need|want|build|create|include|add|provide|implement|design|develop|allow|enable|integrate|support|display|show|use|make|deliver|set up)\b/i;
  const vague = /\b(?:modern|simple|quickly|asap|soon|user[- ]friendly|clean|sleek|fast|professional|intuitive|beautiful|easy to use)\b/i;
  const hedge = /\b(?:maybe|perhaps|might|could|possibly|optional|potentially|unsure|if|unless|depending|either|or|consider(?:ing)?|undecided|tbd|not sure|would be nice|nice to have)\b/i;
  function tentative(text) {
    return hedge.test(text) || /\bmay\s+(?:(?:also|potentially|still|only)\s+)?(?:be|need|want|add|include|launch|go|require|use|supply|send|build|have|provide|publish|change|deliver)\b/i.test(text);
  }
  const negative = /\b(?:no|not|never|without|exclude|skip|omit|avoid|later|defer(?:red)?|phase (?:2|two)|future phase|don['’]t|won['’]t|can['’]t|cannot|isn['’]t)\b/i;
  const assetAction = /\b(?:send|supply|provide|write|prepare|share|deliver|own|supplies|provides|sends|writes|prepares|shares|delivers|owns)\b/i;
  const asset = /\b(?:copy|text|photos?|images?|logo|content|pdf|assets?|files?|materials?)\b/i;
  const actor = /\b(?:we|i|client|team|designer|agency|you|owner|vendor|freelancer)\b/i;
  const launch = /\b(?:launch|go live|go-live|publish|live by|release date|deadline)\b/i;
  const date = /\b(?:\d{4}-\d{2}-\d{2}|\d{1,2}[/-]\d{1,2}(?:[/-]\d{2,4})?|(?:\d{1,2}(?:st|nd|rd|th)?\s+)?(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)(?:\s+\d{1,2})?|monday|tuesday|wednesday|thursday|friday|saturday|sunday|tomorrow|next week)\b/i;
  const acceptance = /\b(?:sign[- ]?off|acceptance criteria|approved (?:when|by)|complete when|done when)\b/i;
  const fields = {
    scope: ["Launch scope", "Which pages or features must be included at launch?", 0],
    schedule: ["Launch date", "What date should the project go live?", 1],
    pdf: ["PDF ownership", "Who will prepare the downloadable PDF?", 2],
    content: ["Content ownership", "Who will supply the project content?", 3],
    style: ["Design reference", "Which examples show the look or experience you want?", 4],
    approval: ["Sign-off", "Who will approve the work, and what will count as complete?", 5],
    detail: ["Project detail", "What should the brief say about this point?", 6]
  };

  function clauses(source) {
    const spans = [];
    // Split independent statements. A question or condition can govern its whole sentence.
    for (const match of source.matchAll(/[^.!?;\n]+[.!?]?/g)) {
      const sentence = match[0];
      let startIndex = 0;
      function append(endIndex) {
        const piece = sentence.slice(startIndex, endIndex);
        const trimmed = piece.trim();
        if (trimmed) {
          const start = match.index + startIndex + piece.indexOf(trimmed);
          spans.push({quote: trimmed, start, end: start + trimmed.length});
        }
      }
      if (!sentence.trimEnd().endsWith("?") && !/\b(?:if|unless|depending)\b/i.test(sentence)) {
        const boundary = /(?:,\s*|\s+)(but|and)\s+(?=(?:add|include|use|launch|make|keep|leave|we|i|do not|don['’]t|maybe|exclude|defer|please)\b)|,\s*(?=(?:maybe|perhaps|do not|don['’]t|we will|we['’]ll)\b)/gi;
        for (const separator of sentence.matchAll(boundary)) {
          const left = sentence.slice(startIndex, separator.index);
          const next = separator.index + separator[0].length;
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

  function classify(span) {
    const s = span.quote;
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
    if (s.endsWith("?") || tentative(s)) return result;
    if (negative.test(s) && /^(?:(?:please|but)\s+)*(?:do not|don['’]t|never|exclude|skip|omit|avoid|defer|leave|no(?!\s+(?:idea|decision|information|details)))\b/i.test(s) && field === "scope") {
      // Preserve the client's wording for exclusions without turning it into a launch task.
      return {...result, label: "Scope restriction or deferral", status: "Confirmed"};
    }
    if (negative.test(s)) return result;
    if (assetDeadline && date.test(s) && !launch.test(s.replace(/\bdeadline\b/gi, ""))) {
      return {...result, label:"Content deadline", status:"Confirmed"};
    }
    if (field === "schedule" && (!date.test(s) || vague.test(s))) return result;
    if (ownsAsset || (field === "schedule" && date.test(s)) ||
        (field === "approval" && /\b(?:when|by|once)\b/i.test(s))) {
      return {...result, status: "Confirmed"};
    }
    if (vague.test(s)) return result;
    if (/^(?:please\s+)?use\b/i.test(s)) return {...result, field: "detail", label: "Constraint", status: "Confirmed"};
    if (scopeVerb.test(s) && field === "scope") {
      const work = s.replace(/^(?:(?:we|i)\s+(?:need|want)|please|(?:we|i)['’]d like)\s+/i, "").replace(/[.,!]$/, "");
      const items = work.split(/\s+(?:with|and)\s+(?=(?:a |an |the )?(?:pdf download|contact form|booking form|menu search)\b)/i);
      return {...result, status: "Confirmed", items};
    }
    return result;
  }

  function reviewClause(span) {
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
  function review(source) {
    const findings = clauses(source).flatMap(reviewClause);
    function missing(field) {
      findings.push({field, status: "Missing", label: fields[field][0], quote: "", items: []});
    }
    if (!findings.some(f => f.field === "scope" && (f.items.length || f.status === "Unclear"))) missing("scope");
    // Conflicting schedules are decisions for the client.
    const schedules = findings.filter(f => f.field === "schedule" && f.status === "Confirmed" && date.test(f.quote));
    if (new Set(schedules.map(f => f.quote.match(date)[0].toLowerCase())).size > 1) {
      for (const f of schedules) { f.status = "Unclear"; f.label = "Conflicting launch date"; }
    }
    for (const field of ["schedule","content","approval"]) {
      if (!findings.some(f => f.field === field)) missing(field);
    }
    if (findings.some(f => f.items.some(item => /\bpdf\b/i.test(item))) && !findings.some(f => f.field === "pdf")) missing("pdf");
    findings.forEach((f, i) => { f.id = i + 1; });
    const open = findings.filter(f => f.status !== "Confirmed");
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
    return {findings, questions: questions.filter(q => !mergedIds.has(q.id)), items: [...new Set(findings.flatMap(f => f.items))]};
  }
  if (typeof module !== "undefined" && module.exports) module.exports = {review};
  else globalThis.BriefReady = {review};
})();
