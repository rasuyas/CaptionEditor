# Caption Editor (Premiere Pro CEP panel, plain JS)

Requires Premiere Pro 15.0 or later.

## Install (Windows, once)
1. Double-click `install.bat` (sets PlayerDebugMode for unsigned panels and links `extension/` into %APPDATA%\Adobe\CEP\extensions).
2. Fully quit and reopen Premiere -> Window > Extensions > Caption Editor.
Edits to files in `extension/` are live: close and reopen the panel to reload (no build step).
If the panel doesn't appear: check `HKCU\Software\Adobe\CSXS.12\PlayerDebugMode` is a String (REG_SZ) = 1.

## Use
Load .srt -> edit (Enter splits, Backspace/Delete merges, Find & Replace, Undo) -> Send to timeline (or Export .srt).

Edits are kept in the panel and restored when it reopens. Each send saves a `captions-<number>.srt` next to the project file; keep it, the project points to it.

## Files
- `extension/js/captionEngine.js` split/merge/find-replace/SRT (pure, tested)
- `extension/js/cepBridge.js` disk + Premiere calls from the panel
- `extension/jsx/host.jsx` ExtendScript that runs inside Premiere
- `extension/js/main.js`, `extension/index.html` panel UI
- Tests: `npm install`, `npm test` (engine only)

A test panel for editing MOGRT text clips used to be in `new/`. Its results were never written down; the code is in git at commit `5ceee84`.

## Host limits (Premiere 26.x, checked Dec 2026)
- ExtendScript can ADD a caption track from an imported .srt (`createCaptionTrack`) but cannot read, edit or delete caption items. So no live sync: every "Send to timeline" adds a new caption track.
- One report (26.5.2, Windows) says `createCaptionTrack` rejected every argument shape. host.jsx tries two shapes; if both fail it leaves the .srt in the Project panel and says so.
- No supported way to set text on Graphics clips from scripting, so the "Video Track (Graphics Text)" mode is not built.
- Adobe plans to remove CEP only from app versions released from Dec 2029.
- Not verified inside Premiere: everything in `cepBridge.js` / `host.jsx` (createCaptionTrack, setPlayerPosition, cep.fs dialogs).
