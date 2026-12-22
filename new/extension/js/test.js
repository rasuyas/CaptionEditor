(function () {
  const $ = (id) => document.getElementById(id);
  const logEl = $("log");
  const say = (line) => { logEl.value += line + "\n"; logEl.scrollTop = logEl.scrollHeight; };
  const ev = (script) => new Promise((res) => window.__adobe_cep__.evalScript(script, res));
  const call = (name, ...args) => ev(`T_call(${JSON.stringify(name)},${JSON.stringify(args)})`);
  const dec = decodeURIComponent;
  const trunc = (s, n = 300) => (s.length > n ? s.slice(0, n) + `... (${s.length} chars)` : s);
  const track = () => Number($("track").value);
  const clip = () => Number($("clip").value);
  const lines = (r) => String(r).split("\n").filter(Boolean);
  const showResult = (r) => {
    const [kind, ...rest] = String(r).split("|");
    say(`${kind}: ${rest.join("|")}`);
  };

  async function refresh(announce = true) {
    const r = await call("T_info");
    const keep = $("track").value;
    $("track").textContent = "";
    for (const l of lines(r)) {
      const p = l.split("|");
      if (p[0] === "VERSION" && announce) say(`Premiere ${p[1]}`);
      else if (p[0] === "SEQ" && announce) say(`Sequence "${dec(p[1])}" ${p[2]} ${p[3]} QE:${p[4].replace("qe=", "")}`);
      else if (p[0] === "TRACK") {
        const o = document.createElement("option");
        o.value = p[1];
        o.textContent = `V${Number(p[1]) + 1} - ${dec(p[2])} - ${p[3]} clips ${p[4]}`;
        $("track").append(o);
      } else if (p[0] === "ERR") say(`ERR: ${p.slice(1).join("|")} (open a sequence first)`);
    }
    if (keep) $("track").value = keep;
  }

  async function sigs() {
    const m = {};
    for (const l of lines(await call("T_sig"))) {
      const p = l.split("|");
      if (p[0] === "SIG") m[p[1]] = dec(p[2]);
    }
    return m;
  }

  // Runs an editing test and then proves no OTHER track changed.
  async function isolated(label, fn) {
    if (!$("scratch").checked) return say("Tick the 'scratch sequence' box first (this test edits the timeline).");
    const t = track();
    const n = Number(($("track").selectedOptions[0] || {}).textContent?.match(/ - (\d+) clips/)?.[1] ?? 0);
    if (n > 6 && !$("big").checked) return say(`This track has ${n} clips. Duplicate the sequence (right-click it > Duplicate Sequence), open the duplicate, then tick "Big track OK".`);
    say(`--- ${label} (V${t + 1}, clip ${clip()}) ---`);
    const before = await sigs();
    try { await fn(t, clip()); } catch (e) { say(`FAIL panel error: ${e.message}`); }
    const after = await sigs();
    const changed = Object.keys(before).filter((k) => Number(k) !== t && before[k] !== after[k]);
    say(changed.length ? `FAIL isolation: other tracks changed: ${changed.map((k) => "V" + (Number(k) + 1)).join(", ")}` : "PASS isolation: no other track changed");
    await refresh(false);
  }

  const textOf = (raw) => {
    try { const o = JSON.parse(raw); if (o && typeof o === "object" && "textEditValue" in o) return o.textEditValue; } catch (e) {}
    return raw;
  };
  const buildValue = (raw, text, mode) => {
    if (mode === "plain") return text;
    try {
      const o = JSON.parse(raw);
      if (o && typeof o === "object" && "textEditValue" in o) {
        o.textEditValue = text;
        if (Array.isArray(o.fontTextRunLength) && o.fontTextRunLength.length === 1) o.fontTextRunLength = [text.length];
        return JSON.stringify(o);
      }
    } catch (e) {}
    return null;
  };
  async function getText(t, c) {
    const p = String(await call("T_getText", t, c)).split("|");
    if (p[0] !== "TEXT") throw new Error(p.slice(1).join("|") || p[0]);
    return { name: dec(p[1]), raw: dec(p.slice(2).join("|")) };
  }

  $("refresh").onclick = () => refresh();
  $("clear").onclick = () => (logEl.value = "");
  $("copy").onclick = () => { logEl.removeAttribute("readonly"); logEl.select(); document.execCommand("copy"); logEl.setAttribute("readonly", ""); say("(log copied)"); };

  $("inspect").onclick = async () => {
    say(`--- Inspect V${track() + 1} (first 8 clips) ---`);
    for (const l of lines(await call("T_clips", track()))) {
      const p = l.split("|");
      if (p[0] === "CLIP") say(`clip ${p[1]}: "${dec(p[2])}" ${p[3]}s-${p[4]}s ${p[5]} ${p[6]}`);
      else if (p[0] === "PROP") say(`   prop ${p[2]}: ${dec(p[3])} = ${trunc(dec(p.slice(4).join("|")), 200)}`);
      else if (p[0] === "TPROP") say(`   [${dec(p[2])}] prop ${p[3]}: ${dec(p[4])} = ${trunc(dec(p.slice(5).join("|")), 200)}`);
      else if (p[0] === "COMPS") say(`   components: ${dec(p[2])}`);
      else say(l);
    }
  };

  $("readText").onclick = async () => {
    say(`--- Read text (V${track() + 1}, clip ${clip()}) ---`);
    try {
      const g = await getText(track(), clip());
      const t = textOf(g.raw);
      say(`PASS found text in ${g.name}`);
      say(`raw value: ${trunc(g.raw)}`);
      say(t === g.raw ? "value is a plain string" : `value is a JSON text object; text = "${t}"`);
    } catch (e) { say(`FAIL ${e.message}`); }
  };

  async function writeText(mode, text) {
    await isolated(`Write text (${mode})`, async (t, c) => {
      const g = await getText(t, c);
      const val = buildValue(g.raw, text, mode);
      if (val === null) return say("FAIL value is not a JSON text object, so the JSON test does not apply; run test 4 (plain).");
      const r = String(await call("T_setText", t, c, encodeURIComponent(val)));
      if (!r.startsWith("SET|")) return say(`FAIL ${r}`);
      const back = dec(r.slice(4));
      say(`property reads back: ${trunc(back, 200)}`);
      say(textOf(back) === text ? `PASS property now says "${text}"` : `FAIL property does not say "${text}"`);
      say(`NOW LOOK: move the playhead over this clip. Does the Program Monitor show "${text}"? Tell me yes/no (and whether the font/style stayed the same).`);
    });
  }
  $("writeJson").onclick = () => writeText("JSON", "TEST-JSON");
  $("writePlain").onclick = () => writeText("plain", "TEST-PLAIN");

  $("trim").onclick = () => isolated("Trim + extend", async (t, c) => showResult(await call("T_trim", t, c)));
  $("cutQE").onclick = () => isolated("Cut: QE razor", async (t, c) => showResult(await call("T_cutQE", t, c)));
  $("cutOver").onclick = () => isolated("Cut: overwrite copy", async (t, c) => showResult(await call("T_cutOverwrite", t, c)));
  $("cutImport").onclick = () => isolated("Cut: import MOGRT", async (t, c) => {
    const r = window.cep.fs.showOpenDialog(false, false, "Pick the same .mogrt used on the test clip", "", ["mogrt"]);
    if (r.err || !r.data || !r.data.length) return say("cancelled");
    showResult(await call("T_cutImport", t, c, encodeURIComponent(r.data[0])));
  });
  $("merge").onclick = () => isolated("Merge clip and next", async (t, c) => {
    const a = await getText(t, c), b = await getText(t, c + 1);
    const merged = `${textOf(a.raw)} ${textOf(b.raw)}`.trim();
    const val = buildValue(a.raw, merged, "JSON") ?? merged;
    const r = String(await call("T_merge", t, c, encodeURIComponent(val))).split("|");
    say(r.length > 2 ? `${r[0]}: ${r[1]} "${textOf(dec(r[2]))}"` : `${r[0]}: ${r.slice(1).join("|")}`);
    say(`expected merged text: "${merged}"`);
  });

  $("selection").onclick = async () => {
    say("--- Selection ---");
    for (const l of lines(await call("T_selection"))) {
      const p = l.split("|");
      say(p[0] === "SEL" && p.length > 2 ? `selected: "${dec(p[1])}" on ${p[2]} ${p[3]}s-${p[4]}s` : l);
    }
  };

  refresh();
})();
