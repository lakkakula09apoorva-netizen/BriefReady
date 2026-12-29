import { analyze } from "./engine.mjs";
import assert from "node:assert/strict";
for (let [status, samples] of Object.entries({
  Confirmed: [
    "Build a website",
    "Include login",
    "Budget ₹20000",
    "We will provide photos",
    "Launch by 10 June",
    "Build a dashboard",
    "Export reports",
    "Allow order tracking",
  ],
  Unclear: [
    "Maybe add online payments later",
    "Make it modern",
    "Keep it simple",
    "Launch ASAP",
    "Budget TBD",
    "Could we include checkout?",
    "Hello there",
    "Possibly include booking",
    "Launch by 10 July. Launch by 20 July.",
    "Budget ₹500. Budget ₹700.",
  ],
  Excluded: ["No online payments", "Avoid WordPress", "Do not include login"],
}))
  for (let s of samples)
    assert(
      analyze(s).every((x) => x.status === status && s.includes(x.q)),
      s,
    );
console.log("21 cases passed");
const custom = analyze(
  "Build a portfolio website using glassmorphism, bento grids, GSAP animations and a dark theme. It should look premium and load quickly.",
);
assert.deepEqual(
  custom.map((r) => r.status),
  ["Confirmed", "Confirmed", "Confirmed", "Confirmed", "Unclear", "Unclear"],
);
assert.equal(analyze("Maybe use glassmorphism")[0].status, "Unclear");
assert.equal(analyze("Avoid glassmorphism")[0].status, "Excluded");
assert.equal(
  analyze("Use 3D animations. Support low-end phones.")[1].status,
  "Unclear",
);
console.log("Design tests passed");
import { replyStatus } from "./engine.mjs";
for (const [q, k, expected] of [
  ["Maybe later", "Features", "Unclear"],
  ["No online payments", "Features", "Excluded"],
  ["Yes", "Timeline", "Unclear"],
  ["Launch by 15 July", "Timeline", "Confirmed"],
  ["Budget ₹25,000", "Budget", "Confirmed"],
  ["Thanks", "Owners", "Unclear"],
  ["Not sure", "Features", "Unclear"],
])
  assert.equal(replyStatus(q, k), expected, q);
assert.equal(analyze("No later than 15 June")[0].status, "Confirmed");
assert.equal(analyze("Use Next.js")[0].q, "Use Next.js");
console.log("Reply and evidence checks passed");
