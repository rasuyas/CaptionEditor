(function () {
const {
  splitCaption, mergeWithNext, mergeWithPrev, deleteCaption,
  findMatches, replaceAll, replaceMatch, toSrt, parseSrt, fmtTime,
} = window.captionEngine;
const { openSrt, saveSrt, sendToTimeline, seek } = window.cepBridge;

const $ = (id) => document.getElementById(id);
const list = $("list"), status = $("status");
const findQ = $("findQ"), replQ = $("replQ");
const caseCb = $("case"), wordCb = $("word");
const syncCb = $("sync"), halfCb = $("half");

let caps = [];
let history = [];
let matches = [];
let matchIdx = -1;
let lastTyped = 0;

const say = (m) => (status.textContent = m);
const snapshot = () => { history.push(caps); if (history.length > 100) history.shift(); };
const fail = (e) => say(`Error: ${e?.message ?? e}`);

function apply(r) {
  if (!r) return;
  snapshot();
  caps = r.captions;
  render({ i: r.focus, caret: r.caret });
}

function refreshMatches() {
  matches = findMatches(caps, findQ.value, { caseSensitive: caseCb.checked, wholeWord: wordCb.checked });
  matchIdx = matches.length ? Math.min(Math.max(matchIdx, 0), matches.length - 1) : -1;
  const hit = new Set(matches.map((m) => m.cap));
  list.querySelectorAll(".row").forEach((row, i) => row.classList.toggle("hit", hit.has(i)));
  say(findQ.value ? `${matches.length} match${matches.length === 1 ? "" : "es"}` : "");
}

function goTo(step) {
  refreshMatches();
  if (!matches.length) return;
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
      if (Date.now() - lastTyped > 800) snapshot(); // one undo step per burst of typing
      lastTyped = Date.now();
      caps = caps.map((x, k) => (k === i ? { ...x, text: ta.value } : x));
      refreshMatches();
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
        if (r) { e.preventDefault(); apply(r); }
      } else if (e.key === "Backspace" && collapsed && at === 0) {
        const r = mergeWithPrev(caps, i);
        if (r) { e.preventDefault(); apply(r); }
      }
    });
    plus.addEventListener("click", () => doSplit(i, ta.selectionStart));
    del.addEventListener("click", () => caps.length && apply(deleteCaption(caps, i)));

    row.append(num, ta, time, plus, del);
    list.append(row);
  });
  if (focus && caps.length) {
    const ta = list.querySelectorAll("textarea")[focus.i] ;
    ta.focus();
    ta.setSelectionRange(focus.caret, focus.caret);
  }
  refreshMatches();
}

function doSplit(i, at) {
  const r = splitCaption(caps, i, at, { mode: halfCb.checked ? "half" : "proportional" });
  if (r) apply(r);
  else say("Put the cursor inside the text to split.");
}

function undo() {
  const prev = history.pop();
  if (!prev) return say("Nothing to undo.");
  caps = prev;
  render();
}

function replaceCurrent() {
  refreshMatches();
  if (matchIdx < 0) return;
  snapshot();
  caps = replaceMatch(caps, matches[matchIdx], replQ.value);
  matchIdx -= 1; // next goTo(+1) lands on the match that slid into this spot
  render();
  goTo(1);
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
$("export").addEventListener("click", async () => {
  try { say((await saveSrt(toSrt(caps))) ? "Saved .srt." : "Export cancelled."); } catch (e) { fail(e); }
});
$("send").addEventListener("click", async () => {
  try {
    say(await sendToTimeline(toSrt(caps)));
  } catch (e) { fail(e); }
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

render();
})();
