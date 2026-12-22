# Caption Editor TEST panel (feasibility check, CEP)

Requires Premiere Pro 15.0 or later.

Checks whether a panel can edit MOGRT text clips on ONE chosen video track. Nothing here is the final editor.

## Install (Windows)
1. Double-click `install.bat`, fully quit and reopen Premiere.
2. Window > Extensions > Caption Editor TEST.
(Installs next to the real caption editor; they don't conflict.)

## Prepare (never test on your real sequence)
Easiest: right-click your sequence in the Project panel > Duplicate Sequence, open the duplicate, and test there.
In the panel tick both boxes ("scratch" and "Big track OK"). Tracks with more than 6 clips are blocked until you tick "Big track OK".

## Run (top to bottom)
Pick your caption track in the panel, then press 1, 2, 3, 4, 5, 6 in order.
- 3/4: after each, put the playhead over the clip and look at the Program Monitor.
- 6 cuts the clip in two. Then 9 (merge) joins them back.
- 7 and 8 need a track with only ONE clip; skip them if 6 already passed.
- 1 (Inspect) now also lists the properties of the "Text" component, which is where native Graphics clips keep their text.
- Every edit test ends with "PASS/FAIL isolation": proves no other track changed.

## Send back
Press "Copy log", paste it to Claude, and answer: did the Program Monitor change in test 3 and/or 4, and did the font/style stay the same?
Tests only touch the chosen track, but ExtendScript edits add undo steps; use a scratch sequence.
