// Pure caption logic: no DOM, no Premiere. All functions return new arrays.


let seq = 0;
const newId = () => `c${++seq}`;
const ms = (s) => Math.round(s * 1000) / 1000;

// "proportional" by characters is the same as preserving chars/sec across the original span.
function splitCaption(caps, i, cursor, opts = {}) {
  const { mode = "proportional", minDur = 0.4 } = opts;
  const c = caps[i];
  const left = c.text.slice(0, cursor).trim();
  const right = c.text.slice(cursor).trim();
  if (!left || !right) return null; // never create an empty caption
  const total = c.endSec - c.startSec;
  let ratio = mode === "half" ? 0.5 : left.length / (left.length + right.length);
  if (total >= 2 * minDur) ratio = Math.min(Math.max(ratio, minDur / total), 1 - minDur / total);
  else ratio = 0.5; // too short to honour the minimum on both sides
  const mid = ms(c.startSec + total * ratio);
  return {
    captions: [
      ...caps.slice(0, i),
      { ...c, text: left, endSec: mid },
      { id: newId(), text: right, startSec: mid, endSec: c.endSec },
      ...caps.slice(i + 1),
    ],
    focus: i + 1,
    caret: 0,
  };
}

// Delete at end of line i, or Backspace at start of line i+1 (via mergeWithPrev).
function mergeWithNext(caps, i) {
  if (i < 0 || i + 1 >= caps.length) return null;
  const a = caps[i], b = caps[i + 1];
  const left = a.text.trim();
  const text = [left, b.text.trim()].filter(Boolean).join(" ");
  return {
    captions: [...caps.slice(0, i), { ...a, text, endSec: Math.max(a.endSec, b.endSec) }, ...caps.slice(i + 2)],
    focus: i,
    caret: left.length,
  };
}
const mergeWithPrev = (caps, i) => mergeWithNext(caps, i - 1);

function deleteCaption(caps, i) {
  const captions = caps.filter((_, k) => k !== i);
  return { captions, focus: Math.min(i, captions.length - 1), caret: 0 };
}

const re = (q, o) => {
  const body = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const word = "[\\p{L}\\p{N}_]";
  const src = o.wholeWord ? `(?<!${word})${body}(?!${word})` : body;
  return new RegExp(src, o.caseSensitive ? "gu" : "giu");
};

function findMatches(caps, q, o = {}) {
  if (!q) return [];
  const r = re(q, o);
  const out = [];
  caps.forEach((c, cap) => {
    for (const m of c.text.matchAll(r)) out.push({ cap, start: m.index, end: m.index + m[0].length });
  });
  return out;
}

function replaceMatch(caps, m, repl) {
  return caps.map((c, k) => (k === m.cap ? { ...c, text: c.text.slice(0, m.start) + repl + c.text.slice(m.end) } : c));
}

// Index of the first match at or after a position, wrapping to 0. Used to step past text that was just inserted.
const matchAfter = (matches, cap, pos) =>
  Math.max(0, matches.findIndex((m) => m.cap > cap || (m.cap === cap && m.start >= pos)));

function replaceAll(caps, q, repl, o = {}) {
  if (!q) return { captions: caps, count: 0 };
  const r = re(q, o);
  let count = 0;
  const captions = caps.map((c) => ({ ...c, text: c.text.replace(r, () => (count++, repl)) })); // fn avoids "$&" expansion
  return { captions, count };
}

// Index of the caption on screen at a time, or -1 in a gap.
const captionAt = (caps, sec) => caps.findIndex((c) => c.startSec <= sec && sec < c.endSec);

const p = (n, w = 2) => String(n).padStart(w, "0");
function fmtTime(sec) {
  const t = Math.max(0, Math.round(sec * 1000));
  return `${p(Math.floor(t / 3600000))}:${p(Math.floor(t / 60000) % 60)}:${p(Math.floor(t / 1000) % 60)},${p(t % 1000, 3)}`;
}

// A blank line ends a caption in .srt, so blank lines inside the text are dropped.
const toSrt = (caps) =>
  caps.map((c, i) => `${i + 1}\n${fmtTime(c.startSec)} --> ${fmtTime(c.endSec)}\n${c.text.trim().replace(/\n\s*\n/g, "\n")}\n`).join("\n");

function parseSrt(src) {
  const t = (m, o) =>
    +m[o] * 3600 + +m[o + 1] * 60 + +m[o + 2] + Number(m[o + 3].padEnd(3, "0").slice(0, 3)) / 1000;
  return src.replace(/^\uFEFF/, "").replace(/\r/g, "").split(/\n\s*\n/).flatMap((block) => {
    const lines = block.trim().split("\n");
    const k = lines.findIndex((l) => l.includes("-->"));
    const m = k < 0 ? null : lines[k].match(/(\d+):(\d+):(\d+)[,.](\d+)\s*-->\s*(\d+):(\d+):(\d+)[,.](\d+)/);
    return m ? [{ id: newId(), startSec: t(m, 1), endSec: t(m, 5), text: lines.slice(k + 1).join("\n") }] : [];
  });
}

const api = {
  splitCaption, mergeWithNext, mergeWithPrev, deleteCaption,
  findMatches, matchAfter, replaceMatch, replaceAll, captionAt, fmtTime, toSrt, parseSrt,
};
// Node (tests) vs. plain browser page (CEP panel, Node not enabled)
if (typeof module !== "undefined") module.exports = api;
else window.captionEngine = api;
