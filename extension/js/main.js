(function () {
const {
  splitCaption, mergeWithNext, mergeWithPrev, deleteCaption,
  findMatches, matchAfter, replaceAll, replaceMatch, captionAt, toSrt, parseSrt, fmtTime,
} = window.captionEngine;
const { openSrt, saveSrt, sendToTimeline, seek, playhead } = window.cepBridge;

const $ = (id) => document.getElementById(id);
const list = $("list"), status = $("status");
const findQ = $("findQ"), replQ = $("replQ");
const caseCb = $("case"), wordCb = $("word");
const syncCb = $("sync"), halfCb = $("half");

const SAVE_KEY = "com.rasu.captioneditor.caps";

let caps = [];
let history = [];
let matches = [];
let matchIdx = -1;
let lastTyped = 0;
let playSec = NaN;

const say = (m) => (status.textContent = m);
// row: the caption that undo should put the cursor back into. Resetting lastTyped keeps later typing in its own undo step.
const snapshot = (row = -1) => { history.push({ caps, row }); if (history.length > 100) history.shift(); lastTyped = 0; };
const fail = (e) => say(`Error: ${(e && e.message) || e}`); // no ?. or ??: Premiere 15.0-15.3 runs Chromium 74
const save = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(caps)); } catch (e) { fail(e); } };

function apply(r, row) {
  if (!r) return;
  snapshot(row);
  caps = r.captions;
  render({ i: r.focus, caret: r.caret });
}

function refreshMatches() {
  matches = findMatches(caps, findQ.value, { caseSensitive: caseCb.checked, wholeWord: wordCb.checked });
  matchIdx = Math.min(matchIdx, matches.length - 1); // -1: not on a match yet
  const hit = new Set(matches.map((m) => m.cap));
  list.querySelectorAll(".row").forEach((row, i) => row.classList.toggle("hit", hit.has(i)));
  say(findQ.value ? `${matches.length} match${matches.length === 1 ? "" : "es"}` : "");
}

function markPlaying() {
  const old = list.querySelector("[aria-current]");
  const row = list.children[captionAt(caps, playSec)];
  if (row === old) return;
  if (old) old.removeAttribute("aria-current");
  if (!row) return;
  row.setAttribute("aria-current", "true");
  // Don't scroll away from a caption that is being edited.
  if (document.hasFocus() && list.contains(document.activeElement)) return;
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  row.scrollIntoView({ block: "center", behavior: still ? "auto" : "smooth" });
}

// Premiere has no playhead event for panels, so poll. Waits for each answer, so calls never pile up.
async function followPlayhead() {
  playSec = await playhead();
  markPlaying();
  setTimeout(followPlayhead, 200);
}

function goTo(step) {
  refreshMatches();
  if (!matches.length) return;
  if (matchIdx < 0 && step < 0) matchIdx = 0; // first Prev goes to the last match
  matchIdx = (matchIdx + step + matches.length) % matches.length;
  const m = matches[matchIdx];
  const ta = list.querySelectorAll("textarea")[m.cap] ;
  ta.focus();
  ta.setSelectionRange(m.start, m.end);
  say(`Match ${matchIdx + 1} of ${matches.length}`);
}

function render(focus) {
  list.textContent = "";
  caps.forEach((c, i) => {
    const row = document.createElement("div");
    row.className = "row";
    const num = document.createElement("span");
    num.className = "num";
    num.textContent = String(i + 1);
    const ta = document.createElement("textarea");
    ta.rows = 2;
    ta.value = c.text;
    const time = document.createElement("div");
    time.className = "time";
    time.textContent = `${fmtTime(c.startSec)} → ${fmtTime(c.endSec)}`;
    const plus = document.createElement("button");
    plus.textContent = "+";
    plus.title = "Split at the cursor";
    const del = document.createElement("button");
    del.textContent = "🗑";
    del.title = "Delete caption";

    ta.addEventListener("focus", () => { if (syncCb.checked) seek(c.startSec).catch(fail); });
    ta.addEventListener("input", () => {
      if (Date.now() - lastTyped > 800) snapshot(i); // one undo step per burst of typing
      lastTyped = Date.now();
      caps = caps.map((x, k) => (k === i ? { ...x, text: ta.value } : x));
      refreshMatches();
      save();
    });
    ta.addEventListener("keydown", (e) => {
      const at = ta.selectionStart, collapsed = at === ta.selectionEnd;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        undo();
      } else if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        doSplit(i, at);
      } else if (e.key === "Delete" && collapsed && at === ta.value.length) {
        const r = mergeWithNext(caps, i);
        if (r) { e.preventDefault(); apply(r, i); }
      } else if (e.key === "Backspace" && collapsed && at === 0) {
        const r = mergeWithPrev(caps, i);
        if (r) { e.preventDefault(); apply(r, i); }
      }
    });
    plus.addEventListener("click", () => doSplit(i, ta.selectionStart));
    del.addEventListener("click", () => caps.length && apply(deleteCaption(caps, i), i));

    row.append(num, ta, time, plus, del);
    list.append(row);
  });
  if (focus && caps.length) {
    const ta = list.querySelectorAll("textarea")[focus.i] ;
    ta.focus();
    ta.setSelectionRange(focus.caret, focus.caret);
  }
  refreshMatches();
  markPlaying();
  save();
}

function doSplit(i, at) {
  const r = splitCaption(caps, i, at, { mode: halfCb.checked ? "half" : "proportional" });
  if (r) apply(r, i);
  else say("Put the cursor inside the text to split.");
}

function undo() {
  const prev = history.pop();
  if (!prev) return say("Nothing to undo.");
  // Keep the cursor in a caption, or the next Ctrl+Z goes to Premiere instead of this panel.
  const current = [...list.querySelectorAll("textarea")].indexOf(document.activeElement);
  caps = prev.caps;
  lastTyped = 0;
  const i = Math.min(prev.row < 0 ? current : prev.row, caps.length - 1);
  render(i < 0 ? undefined : { i, caret: caps[i].text.length });
}

function replaceCurrent() {
  refreshMatches();
  if (!matches.length) return;
  const m = matches[Math.max(matchIdx, 0)];
  snapshot(m.cap);
  caps = replaceMatch(caps, m, replQ.value);
  render();
  matchIdx = matchAfter(matches, m.cap, m.start + replQ.value.length);
  goTo(0);
}

$("load").addEventListener("click", async () => {
  try {
    const text = await openSrt();
    if (text === null) return;
    snapshot();
    caps = parseSrt(text);
    render();
    say(`Loaded ${caps.length} captions.`);
  } catch (e) { fail(e); }
});
$("clear").addEventListener("click", () => {
  if (!caps.length) return say("Nothing to clear.");
  snapshot();
  caps = [];
  render();
  say("Cleared. Undo brings the captions back.");
});
$("export").addEventListener("click", async () => {
  try { say((await saveSrt(toSrt(caps))) ? "Saved .srt." : "Export cancelled."); } catch (e) { fail(e); }
});
$("send").addEventListener("click", async () => {
  if (!caps.length) return say("Nothing to send. Load an .srt first.");
  $("send").disabled = true; // a second click would add a second track
  try {
    say(await sendToTimeline(toSrt(caps)));
  } catch (e) { fail(e); }
  $("send").disabled = false;
});
$("undo").addEventListener("click", undo);
$("next").addEventListener("click", () => goTo(1));
$("prev").addEventListener("click", () => goTo(-1));
$("replace").addEventListener("click", replaceCurrent);
$("replaceAll").addEventListener("click", () => {
  const r = replaceAll(caps, findQ.value, replQ.value, { caseSensitive: caseCb.checked, wholeWord: wordCb.checked });
  if (!r.count) return say("No matches.");
  snapshot();
  caps = r.captions;
  render();
  say(`Replaced ${r.count}.`);
});
[findQ, caseCb, wordCb].forEach((el) => el.addEventListener("input", () => { matchIdx = -1; refreshMatches(); }));

try { caps = JSON.parse(localStorage.getItem(SAVE_KEY)) || []; } catch (e) { fail(e); }
render();
if (caps.length) say(`Restored ${caps.length} captions from last time.`);
followPlayhead().catch(fail);
})();
