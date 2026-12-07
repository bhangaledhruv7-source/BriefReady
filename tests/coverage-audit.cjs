// Synthetic development examples, labelled before the first audit.
// These exercise checklist coverage only. They are separate from independent user labels.
const {review} = require("../dist/review.js");
const cases = [
  {
    project: "Fitness studio",
    request: "Build a class timetable page. Add a registration form. Please explore adding online payments.",
    expected: ["class timetable page", "registration form"], excluded: ["online payments"]
  },
  {
    project: "Photographer",
    request: "We want a searchable portfolio. I can send the photos. Adding a shop would be nice.",
    expected: ["searchable portfolio"], excluded: ["shop", "photos"]
  },
  {
    project: "Conference",
    request: "For launch we need a venue map and a speaker directory. We might add ticket sales later.",
    expected: ["venue map", "speaker directory"], excluded: ["ticket sales"]
  },
  {
    project: "Home services",
    request: "Please build:\n- A services page\n- A quote request form\nOptional: a testimonials page.",
    expected: ["services page", "quote request form"], excluded: ["testimonials page"]
  },
  {
    project: "Volunteer group",
    request: "Our team needs a volunteer signup form. Do not add volunteer accounts.",
    expected: ["volunteer signup form"], excluded: ["volunteer accounts"]
  },
  {
    project: "Repair shop",
    request: "Create a repair booking form. Please check if we need a parts catalogue.",
    expected: ["repair booking form"], excluded: ["parts catalogue"]
  }
];

let expectedCount = 0;
let foundCount = 0;
let excludedHits = 0;
for (const item of cases) {
  const result = review(item.request);
  const checklist = result.items.join("\n").toLowerCase();
  const misses = item.expected.filter(phrase => !checklist.includes(phrase));
  const extras = item.excluded.filter(phrase => checklist.includes(phrase));
  expectedCount += item.expected.length;
  foundCount += item.expected.length - misses.length;
  excludedHits += extras.length;
  console.log(item.project, JSON.stringify({checklist: result.items, misses, excludedOnChecklist: extras}));
}
console.log(foundCount + "/" + expectedCount + " labelled deliverable phrases found; " + excludedHits + " excluded phrases on checklists.");
