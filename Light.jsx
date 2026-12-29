import React, { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";

// The head tracks the pointer. Each following joint pulls toward the last,
// giving fast gestures a longer tail without replacing the native pointer.
export function Flow({ light = false, quiet = false }) {
  const ref = useRef(null);
  useEffect(() => {
    const canvas = ref.current,
      ctx = canvas.getContext("2d");
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    let target = null,
      trail = [],
      frame = 0,
      prev = 0,
      width,
      height;
    function resize() {
      width = innerWidth;
      height = innerHeight;
      const scale = Math.min(devicePixelRatio, 1.5);
      canvas.width = width * scale;
      canvas.height = height * scale;
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
    }
    function draw(time) {
      frame = 0;
      ctx.clearRect(0, 0, width, height);
      if (
        !target ||
        reduce.matches ||
        document.body.classList.contains("still")
      )
        return;
      const dt = Math.max(0.4, Math.min(2.5, (time - prev) / 16.67));
      prev = time;
      let last = target;
      for (let [i, p] of trail.entries()) {
        let k = 1 - Math.pow(i === 0 ? 0.27 : 0.53, dt);
        p.x += (last.x - p.x) * k;
        p.y += (last.y - p.y) * k;
        last = p;
      }
      const head = trail[0],
        tail = trail.at(-1),
        speed = Math.min(1, Math.hypot(head.x - tail.x, head.y - tail.y) / 220);
      const radius = quiet ? 175 : Math.min(340, width * 0.4);
      let halo = ctx.createRadialGradient(
        head.x,
        head.y,
        0,
        head.x,
        head.y,
        radius,
      );
      halo.addColorStop(0, light ? "#ff7d32ed" : "#fff7cc99");
      halo.addColorStop(0.3, light ? "#ffa42ca0" : "#aaadff55");
      halo.addColorStop(1, "#635bff00");
      ctx.fillStyle = halo;
      ctx.fillRect(head.x - radius, head.y - radius, 2 * radius, 2 * radius);
      ctx.lineCap = "round";
      for (let j = -1; j <= 1; j++) {
        let a = head;
        for (let i = 1; i < trail.length; i++) {
          const t = i / trail.length,
            p = trail[i],
            bend = j * speed * 15 * Math.sin(t * Math.PI * 2);
          const b = { x: p.x + bend, y: p.y - bend * 0.8 };
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.lineWidth = (1 - t) * (j === 0 ? 3 : 1.5) + 0.2;
          ctx.globalAlpha = (1 - t) * speed;
          ctx.strokeStyle = (
            light
              ? ["#2b4bff", "#ff528f", "#764cff"]
              : ["#ff8ccd", "#fffbc9", "#91baff"]
          )[j + 1];
          ctx.stroke();
          a = b;
        }
      }
      ctx.globalAlpha = 1;
      if (speed > 0.001) frame = requestAnimationFrame(draw);
    }
    function move(e) {
      if (e.pointerType === "touch" || reduce.matches) return;
      target = { x: e.clientX, y: e.clientY };
      if (!trail.length)
        trail = Array.from({ length: quiet ? 10 : 22 }, () => ({ ...target }));
      if (!frame) frame = requestAnimationFrame(draw);
    }
    function clear() {
      target = null;
      trail = [];
      ctx.clearRect(0, 0, width, height);
    }
    resize();
    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", move);
    document.addEventListener("pointerleave", clear);
    window.addEventListener("blur", clear);
    reduce.addEventListener("change", clear);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", move);
      document.removeEventListener("pointerleave", clear);
      window.removeEventListener("blur", clear);
      reduce.removeEventListener("change", clear);
    };
  }, [light, quiet]);
  return (
    <canvas
      aria-hidden="true"
      ref={ref}
      className={"ribbon " + (quiet ? "quiet" : light ? "day" : "night")}
    />
  );
}

export function Landing({ header, dialog, offline, day, panel }) {
  const [light, setLight] = useState(false);
  const curtain = useRef(null);
  useEffect(() => {
    if (panel) setLight(true);
  }, [panel]);
  useEffect(() => {
    const el = curtain.current;
    if (!el) return;
    function follow(e) {
      if (e.pointerType === "touch") return;
      el.style.setProperty("--beam-x", e.clientX + "px");
      el.style.setProperty("--beam-y", e.clientY + "px");
    }
    function hide() {
      el.style.setProperty("--beam-x", "-600px");
    }
    window.addEventListener("pointermove", follow);
    document.addEventListener("pointerleave", hide);
    window.addEventListener("blur", hide);
    return () => {
      window.removeEventListener("pointermove", follow);
      document.removeEventListener("pointerleave", hide);
      window.removeEventListener("blur", hide);
    };
  }, [light]);
  function switchLight(e) {
    const box = e.currentTarget.getBoundingClientRect();
    const x = box.left + box.width / 2,
      y = box.top + box.height / 2;
    if (
      !document.startViewTransition ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      setLight(!light);
      return;
    }
    const tr = document.startViewTransition(() =>
      flushSync(() => setLight(!light)),
    );
    tr.ready
      .then(() =>
        document.documentElement.animate(
          {
            clipPath: [
              "circle(0px at " + x + "px " + y + "px)",
              "circle(" +
                Math.hypot(innerWidth, innerHeight) +
                "px at " +
                x +
                "px " +
                y +
                "px)",
            ],
          },
          {
            duration: 750,
            easing: "cubic-bezier(.2,.7,.2,1)",
            pseudoElement: "::view-transition-new(root)",
          },
        ),
      )
      .catch(() => {});
  }
  return (
    <div
      className={
        "foyer " + (day ? "day" : "night") + (light ? "" : " blackout")
      }
      onFocusCapture={(e) => {
        if (
          !light &&
          !e.target.closest(".lampBar") &&
          e.target.matches(":focus-visible")
        )
          setLight(true);
      }}
    >
      {header}
      <div className="lampBar">
        <button className="lamp" onClick={switchLight} aria-pressed={light}>
          <svg
            viewBox="0 0 24 24"
            width="22"
            height="22"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d="M9 17c0-3-4-4-4-9a7 7 0 0114 0c0 5-4 6-4 9zM9 20h6m-5 3h4M12 17v-6m-2-2 2 2 2-2" />
          </svg>
          {light ? "Lights off" : "Lights on"}
          <span aria-hidden="true" />
        </button>
      </div>
      <main className="stage">
        <section>
          <small>01 &nbsp; / &nbsp; PROJECT INTAKE</small>
          <h1>
            CLIENT SAID
            <br />
            <em>“ASAP.”</em>
            <br />
            MEANING?
          </h1>
          <p>
            Turn a message, document or voice note into a brief. See what’s
            confirmed, what’s unclear and what to ask next.
          </p>
          {offline ? (
            <p>Run Start-BriefReady.bat to open your workspace.</p>
          ) : (
            <button className="start" onClick={() => dialog("Sign up")}>
              Create account <b>↗</b>
            </button>
          )}
        </section>
        <section className="orbit" aria-label="Example of a client request">
          <svg
            className="threads"
            aria-hidden="true"
            viewBox="-250 -250 500 500"
            fill="none"
          >
            {Array.from({ length: 68 }, (_, i) => (
              <ellipse
                key={i}
                rx="200"
                ry="114"
                cx="26"
                cy="0"
                transform={"rotate(" + (i * 360) / 68 + ")"}
                stroke="currentColor"
                strokeWidth=".85"
                opacity={0.28 + 0.25 * Math.sin(i * 0.31) ** 2}
              />
            ))}
          </svg>
          <div className="ask">?</div>
          <div className="ticket t1">
            <small>✓ CONFIRMED</small>Bakery website
          </div>
          <div className="ticket t2">
            <small>? UNCLEAR</small>“ASAP”
          </div>
          <div className="ticket t3">
            <small>＋ MISSING</small>Launch date
          </div>
        </section>
      </main>
      <div className="edge">
        <small>BRIEFREADY &nbsp; / &nbsp; STUDIO</small>
        <small>
          TEXT &nbsp; ✳ &nbsp; PDF &nbsp; ✳ &nbsp; IMAGE &nbsp; ✳ &nbsp; VOICE
        </small>
      </div>
      <Flow light={day} />
      {!light && <div ref={curtain} className="curtain" aria-hidden="true" />}
    </div>
  );
}
