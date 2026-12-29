export const fields = [
  [
    "Goal",
    10,
    /goal|aim|increase|reduce|improve|help|so that|target|audience|for (our|my|students|customers)/i,
    "Who will use this and what should they achieve?",
    "Defines the audience",
  ],
  [
    "Deliverables",
    15,
    /portfolio|e-commerce|webpage|application|software|website|site\b|\bapp\b|portal|platform|logo|dashboard|poster|prototype|brochure|landing page|mockup|store|system|video/i,
    "What exactly should we deliver and on which platforms?",
    "Sets the scope",
  ],
  [
    "Features",
    25,
    /profile|authenticat|sign.up|log.in|analytics|report|download|invoice|review|rating|subscription|reminder|appointment|admin|inventory|upi|map\b|filter|contact|photo|blog|product|payment|pay\b|login|order|search|filter|book|track|integrat|sign in|cart|checkout|upload|export|catalog|menu|notification|gallery|chat|register|feature|support|reserv|\bforms?\b|manage/i,
    "Which functions are essential for launch?",
    "Determines build effort",
  ],
  [
    "Timeline",
    15,
    /tuesday|wednesday|thursday|saturday|sunday|deliver by|deadline|asap|soon|urgent|launch|week|month|tomorrow|\bdays?\b|friday|monday|by \d|due|january|february|march|april|may \d|\d\s+may\b|june|july|august|september|october|november|december|\d+\/\d+/i,
    "What is the exact delivery date?",
    "Affects scheduling",
  ],
  [
    "Budget",
    10,
    /\d+\s*(?:k\b|lakhs?)|rs\.?\s*\d|budget|cost|price|₹|\$|rupee|inr|usd|affordable/i,
    "What budget range is approved?",
    "Limits scope",
  ],
  [
    "Owners",
    10,
    /send the|will share|will write|will create|provide|supply|responsible|will send|our team|handle|owner|in charge/i,
    "Who supplies content and who approves delivery?",
    "Avoids handoff delays",
  ],
  [
    "Acceptance",
    15,
    /acceptance|approved when|done when|success|passes|tested|load in|sign.off|criteria/i,
    "What checks must pass before sign-off?",
    "Defines completion",
  ],
  [
    "Constraints",
    0,
    /style|branding|colour|color|sleek|minimal|secure|must use|only|without|avoid|require|wordpress|react|android|ios|mobile|gdpr|secure|responsive|modern|simple|fast|clean|friendly/i,
    "Which technical or design limits apply?",
    "Prevents rework",
  ],
];
export function split(s) {
  return s
    .split(
      /[\n;!?]+|\.(?=\s|$)|,(?!\d)(?:\s+but\b)?|\s+(?:and|but|with|plus)\s+(?!(?:a |an )?(?:white|blue|black)\b)|\s+(?=(?:maybe|perhaps|possibly|ideally|we might|we will)\b)/i,
    )
    .map((x) => x.trim())
    .filter(Boolean);
}
export function analyze(source, hints = []) {
  let rows = [],
    cursor = 0,
    uncertain = false,
    negative = false;
  for (let [id, q] of split(source).entries()) {
    let start = source.indexOf(q, cursor),
      gap = source.slice(cursor, start);
    if (gap.includes("\n") || !/^\s*(?:and|,|plus|with)\s*$/i.test(gap)) {
      uncertain = false;
      negative = false;
    }
    cursor = start + q.length;
    if (/^(hey|hi|hello|thanks|thank you)[\s!]*$/i.test(q)) continue;
    let h = hints.find((x) => x.quote === q && (x.id == null || x.id === id));
    let kinds = fields.filter((f) => f[2].test(q)).map((f) => f[0]);
    if (design(q).length && !kinds.includes("Constraints"))
      kinds.push("Constraints");
    if (kinds.includes("Owners") && /photos?|content|images/i.test(q))
      kinds = kinds.filter((k) => k !== "Features");
    if (!kinds.length)
      kinds = [fields.find((f) => f[0] === h?.category)?.[0] || "Other"];
    const question = /^[^.!?;\n]*\?/.test(source.slice(cursor))
    const definite = q.replace(/[’]/g,"'").replace(/\bnot optional\b/gi,"mandatory")
    let vague = definite
      .replace(/^no (.+) or (.+)$/i, (m,a,b)=> /^(login|payments?|checkout|search|upi)$/i.test(a)&&/^(login|payments?|checkout|search|upi)$/i.test(b)?m.replace(/ or /i,"    "):m)
      .replace(/\b(?:no|not) later than\b/gi, (m) => " ".repeat(m.length))
      .match(
        /\b(premium|quick|high.end|elegant|maybe|might|possibly|perhaps|later|could|ideally|optional|modern|simple|soon|asap|urgent\w*|fast|nice|clean|easy|affordable|flexible|tbd|around|roughly|probably|unsure|or|not sure|user.friendly|etc|if possible|next week|few|some|may(?!\s+\d)(?!\s*$)|sleek|quickly|beautiful|reasonable|minimal|similar|should we)\b/i,
      );
    let excluded =
      negative ||
      /\b(no|not|never|without|exclude|avoid|don't|cannot|won't)\b/i.test(
        definite.replace(
          /\b(no more than|not more than|no later than|not later than)\b/gi,
          "",
        ),
      );
    let unclear =
      /\b(tentative|considering|possibly|pending|unconfirmed|depending|undecided|might|if time permits)\b/i.test(
        q,
      ) ||
      uncertain ||
      vague ||
      h?.unclear === true ||
      kinds.includes("Other") ||
      question ||
      /^(hi|hello|thanks)\b/i.test(q) ||
      (kinds.includes("Budget") && !/\d/.test(q)) ||
      (kinds.includes("Timeline") &&
        !/\d|tomorrow|monday|tuesday|wednesday|thursday|friday|saturday|sunday/i.test(
          q,
        ));
    negative = excluded;
    uncertain =
      !!definite.match(/\b(maybe|might|possibly|perhaps|optional|could|if time permits)\b/i) ||
      uncertain;
    if (
      !h?.unclear &&
      !question &&
      vague &&
      !uncertain &&
      !negative &&
      kinds.includes("Deliverables") &&
      /^(modern|simple|sleek|clean|beautiful|minimal)$/i.test(vague[0])
    ) {
      let part = q.slice(vague.index + vague[0].length).trim();
      if (
        fields[1][2].test(part) &&
        !/(maybe|might|possibly|optional|later)/i.test(part)
      ) {
        rows.push({
          id: "style" + id,
          q: vague[0],
          start: start + vague.index,
          text: vague[0],
          status: "Unclear",
          kinds: ["Constraints"],
          reason: "Design reference needed",
        });
        rows.push({
          id,
          q: part,
          start: start + q.lastIndexOf(part),
          text: part,
          kinds: kinds.filter((k) => k !== "Constraints"),
          status: "Confirmed",
          reason: "",
        });
        continue;
      }
    }
    rows.push({
      id,
      start,
      q,
      text: q,
      kinds,
      status: unclear ? "Unclear" : excluded ? "Excluded" : "Confirmed",
      reason: h?.reason || (question ? "Client question" : "") || vague?.[0] || "",
    });
  }
  for (let k of ["Budget", "Timeline"]) {
    let group = rows.filter((r) => r.kinds.includes(k) && /\d/.test(r.q));
    if (new Set(group.map((r) => r.q.toLowerCase().replace(/(\d),(?=\d)/g,"$1"))).size > 1)
      group.forEach((r) => {
        r.status = "Unclear";
        r.reason = "Check competing " + k.toLowerCase() + " details";
      });
  }
  // Compare content words only, retaining short names such as UPI.
  const tokens = rows.map(r=>new Set((r.q.toLowerCase().match(/[a-z0-9]{3,}/g)||[])
    .filter(w=>! /^(the|and|for|our|but|not|include|add|use|need|want|have|allow|should|must|online|with|without|avoid|require|required|exclude|please|support|feature|features|any|will|can|enable|disable|does|don|won|never|only)$/.test(w))
    .map(w=>w.replace(/^(payment|order|booking|report|notification|invoice|subscription|profile)s$/,"$1"))))
  const positive=rows.map((r,i)=>r.status==="Confirmed"?i:-1).filter(i=>i>=0)
  rows.forEach((r,i)=>{
    if(r.status!=="Excluded")return
    for(const j of positive){
      if(![...tokens[i]].some(w=>tokens[j].has(w)))continue
      r.reason=rows[j].reason="Possible conflict"
      r.status=rows[j].status="Unclear"
    }
  })
  if (
    rows.some(
      (r) =>
        r.status === "Confirmed" &&
        /3d animation|three[.]js|heavy animation/i.test(r.q),
    )
  ) {
    for (let r of rows)
      if (
        /low.end|load quickly|fast loading/i.test(r.q) &&
        r.status !== "Excluded"
      ) {
        r.status = "Unclear";
        r.reason = "Check motion and loading priorities";
      }
  }
  return rows;
}
export function coverage(rows) {
  return fields.map(([name, w, , ask, why]) => {
    let a = rows.filter((r) => r.kinds.includes(name)),
      u = a.find((r) => r.status === "Unclear");
    return {
      name,
      w,
      ask,
      why,
      status: u
        ? "Unclear"
        : a.some((r) => r.status === "Confirmed")
          ? "Confirmed"
          : "Missing",
      points: u ? w / 2 : a.some((r) => r.status === "Confirmed") ? w : 0,
    };
  });
}

const terms = {
  glassmorphism: "Frosted translucent surfaces and layered blur",
  "bento grid": "A modular layout with differently sized sections",
  "dark theme": "Dark backgrounds and light foregrounds",
  "dark mode": "Dark appearance",
  neumorphism: "Soft highlights and shadows that suggest raised surfaces",
  "neo-brutalism": "Strong outlines and hard shadows",
  claymorphism: "Soft rounded three-dimensional surfaces",
  skeuomorphism: "Elements that resemble physical objects",
  maximalism: "Dense composition and expressive visual detail",
  minimalism: "Restrained layout with limited decoration",
  masonry: "Staggered columns of content",
  GSAP: "Animation library",
  parallax: "Layers moving at different scroll speeds",
  "Three.js": "3D rendering library",
  Tailwind: "Utility CSS framework",
  "Next.js": "React web framework",
  Razorpay: "Payment integration",
  Stripe: "Payment integration",
  OAuth: "Authorisation protocol",
  SEO: "Search engine optimisation",
  Firebase: "Application services",
  "3D animation": "Motion in three dimensions",
  "cursor following": "Pointer-responsive interaction",
  accessibility: "Inclusive interaction requirements",
};
export function design(q) {
  return Object.entries(terms).filter(([k]) =>
    q
      .toLowerCase()
      .replaceAll("neobrutalism", "neo-brutalism")
      .includes(k.toLowerCase()),
  );
}

export function replyStatus(text, topic) {
  const q = text.trim();
  if (
    !q ||
    /\?|\b(may|maybe|might|perhaps|later|not sure|unsure|pending|tbd|asap|probably|undecided|possibly|depends|soon|could|optional|ideally|don't know|not yet|unknown|around|roughly)\b/i.test(
      q.replace(/\bMay (?=\d)/gi, ""),
    )
  )
    return "Unclear";
  if (/^(no|yes|ok|sure|fine|thanks|n\/a)[.!]*$/i.test(q)) return "Unclear";
  if (/\b(no|not|without|exclude|avoid|don't|cannot|won't|never)\b/i.test(q))
    return ["Timeline", "Budget"].includes(topic) ? "Unclear" : "Excluded";
  if (topic === "Budget" && /\d/.test(q) && fields[4][2].test(q))
    return "Confirmed";
  if (topic === "Timeline" && /\d/.test(q) && fields[3][2].test(q))
    return "Confirmed";
  const result = analyze(q);
  return result.length &&
    result.every((x) => x.status === "Confirmed" && x.kinds.includes(topic))
    ? "Confirmed"
    : "Unclear";
}
