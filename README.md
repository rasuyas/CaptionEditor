# Caption Editor

A Premiere Pro panel for editing `.srt` captions: split, merge, find and replace, then send them to the timeline.

Requires Premiere Pro 15.0 or later. Works on Windows and macOS (not tested on a real Mac yet).

## Install

1. Run the installer:
   - **Windows:** double-click `install.bat`. Keep this folder where it is: Premiere loads the panel from here.
   - **macOS:** run `bash install.command` in Terminal from this folder. It copies the panel, so you can delete this folder afterwards.
2. Quit and reopen Premiere.
3. Open **Window > Extensions > Caption Editor**.

The installer turns on Adobe's `PlayerDebugMode`, because this panel is not signed. Premiere will then load any unsigned panel in your extensions folder, so only install panels you trust.

## Use

1. Click **Load .srt**.
2. Edit the captions:
   - **Enter** splits at the cursor. **Shift+Enter** adds a line break.
   - **Backspace** at the start or **Delete** at the end merges with the caption next to it.
   - **Ctrl+Z** (**Cmd+Z** on macOS) undoes.
   - The caption under the playhead is outlined in green, and the list scrolls to follow it.
3. Click **Send to timeline** or **Export .srt**.
4. **Clear** empties the list. **Undo** brings it back until you close the panel.

Your edits are saved in the panel and come back when you reopen it.

## Good to know

- Each send adds a new caption track. Premiere doesn't let panels change or delete one, so delete the old track yourself.
- Each send saves a `captions-<number>.srt` next to your project file. Keep it: the project uses it.
- If Premiere refuses to create the track, drag the `.srt` from the Project panel onto the sequence.

## Tests

```
npm install
npm test
```

## License

[Apache License 2.0](LICENSE). Copyright 2026 Rasuyas.
