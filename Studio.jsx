import React, { useState as state, useRef } from "react";
export function Password({ label = "Password", name = "password", onChange }) {
  const [visible, toggle] = state(false);
  return (
    <label>
      {label}
      <div className="pass">
        <input
          type={visible ? "text" : "password"}
          name={name}
          required
          minLength={10}
          maxLength={128}
          onChange={onChange}
          placeholder="At least 10 characters"
        />
        <button
          type="button"
          aria-label={visible ? "Hide password" : "Show password"}
          onClick={() => toggle(!visible)}
        >
          <svg
            viewBox="0 0 24 24"
            width="22"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <path d="M2 12Q12 -3 22 12Q12 27 2 12Z" />
            <circle cx="12" cy="12" r="3" />
            {visible && <path d="M2 2L22 22" />}
          </svg>
        </button>
      </div>
    </label>
  );
}
export function Auth({ panel, user, api, fail, dialog }) {
  const [pw, change] = state(""),
    [pending, set] = state(false);
  const signup = panel === "Sign up",
    settings = panel === "Settings",
    remove = panel === "Delete account",
    reset = panel === "Change password";
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        let d = Object.fromEntries(new FormData(e.target));
        if (signup && d.password !== d.confirm)
          return fail("Passwords do not match.");
        set(true);
        await api(
          settings
            ? "settings"
            : signup
              ? "signup"
              : remove
                ? "remove"
                : reset
                  ? "password"
                  : "login",
          d,
        );
        set(false);
      }}
    >
      {(signup || settings) && (
        <label>
          Display name
          <input
            required
            name="name"
            maxLength="50"
            defaultValue={user?.name}
          />
        </label>
      )}
      {settings ? (
        <>
          <p>{user.email}</p>
          <label>
            <input type="checkbox" name="motion" defaultChecked={user.motion} />{" "}
            Reduce motion
          </label>
          <button type="button" onClick={() => dialog("Change password")}>
            Change password
          </button>{" "}
          <button type="button" onClick={() => dialog("Delete account")}>
            Delete account
          </button>
          <br />
          <br />
        </>
      ) : (
        <>
          {remove && (
            <p>
              This permanently removes your account and all saved briefs. Enter
              your current password to proceed.
            </p>
          )}
          {!user && (
            <label>
              Email
              <input required name="email" type="email" />
            </label>
          )}
          <Password onChange={(e) => change(e.target.value)} />
          {signup && (
            <>
              <meter
                min="0"
                max="4"
                value={
                  Number(pw.length >= 10) +
                  Number(pw.length >= 14) +
                  Number(/\d/.test(pw)) +
                  Number(/[^\w]/.test(pw))
                }
              />{" "}
              Password strength estimate
              <Password name="confirm" label="Confirm password" />
            </>
          )}
          {reset && <Password name="new" label="New password" />}
        </>
      )}
      <button className="main" disabled={pending}>
        {pending ? "Working…" : settings ? "Save settings" : panel}
      </button>
    </form>
  );
}
export function Files({ files, load, api }) {
  const [query, filter] = state(""),
    [del, ask] = state(null),
    [rename, select] = state(null);
  return (
    <>
      <input
        placeholder="Search titles and messages"
        onChange={(e) => filter(e.target.value)}
      />
      {!files.length && <p>Your saved projects will appear here.</p>}
      {files
        .filter((x) =>
          ((x.doc.title || "") + " " + x.doc.source)
            .toLowerCase()
            .includes(query.toLowerCase()),
        )
        .map(({ id, doc }) => (
          <div className="file" key={id}>
            <button onClick={() => load(doc)}>
              {doc.title || doc.source.slice(0, 48)} ↗
            </button>
            <p>{doc.savedAt && new Date(doc.savedAt).toLocaleString()}</p>
            {rename === id ? (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await api("rename", {
                    id,
                    name: e.target.elements.title.value,
                  });
                  select(null);
                }}
              >
                <input
                  name="title"
                  required
                  maxLength="50"
                  defaultValue={doc.title || doc.source.slice(0, 38)}
                />
                <button>Save name</button>
              </form>
            ) : (
              <button onClick={() => select(id)}>Rename</button>
            )}
            {del === id ? (
              <>
                <button onClick={() => api("delete", { id })}>
                  Confirm delete
                </button>
                <button onClick={() => ask(null)}>Cancel</button>
              </>
            ) : (
              <button onClick={() => ask(id)}>Delete</button>
            )}
          </div>
        ))}
    </>
  );
}
export function Intake({ items, change, lock, disabled }) {
  const [msg, tell] = state(""),
    [cloud, allow] = state(false),
    [record, set] = state(false);
  const recorder = useRef(),
    picker = useRef(), reader=useRef();
 const [page,selectPage]=state(0)
 const audioTypes=".mp3,.wav,.webm,.m4a,.ogg,.mp4,.flac"
 function choose(audio){picker.current.accept=audio?audioTypes:".txt,.docx,.pdf,.webp,.png,.jpg,.jpeg,"+audioTypes;picker.current.click()}
 function expand(i){selectPage(i);reader.current.showModal()}
 function revise(i,value){change(items.map((x,n)=>n===i?{...x,text:value,edited:true}:x))}
  React.useEffect(
    () => () => {
      if (recorder.current) {
        recorder.current.onstop = null;
        recorder.current.stream.getTracks().forEach((t) => t.stop());
      }
    },
    [],
  );
  async function upload(file) {
    if (!file) return;
    if (file.size > 11 * 1024 * 1024)
      return tell("Choose a file smaller than 11 MB.");
    lock(true);
    tell("Reading " + file.name + "…");
    try {
      let data = new FormData();
      data.append("file", file);
      data.append("cloud", cloud ? "yes" : "no");
      let r = await fetch("/extract", {
        method: "POST",
        headers: { "X-Brief": "1" },
        body: data,
      });
      let j = await r.json();
      if (!r.ok) throw Error(j.error);
      change([...items, ...j.items]);
      tell(
        "Check the extracted wording before analysis." +
          (j.skipped ? " Skipped " + j.skipped + " empty sections." : ""),
      );
    } catch (e) {
      tell(e.message);
    } finally {
      lock(false);
    }
  }
  async function mic() {
    if (record) {
      recorder.current.stop();
      return;
    }
    try {
      if (!window.MediaRecorder) throw Error();
      let stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      let rec = (recorder.current = new MediaRecorder(stream)),
        chunks = [];
      rec.ondataavailable = (e) => chunks.push(e.data);
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        set(false);
        upload(
          new File(
            chunks,
            rec.mimeType.includes("mp4") ? "recording.mp4" : "recording.webm",
            { type: rec.mimeType },
          ),
        );
      };
      rec.start();
      set(true);
      lock(true);
      tell("Recording · auto-stop after 3 minutes");
      setTimeout(() => {
        if (rec.state === "recording") rec.stop();
      }, 179000);
    } catch {
      tell(
        "Allow microphone access on localhost or HTTPS, or upload a voice note.",
      );
    }
  }
  return (
    <div
      className="intake"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        if (!disabled) upload(e.dataTransfer.files[0]);
      }}
    >
      <input
        hidden
        type="file"
        ref={picker}
        accept=".txt,.docx,.pdf,.webp,.png,.jpg,.jpeg,.mp3,.wav,.webm,.m4a,.ogg,.mp4,.flac"
        onChange={(e) => {
          upload(e.target.files[0]);
          e.target.value = "";
        }}
      />
      <button disabled={disabled} onClick={() => choose(false)}>
        ＋ Attach file
      </button>
      <button disabled={disabled} onClick={()=>choose(true)}>↑ Upload audio</button>
      <button disabled={disabled && !record} onClick={mic}>
        {record ? "■ Stop recording" : "● Record voice"}
      </button>
      <p>PDF, Word, TXT, screenshots · 11 MB per file</p>
      <label>
        <input
          type="checkbox"
          disabled={disabled}
          checked={cloud}
          onChange={(e) => allow(e.target.checked)}
        />{" "}
        Allow Groq to transcribe audio if local speech is off. Tick before uploading or recording.
      </label>
      <p>Audio · MP3, WAV, M4A, OGG, WebM, MP4 or FLAC</p>
      <div role="status">{msg}</div>
      <dialog ref={reader} className="reader" aria-label="Review extracted text">
        <div className="line"><b>Review source</b><button onClick={()=>reader.current.close()}>Done ✓</button></div>
        {items[page]&&<>
          <p>{items[page].label}</p>
          <textarea aria-label="Expanded source" value={items[page].text} onChange={e=>revise(page,e.target.value)} />
          <div className="line"><button disabled={!page} onClick={()=>selectPage(page-1)}>← Previous</button>
          {page+1} of {items.length}
          <button disabled={page===items.length-1} onClick={()=>selectPage(page+1)}>Next →</button></div>
        </>}
      </dialog>
      {items.map((x, i) => (
        <div className="clip" key={i}><button disabled={disabled} onClick={()=>expand(i)}>Expand ↗</button> 
          <small>
            {x.label}
            {x.edited ? " · corrected" : ""}
          </small>
          <textarea
            aria-label={x.label}
            disabled={disabled}
            value={x.text}
            onChange={(e) =>
              change(
                items.map((y, n) =>
                  n === i ? { ...x, text: e.target.value, edited: true } : y,
                ),
              )
            }
          />
          <button
            disabled={disabled}
            onClick={() => change(items.filter((_, n) => n !== i))}
          >
            Remove source
          </button>
        </div>
      ))}
    </div>
  );
}
