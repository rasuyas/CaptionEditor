// Everything that touches Premiere (via ExtendScript) or the disk (via CEP's cep.fs) lives here.
// Untested outside Premiere.
(function () {
  const ev = (script) => new Promise((res) => window.__adobe_cep__.evalScript(script, res));
  const fsx = () => window.cep.fs;
  const UTF8 = () => window.cep.encoding.UTF8;

  async function openSrt() {
    const r = fsx().showOpenDialog(false, false, "Open .srt", "", ["srt"]);
    if (r.err || !r.data || !r.data.length) return null; // cancelled
    const f = fsx().readFile(r.data[0], UTF8());
    if (f.err) throw new Error(`Could not read the file (code ${f.err}).`);
    return f.data;
  }

  async function saveSrt(text) {
    const r = fsx().showSaveDialogEx("Export .srt", "", ["srt"], "captions.srt", "", "Export");
    if (r.err || !r.data) return false;
    const w = fsx().writeFile(r.data, text, UTF8());
    if (w.err) throw new Error(`Could not write the file (code ${w.err}).`);
    return true;
  }

  // Writes an .srt next to the project (or in temp if that fails), imports it, and asks Premiere to create a caption track from it.
  async function sendToTimeline(text) {
    let path, w;
    for (const folder of ["srtFolder()", "Folder.temp.fsName"]) {
      const dir = await ev(folder);
      if (!dir || dir === "EvalScript error.") throw new Error("Could not reach Premiere (reload the panel).");
      path = dir + (dir.indexOf("\\") >= 0 ? "\\" : "/") + `captions-${Date.now()}.srt`;
      w = fsx().writeFile(path, text, UTF8());
      if (!w.err) break;
    }
    if (w.err) throw new Error(`Could not write the .srt (code ${w.err}).`);
    const r = await ev(`insertSrt(${JSON.stringify(path)})`);
    if (r.startsWith("ERR:")) throw new Error(r.slice(4));
    if (r === "EvalScript error.") throw new Error("Premiere script error (reload the panel).");
    return r.slice(r.indexOf(":") + 1);
  }

  async function seek(sec) {
    await ev(`seekTo(${Number(sec)})`);
  }

  // NaN when no sequence is open.
  async function playhead() {
    return parseFloat(await ev("playheadSec()"));
  }

  window.cepBridge = { openSrt, saveSrt, sendToTimeline, seek, playhead };
})();
