import {Compare,Message,priority} from "./Review.jsx";
import { Flow, Landing } from "./Light.jsx";
import { Auth, Files, Intake } from "./Studio.jsx";
import React, { useState as state } from "react";
import { createRoot } from "react-dom/client";
import {
  replyStatus,
  design,
  analyze,
  coverage,
  split,
  fields,
} from "./engine.mjs";
const examples = [
  "We need a website for our bakery. Customers must browse a menu and order cakes. Maybe add online payments later. Make it modern. Launch ASAP. Our team will provide photos. Budget is ₹40,000.",
  "Build a student portal. Include login and course search. No payments. Launch by 10 May. Launch by 28 May.",
  "Design a mobile app for runners. Track distance and export routes. Budget is $5000. No social login. We will provide branding.",
  "I need a clean portfolio website with a gallery and a contact form. Maybe a blog later. Launch by 15 June. I will send photos.",
];
function App() {
 const [client,setClient]=state(false)
  const [day, setDay] = state(() => {
    try {
      return localStorage.getItem("br-theme") === "day";
    } catch {
      return false;
    }
  });
  React.useLayoutEffect(() => {
    document.body.classList.toggle("darkStudio", !day);
    try {
      localStorage.setItem("br-theme", day ? "day" : "night");
    } catch {}
  }, [day]);
  const [doc, set] = state(null),
    [s, input] = state(""),
    [busy, wait] = state(false),
    [tab, go] = state(0),
    [focus, show] = state(null),
    [review, propose] = state(null),
    [note, say] = state("");
  function notify(t) {
    say(t);
    setTimeout(() => say(""), 2600);
  }
  const [items, changeItems] = state([]),
    [working, lock] = state(false);
  let sources = [{ label: "Client message", text: s }, ...items],
    combined = sources.map((x) => x.text).join("\n");
  const dirty = React.useRef(false);
  function save(d) {
    dirty.current = true;
    set(d);
  }

  async function run() {
    wait(true);
    let hints = [],
      mode = "Local rules";
    try {
      if (split(combined).length > 600)
        throw Error("Split this request into fewer than 600 phrases.");
      let r = await fetch("/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Brief": "1" },
        body: JSON.stringify({ parts: split(combined) }),
      });
      if (r.status === 401) {
        update({});
        dialog("Sign in");
        return;
      }
      if (!r.ok)
        throw Error(
          "Analysis unavailable. Check your connection or request size.",
        );
      let j = await r.json();
      hints = j.hints;
      mode = j.mode;
      if (editing && (await keep()) === false) return;
      let rows = analyze(combined, hints);
      for (let row of rows) {
        let end = 0;
        for (let x of sources) {
          end += x.text.length + 1;
          if (row.start < end) {
            row.origin = x.label + (x.edited ? " · corrected" : "");
            break;
          }
        }
      }
      if (!rows.length) throw Error("Add a project request first.");
      let result = {
        title: editing ? doc?.title : "",
        source: combined,
        message: s,
        items,
        mode,
        diagnostics: {
          attempts: j.attempts,
          matched: j.matched,
          total: j.total,
        },
        rows,
        history: [],
        savedAt: Date.now(),
      };
      edit(false);
      dirty.current = false;
      set(result);
      show(null);
      go(0);
      window.scrollTo(0, 0);
      await api("save", { doc: result });
    } catch (e) {
      notify(e.message);
    } finally {
      wait(false);
    }
  }
  async function copy(t) {
    try {
      await navigator.clipboard.writeText(t);
      notify("Copied");
    } catch {
      prompt("Copy this text", t);
    }
  }
  const offline = location.protocol === "file:";
  const [account, update] = state({}),
    [panel, setPanel] = state(""),
    [error, fail] = state(""),
    [editing, edit] = state(false);
  const user = account.user;
  React.useEffect(() => {
    if (!dirty.current || !user || !doc || editing || busy || panel) return;
    let handle = setTimeout(() => {
      dirty.current = false;
      api("save", { doc, quiet: true });
    }, 1800);
    return () => clearTimeout(handle);
  }, [doc, user?.email, editing, busy, panel]);
  async function api(action, data) {
    fail("");
    try {
      let res = await fetch(
        "/api/" + action,
        data
          ? {
              method: "POST",
              headers: { "Content-Type": "application/json", "X-Brief": "1" },
              body: JSON.stringify(data),
            }
          : {},
      );
      if (!res.headers.get("content-type")?.includes("json"))
        throw Error("Start the Flask server to access accounts.");
      let result = await res.json();
      if (!res.ok) throw Error(result.error || "Please sign in again.");
      if (data?.quiet) return;
      update(result);
      if (action === "logout" || action === "remove") {
        changeItems([]);
        set(null);
        input("");
        edit(false);
        propose(null);
        show(null);
      }
      if (action === "save" && !data.quiet) notify("Version saved to account");
      if (!data?.quiet && !["delete", "rename", "me"].includes(action))
        setPanel("");
    } catch (e) {
      fail(e.message);
      if (action === "save" && !data?.quiet) setPanel("Saved briefs");
      if (data?.quiet)
        notify("Autosave failed. Save a version before leaving.");
      return false;
    }
  }
  React.useEffect(() => {
    if (!offline) api("me");
  }, []);
  React.useEffect(() => {
    document.body.classList.toggle("still", !!user?.motion);
  }, [user]);
  function dialog(p) {
    fail("");
    setPanel(p);
    if (p === "Saved briefs") api("me");
  }
  function keep() {
    if (!doc) return;
    return api("save", { doc: { ...doc, savedAt: Date.now() } });
  }
  function load(d) {
    changeItems([]);
    dirty.current = false;
    set(d);
    input("");
    go(0);
    show(null);
    edit(false);
    propose(null);
    setPanel("");
    window.scrollTo(0, 0);
  }
  const header = (
    <>
      <header>
        <strong>
          <i>≡</i> BriefReady
        </strong>
        <div className="tools">
          <button
            className="theme"
            title={day ? "Switch to dark mode" : "Switch to light mode"}
            onClick={() => setDay(!day)}
          >
            {day ? "☾ Dark mode" : "☀ Light mode"}
          </button>
          {user && (
            <button onClick={() => dialog("Saved briefs")}>Saved briefs</button>
          )}
          {doc && (
            <>
              <button onClick={keep}>Save version</button>
              <button
                className="blue"
                disabled={busy || working}
                onClick={async () => {
                  if ((await keep()) !== false) load(null);
                }}
              >
                ＋ New brief
              </button>
            </>
          )}
          {user ? (
            <>
              <button onClick={() => dialog("Settings")}>
                {user.name} · Settings
              </button>
              <button className="logout"
                disabled={busy || working}
                onClick={async () => {
                  if (doc && (await keep()) === false) return;
                  api("logout", {});
                }}
              >
                Log out
              </button>
            </>
          ) : (
            !offline && (
              <>
                <button onClick={() => dialog("Sign in")}>Sign in</button>
                <button className="blue" onClick={() => dialog("Sign up")}>
                  Sign up
                </button>
              </>
            )
          )}
        </div>
      </header>
      {panel && (
        <div className="shade">
          <article role="dialog" aria-label={panel}>
            <div className="line">
              <h3>{panel}</h3>
              <button onClick={() => dialog("")}>Close ×</button>
            </div>
            {panel === "Saved briefs" ? (
              <Files files={account.files} api={api} load={load} />
            ) : (
              <Auth
                key={panel}
                panel={panel}
                user={user}
                api={api}
                dialog={dialog}
                fail={fail}
              />
            )}
            {error && <p role="alert">{error}</p>}
          </article>
        </div>
      )}
      {note && <output>{note}</output>}
    </>
  );
  if (!user) return <Landing {...{ header, dialog, offline, day, panel }} />;
  if (!doc || editing)
    return (
      <>
        {header}
        {!user.motion && <Flow light={day} quiet />}
        <main className="home">
          <section className="hero">
            <div>
              <small>
                01 / {editing ? "REVISE REQUEST" : "PROJECT INTAKE"}
              </small>
              <h1>
                {editing ? (
                  <>
                    EDIT THE
                    <br />
                    <em>REQUEST.</em>
                  </>
                ) : (
                  <>
                    CLIENT SAID
                    <br />
                    <em>“ASAP.”</em>
                    <br />
                    MEANING?
                  </>
                )}
              </h1>
              <p>
                {editing
                  ? "Rebuilding creates a fresh analysis. The previous version is saved separately."
                  : "Paste one project request. See what’s confirmed, what’s unclear and what nobody has said yet."}
              </p>
              <div className="stamps">
                <span className="Confirmed">✓ Confirmed</span>
                <span className="Unclear">? Unclear</span>
                <span className="Missing">＋ Missing</span>
              </div>
            </div>
            <article>
              <div className="line">
                <b>Client message ↓</b>
                <small>{combined.length} / 24000</small>
              </div>
              <textarea
                maxLength="24000"
                disabled={busy || working}
                value={s}
                onChange={(e) => input(e.target.value)}
                placeholder="Paste the messy message here…"
              />
              <Intake
                items={items}
                change={changeItems}
                lock={lock}
                disabled={busy || working}
              />
              {editing ? (
                <button disabled={busy || working} onClick={() => edit(false)}>
                  Cancel
                </button>
              ) : (
                <div className="samples">
                  Try{" "}
                  {["Bakery", "Portal", "Fitness", "Portfolio"].map((x, i) => (
                    <button
                      disabled={busy || working}
                      key={i}
                      onClick={() => input(examples[i])}
                    >
                      {x}
                    </button>
                  ))}
                </div>
              )}
              <button
                className="main"
                disabled={
                  !split(combined).length ||
                  combined.length > 24000 ||
                  busy ||
                  working
                }
                onClick={run}
              >
                {busy
                  ? "Checking evidence…"
                  : editing
                    ? "Rebuild brief →"
                    : "Build brief ↗"}
              </button>
            </article>
          </section>
          <footer>
            {offline
              ? "Start the server to continue."
              : "Remove sensitive details. Configured AI providers may process the message."}
          </footer>
        </main>
        <div className="strip">
          <div>
            {"“MODERN”?   ✳   “SIMPLE”?   ✳   “QUICKLY”?   ✳   “SOON”?   ✳   “CLEAN”?   ✳   “USER FRIENDLY”?   ✳   ".repeat(
              5,
            )}
          </div>
        </div>
      </>
    );
  let { rows, source, history } = doc,
    map = coverage(rows),
    missing = map.filter((f) => f.status === "Missing"),
    open = rows.filter((r) => r.status === "Unclear");
  let questions = [
    ...open.map((r) => ({
      id: r.id,
      name: r.kinds[0],
      ask:
        r.reason === "Design reference needed" ||
        /premium|modern|sleek|beautiful/i.test(r.text)
          ? "Can you share a reference that shows what “" +
            r.text +
            "” means to you?"
          : r.reason.includes("motion")
            ? "On slower phones, should we simplify the animations to meet a loading target?"
            : r.reason.includes("conflict") || r.reason.startsWith("Check")
              ? "Which version should we use for “" + r.text + "”?"
              : r.kinds.includes("Timeline")
                ? "What exact deadline should replace “" + r.text + "”?"
                : "What should we commit to for “" + r.text + "”?",
      why: r.reason || "Needs clarification",
      w:
        30 +
        Math.max(
          ...map.filter((f) => r.kinds.includes(f.name)).map((f) => f.w),
          0,
        ),
    })),
    ...missing,
  ].sort((a, b) => b.w - a.w);
  let confirmed = rows.filter((r) => r.status === "Confirmed"),
    excluded = rows.filter((r) => r.status === "Excluded");
  const suggested = review
    ? replyStatus(review.text, questions[review.i]?.name)
    : "Unclear";
  const decision = review?.status || suggested;
  const replyTarget = review && questions[review.i];
  const conflicts = replyTarget
    ? rows.filter(
        (r) =>
          r.id !== replyTarget.id &&
          r.status === "Unclear" &&
          r.kinds.includes(replyTarget.name) &&
          r.reason?.startsWith("Check competing"),
      )
    : [];
  const ref=r=>client?"":" [E"+(rows.indexOf(r)+1)+"]"
  const clean=t=>t.replace(/[\r\n]+/g," ").trim()
  const tasks=confirmed.filter(r=>priority(r)!=="Optional" && r.kinds.some(k=>["Features","Deliverables","Acceptance"].includes(k)))
  const group=(label)=>confirmed.filter(r=>priority(r)===label)
  let output = [
    "# " + (doc.title || "Project brief"),
    (open.length+missing.length ? "Draft · "+(open.length+missing.length)+" open items" : "Draft · Ready for client review"),
    "## Confirmed scope",
    ...(!confirmed.length?["No scope confirmed yet."]:[]),
    ...["Must-have","Unspecified","Optional"].flatMap(label=>group(label).map(r=>"- "+(label==="Unspecified"?"Priority unset":label)+" · "+r.kinds.join(" / ")+" · "+clean(r.text)+ref(r)+(!client&&r.edited?" (reviewed)":""))),
    "## Exclusions",...(!excluded.length?["No exclusions recorded."]:[]),
    ...excluded.map((r) => "- " + clean(r.text)+ref(r)),
    "## To be confirmed",
    ...open.map((r) => "- " + clean(r.text)+ref(r)),
    ...missing.map((f) => "- " + f.name),
    "## Client questions",
    ...questions.map((f,i) => (i+1)+". " + clean(f.ask)),
    "## Delivery checklist",
    ...(tasks.length?tasks.map(r=>"- ["+(r.done?"x":" ")+"] "+clean(r.text)+ref(r)):["No confirmed delivery tasks yet."]),
    ...(client?[]:["## Evidence",
    ...rows.map(
      (r, i) =>
        "- [E" +
        (i + 1) +
        "] " +
        (r.origin || "Client reply") +
        " · " +
        r.status +
        " · “" +
        clean(r.q) +
        "”",
    )]),
  ].join("\n");
  function change(r, p) {
    save({
      ...doc,
      rows: rows.map((x) => (x === r ? { ...x, ...p, done:false, edited: true } : x)),
      history:
        history.at(-1) === "Edited · " + r.q
          ? history
          : [...history, "Edited · " + r.q],
    });
  }
  let pos = 0,
    marks = [];
  for (let r of rows
    .filter((r) => Number.isInteger(r.start))
    .sort((a, b) => a.start - b.start)) {
    marks.push(
      source.slice(pos, r.start),
      <mark
        key={r.id}
        className={r.status + (focus === r.id ? " selected" : "")}
        onClick={() => {
          show(r.id);
          go(0);
          setTimeout(
            () =>
              document
                .getElementById("row" + r.id)
                ?.scrollIntoView({ block: "center" }),
            50,
          );
        }}
      >
        {r.q}
      </mark>,
    );
    pos = r.start + r.q.length;
  }
  marks.push(source.slice(pos));
  return (
    <>
      {header}
      <main>
        <div className="line">
          <h2>Scope review</h2>
          
          <div className="stamps">
            <span className="Confirmed">{confirmed.length} confirmed</span>
            <span className="Unclear">{open.length} unclear</span>
            <span className="Missing">{missing.length} missing</span>
          </div>
          <button onClick={() => copy(output)}>{client?"Copy client brief ↗":"Copy all ↗"}</button>
        </div>
        <Compare key={doc.savedAt} files={account.files||[]} rows={rows}/>
        <div className="grid">
          <aside>
            <article>
              <div className="line">
                <small>ORIGINAL REQUEST</small>
                <button
                  onClick={() => {
                    input(doc.message ?? source);
                    changeItems(doc.items || []);
                    edit(true);
                    propose(null);
                    window.scrollTo(0, 0);
                  }}
                >
                  Edit message ✎
                </button>
              </div>
              <p className="source">{marks}</p>
              {doc.diagnostics?.attempts && (
                <details>
                  <summary>How this was analysed</summary><p>{doc.mode}</p>
                  <p>
                    {doc.diagnostics.attempts.length
                      ? doc.diagnostics.attempts
                          .map((a) => a.provider + " · " + a.status)
                          .join(" → ")
                      : "No external model configured. Local analysis only."}
                  </p>
                  <p>
                    Model annotations matched {doc.diagnostics.matched} of{" "}
                    {doc.diagnostics.total} source fragments. Local rules ran on
                    all fragments. A matching quote does not guarantee a correct
                    classification.
                  </p>
                </details>
              )}
              {typeof focus === "string" &&
                !rows.some((r) => r.id === focus) && (
                  <mark>Client reply · {focus}</mark>
                )}
              <hr />
              <h3>Scope map · {map.reduce((n, f) => n + f.points, 0)}%</h3>
              {map.map((f) => (
                <div className="line" key={f.name}>
                  {f.name}
                  <span className={f.status}>{f.status}</span>
                </div>
              ))}
              <details>
                <summary>How coverage works</summary>Full weight for resolved
                topics, half for unclear, zero for missing. Coverage measures
                topics, not approval.
                <p>{map.map((f) => f.name + " " + f.w).join(" · ")}</p>
              </details>
            </article>
            <details>
              <summary>Change log ({history.length})</summary>
              {history.map((h, i) => (
                <p key={i}>{h}</p>
              ))}
            </details>
          </aside>
          <section>
            <nav>
              {["Evidence", "Questions", "Brief"].map((x, i) => (
                <button
                  className={tab === i ? "active" : ""}
                  key={x}
                  onClick={() => {
                    go(i);
                    propose(null);
                  }}
                >
                  {x}
                </button>
              ))}
            </nav>
            <div key={tab} className="enter">
              {tab === 0 ? (
                <>
                  <p>
                    Click a quote to locate it. Edit any line before sharing.
                  </p>
                  {rows.map((r) => (
                    <article
                      key={r.id}
                      id={"row" + r.id}
                      className={focus === r.id ? "chosen" : ""}
                    >
                      <select
                        aria-label="Topic"
                        value={r.kinds[0]}
                        onChange={(e) => change(r, { kinds: [e.target.value] })}
                      >
                        {[...fields.map((f) => f[0]), "Other"].map((k) => (
                          <option key={k}>{k}</option>
                        ))}
                      </select>
                      <div className="line">
                        <small>
                          {r.kinds.join(" / ")}{" "}
                          {r.edited ? "· Edited by you" : ""}
                        </small>
                        <select
                          aria-label="Classification"
                          className={r.status}
                          value={r.status}
                          onChange={(e) =>
                            change(r, { status: e.target.value })
                          }
                        >
                          {["Confirmed", "Unclear", "Excluded"].map((x) => (
                            <option key={x}>{x}</option>
                          ))}
                        </select>
                      </div>
                      {r.status!=="Excluded"&&<label>Priority <select aria-label="Priority" value={priority(r)} onChange={e=>change(r,{priority:e.target.value})}>{["Unspecified","Must-have","Optional"].map(x=><option key={x}>{x}</option>)}</select></label>}
                      {design(r.q).map(([name, info]) => (
                        <p key={name}>
                          <b>{name}</b> · {info}
                        </p>
                      ))}
                      <textarea
                        aria-label="Requirement"
                        value={r.text}
                        onChange={(e) => change(r, { text: e.target.value })}
                      />
                      <div className="line">
                        <small>{r.origin || "Client reply"}</small>
                        <button
                          className="quote"
                          onClick={() => {
                            show(r.start == null ? r.q : r.id);
                            document
                              .querySelector("aside")
                              .scrollIntoView({ block: "nearest" });
                          }}
                        >
                          ↖ “{r.q}”
                        </button>
                        <button
                          onClick={() =>
                            save({
                              ...doc,
                              rows: rows.filter((x) => x !== r),
                              history: [...history, "Removed · " + r.text],
                            })
                          }
                        >
                          Remove
                        </button>
                      </div>
                    </article>
                  ))}
                  <h3>Missing details</h3>
                  {missing.map((f) => f.name).join(" · ") || "None detected"}
                </>
              ) : tab === 1 ? (
                <>
                  <div className="line">
                    <h3>Ask these first</h3>
                    <button
                      onClick={() =>
                        copy(
                          questions
                            .slice(0, 5)
                            .map((f) => f.ask)
                            .join("\n"),
                        )
                      }
                    >
                      Copy top 5
                    </button>
                  </div>
                  <Message questions={questions} title={doc.title} copy={copy}/>
                  {!questions.length && "No open questions."}
                  {questions.map((f, i) => (
                    <article key={i}>
                      <small>
                        {i + 1} / {f.name} · {f.why}
                      </small>
                      <h3>{f.ask}</h3>
                      {review?.i === i ? (
                        <>
                          <p>
                            Before ·{" "}
                            {rows.find((r) => r.id === f.id)?.text || "Missing"}
                          </p>
                          <textarea
                            maxLength={2000}
                            placeholder="Paste the client’s answer"
                            value={review.text}
                            onChange={(e) =>
                              propose({ i, text: e.target.value })
                            }
                          />
                          <label>
                            Proposed status
                            <select
                              aria-label="Reply status"
                              value={decision}
                              onChange={(e) =>
                                propose({ ...review, status: e.target.value })
                              }
                            >
                              {["Confirmed", "Unclear", "Excluded"].map((x) => (
                                <option key={x}>{x}</option>
                              ))}
                            </select>
                          </label>
                          {suggested === "Unclear" && (
                            <p>
                              Check this reply for missing context before
                              confirming it.
                            </p>
                          )}
                          {!!conflicts.length &&
                            f.why.startsWith("Check competing") && (
                              <label>
                                <input
                                  type="checkbox"
                                  checked={!!review.resolve}
                                  onChange={(e) =>
                                    propose({
                                      ...review,
                                      resolve: e.target.checked,
                                    })
                                  }
                                />{" "}
                                Replace the other conflicting entries too (
                                {conflicts.map((r) => r.text).join(" / ")})
                              </label>
                            )}
                          <p>
                            After · {decision} — {review.text}
                          </p>
                          <button
                            disabled={!review.text.trim()}
                            onClick={() => {
                              let q = review.text.trim(),
                                prev = rows.find((r) => r.id === f.id);
                              save({
                                ...doc,
                                rows: [
                                  ...rows.filter(
                                    (r) =>
                                      r !== prev &&
                                      !(
                                        review.resolve && conflicts.includes(r)
                                      ),
                                  ),
                                  {
                                    id: Date.now(),
                                    q,
                                    text: q,
                                    kinds: prev?.kinds || [f.name],
                                    status: decision,
                                    origin: "Client reply",
                                    reason:
                                      decision === "Unclear"
                                        ? "Needs clarification"
                                        : "",
                                    edited: true,
                                  },
                                ],
                                history: [
                                  ...history,
                                  (prev?.text || f.name) +
                                    (review.resolve
                                      ? " / " +
                                        conflicts.map((r) => r.text).join(" / ")
                                      : "") +
                                    " → " +
                                    q +
                                    " (" +
                                    decision +
                                    ")",
                                ],
                              });
                              propose(null);
                              show(q);
                            }}
                          >
                            Apply reply
                          </button>
                          <button onClick={() => propose(null)}>Reject</button>
                        </>
                      ) : (
                        <button onClick={() => propose({ i, text: "" })}>
                          ＋ Review reply
                        </button>
                      )}
                    </article>
                  ))}
                </>
              ) : (
                <>
                  <div className="line">
                    <label className="format">Export version <select value={client?"client":"internal"} onChange={e=>setClient(e.target.value==="client")}><option value="internal">Team · with evidence</option><option value="client">Client · no evidence appendix</option></select></label>
                    <button onClick={() => go(0)}>Edit evidence</button>
                    <button
                      onClick={() => {
                        let a = document.createElement("a");
                        a.href = URL.createObjectURL(new Blob([output]));
                        a.download = client?"Client-Brief.md":"Brief.md";
                        a.click();
                        setTimeout(() => URL.revokeObjectURL(a.href), 2000);
                      }}
                    >
                      Save .md
                    </button>
                    <button onClick={() => print()}>Print / PDF</button>
                  </div>
                  <label className="format">Project title<input placeholder="Project brief" maxLength={50} value={doc.title||""} onChange={e=>save({...doc,title:e.target.value})}/></label>
                  {tasks.length>0&&<details className="scopeTools"><summary>Delivery progress · {tasks.filter(r=>r.done).length}/{tasks.length}</summary>
                  {tasks.map(r=><label key={r.id}><input type="checkbox" checked={!!r.done} onChange={e=>save({...doc,rows:rows.map(x=>x===r?{...x,done:e.target.checked}:x)})}/>{r.text}</label>)}</details>}
                  <article>
                    <div className="printBrief">
                      <div className="letterhead">BriefReady <small>{client?"CLIENT REVIEW":"TEAM REVIEW"} · {new Date(doc.savedAt).toLocaleDateString()}</small></div>
                      {output
                        .split("\n")
                        .map((line, i) =>
                          line.startsWith("# ") ? (
                            <h2 key={i}>{line.slice(2)}</h2>
                          ) : line.startsWith("## ") ? (
                            <h3 key={i}>{line.slice(3)}</h3>
                          ) : (
                            <p key={i}>
                              {line
                                .replace(/^- \[ \] /, "☐ ")
                                .replace(/^- \[x\] /, "✓ ").replace(/^- /, "• ")}
                            </p>
                          ),
                        )}
                    </div>
                  </article>
                </>
              )}
            </div>
          </section>
        </div>
      </main>
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
