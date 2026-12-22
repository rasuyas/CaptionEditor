import { describe, it, expect } from "vitest";
import engine from "../extension/js/captionEngine.js";
const {
  splitCaption, mergeWithNext, mergeWithPrev, deleteCaption,
  findMatches, matchAfter, replaceAll, replaceMatch, captionAt, toSrt, parseSrt, fmtTime,
} = engine;

const cap = (id, text, startSec, endSec) => ({ id, text, startSec, endSec });
const A = "cara paling gampang buat";
const B = "dapetin mobil tercepat di GTA";

it("captionAt finds the caption under the playhead", () => {
  const caps = [cap("1", A, 1, 2), cap("2", B, 2, 5), cap("3", "tail", 6, 7)];
  expect([0, 1, 2, 5.5, 6.9, 7, NaN].map((s) => captionAt(caps, s))).toEqual([-1, 0, 1, -1, 2, -1, -1]);
});

describe("split on Enter", () => {
  it("splits proportionally by characters at the cursor", () => {
    const r = splitCaption([cap("1", `${A} ${B}`, 10, 16)], 0, A.length);
    expect(r.captions.map((c) => c.text)).toEqual([A, B]);
    expect(r.captions[0].endSec).toBeCloseTo(10 + 6 * (A.length / (A.length + B.length)), 3);
    expect(r.captions[1].startSec).toBe(r.captions[0].endSec);
    expect(r.captions[1].endSec).toBe(16);
    expect([r.focus, r.caret]).toEqual([1, 0]);
  });
  it("50/50 mode", () => {
    const r = splitCaption([cap("1", `${A} ${B}`, 0, 4)], 0, A.length, { mode: "half" });
    expect(r.captions[0].endSec).toBe(2);
  });
  it("clamps each side to the minimum duration", () => {
    const r = splitCaption([cap("1", "a bbbbbbbbbbbbbbbbbbbb", 0, 1)], 0, 1);
    expect(r.captions[0].endSec).toBeCloseTo(0.4, 3);
  });
  it("falls back to half when the caption is too short for the minimum", () => {
    const r = splitCaption([cap("1", "a bbbbbbbbbb", 0, 0.5)], 0, 1);
    expect(r.captions[0].endSec).toBe(0.25);
  });
  it("does nothing at the edges (no empty captions)", () => {
    const caps = [cap("1", "hello world", 0, 2)];
    expect(splitCaption(caps, 0, 0)).toBeNull();
    expect(splitCaption(caps, 0, 11)).toBeNull();
  });
});

describe("merge", () => {
  const caps = [cap("1", A, 0, 2), cap("2", B, 2, 5), cap("3", "tail", 5, 6)];
  it("Delete at end of N joins N+1 and re-indexes", () => {
    const r = mergeWithNext(caps, 0);
    expect(r.captions.map((c) => c.text)).toEqual([`${A} ${B}`, "tail"]);
    expect([r.captions[0].startSec, r.captions[0].endSec]).toEqual([0, 5]);
    expect([r.focus, r.caret]).toEqual([0, A.length]);
  });
  it("Backspace at start of N+1 gives the same result", () => {
    expect(mergeWithPrev(caps, 1)).toEqual(mergeWithNext(caps, 0));
  });
  it("returns null at list boundaries", () => {
    expect(mergeWithNext(caps, 2)).toBeNull();
    expect(mergeWithPrev(caps, 0)).toBeNull();
  });
  it("keeps the later end time when captions overlap", () => {
    expect(mergeWithNext([cap("1", "a", 0, 5), cap("2", "b", 1, 2)], 0).captions[0].endSec).toBe(5);
  });
  it("does not leave a double space when one side is empty", () => {
    expect(mergeWithNext([cap("1", "", 0, 1), cap("2", "x", 1, 2)], 0).captions[0].text).toBe("x");
  });
});

describe("delete", () => {
  it("removes the line and clamps focus", () => {
    const r = deleteCaption([cap("1", "a", 0, 1), cap("2", "b", 1, 2)], 1);
    expect(r.captions.length).toBe(1);
    expect(r.focus).toBe(0);
  });
});

describe("find & replace", () => {
  const caps = [cap("1", "GTA gta Gtanya", 0, 1), cap("2", "mobil GTA", 1, 2)];
  it("is case-insensitive by default", () => expect(findMatches(caps, "gta")).toHaveLength(4));
  it("case-sensitive", () => expect(findMatches(caps, "GTA", { caseSensitive: true })).toHaveLength(2));
  it("whole word skips 'Gtanya'", () => expect(findMatches(caps, "gta", { wholeWord: true })).toHaveLength(3));
  it("treats the query literally, not as a regex", () => {
    expect(findMatches([cap("1", "a.b axb", 0, 1)], "a.b")).toHaveLength(1);
  });
  it("replaceAll counts and does not expand $ patterns", () => {
    const r = replaceAll(caps, "gta", "$&!", { wholeWord: true });
    expect(r.count).toBe(3);
    expect(r.captions[0].text).toBe("$&! $&! Gtanya");
  });
  it("replaceMatch changes only that match", () => {
    const m = findMatches(caps, "GTA", { caseSensitive: true })[1];
    expect(replaceMatch(caps, m, "X")[1].text).toBe("mobil X");
    expect(replaceMatch(caps, m, "X")[0].text).toBe("GTA gta Gtanya");
  });
});

describe("stepping after a replace", () => {
  it("skips the inserted text, then wraps", () => {
    let caps = [cap("1", "GTA GTA", 0, 1), cap("2", "GTA", 1, 2)];
    let m = findMatches(caps, "GTA")[0];
    for (let n = 0; n < 3; n++) {
      caps = replaceMatch(caps, m, "GTA V");
      const matches = findMatches(caps, "GTA");
      m = matches[matchAfter(matches, m.cap, m.start + 5)];
    }
    expect(caps.map((c) => c.text)).toEqual(["GTA V GTA V", "GTA V"]);
    expect([m.cap, m.start]).toEqual([0, 0]);
  });
});

describe("srt", () => {
  it("separates captions when the blank line contains spaces", () => {
    const src = "1\n00:00:00,000 --> 00:00:01,000\nhello\n \n2\n00:00:01,000 --> 00:00:02,000\nworld\n";
    expect(parseSrt(src).map((c) => c.text)).toEqual(["hello", "world"]);
  });
  it("keeps all text when a caption contains blank lines", () => {
    const caps = [cap("1", "\ntop\n\nbottom", 0, 1), cap("2", "", 1, 2), cap("3", "next", 2, 3)];
    expect(parseSrt(toSrt(caps)).map((c) => c.text)).toEqual(["top\nbottom", "", "next"]);
  });
  it("formats timestamps and rounds ms", () => {
    expect(fmtTime(3661.5)).toBe("01:01:01,500");
    expect(fmtTime(1.9996)).toBe("00:00:02,000");
  });
  it("writes 1-based blocks and keeps intentional line breaks", () => {
    expect(toSrt([cap("1", "a\nb", 0, 1), cap("2", "c", 1, 2.25)])).toBe(
      "1\n00:00:00,000 --> 00:00:01,000\na\nb\n\n2\n00:00:01,000 --> 00:00:02,250\nc\n",
    );
  });
  it("round-trips and tolerates BOM, CRLF and short ms", () => {
    const src = "\uFEFF1\r\n00:00:01,5 --> 00:00:02,000\r\nhalo\r\n\r\n2\r\n00:00:02,000 --> 00:00:03,000\r\ndunia\r\n";
    const caps = parseSrt(src);
    expect(caps.map((c) => [c.startSec, c.endSec, c.text])).toEqual([[1.5, 2, "halo"], [2, 3, "dunia"]]);
    expect(parseSrt(toSrt(caps)).map((c) => c.text)).toEqual(["halo", "dunia"]);
  });
});
