#!/bin/bash
# macOS version of install.bat, except that it copies the panel instead of linking to it
pause() { [ -t 0 ] && read -r -n 1 -s -p "Press any key to close." && echo; }
failed() { echo; echo "Install failed."; pause; exit 1; }

SRC="$(cd "$(dirname "$0")/extension" && pwd)" || failed
DEST="$HOME/Library/Application Support/Adobe/CEP/extensions/com.rasu.captioneditor"

echo "Copying the panel to \"$DEST\""
mkdir -p "$DEST" || failed
(cd "$SRC" && rsync -a --exclude __pycache__ index.html CSXS js jsx "$DEST/") || failed

echo "Allowing unsigned CEP extensions"
for v in 9 10 11 12 13 14; do
  defaults write "com.adobe.CSXS.$v" PlayerDebugMode -string 1 || failed
done

echo
echo "Done. Restart Premiere Pro and open Window > Extensions > Caption Editor."
pause
exit 0
