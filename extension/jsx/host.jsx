// ExtendScript (ES3: var + function only). Return plain strings: "OK:...", "PARTIAL:...", "ERR:...".
// Host limit: scripting can ADD a caption track from an .srt but cannot read, edit or delete one.

function insertSrt(path) {
  var seq = app.project.activeSequence;
  if (!seq) return "ERR:Open a sequence first.";
  if (!app.project.importFiles([path], true, app.project.rootItem, false)) return "ERR:Premiere refused the import.";

  var base = File(path).name.replace(/\.srt$/i, "");
  var item = null;
  var kids = app.project.rootItem.children;
  for (var i = 0; i < kids.numItems; i++) {
    if (kids[i].name.indexOf(base) === 0) { item = kids[i]; break; }
  }
  if (!item) return "ERR:Imported, but could not find the .srt in the Project panel.";

  // Try the format-aware call first, then the plain one. Stop at the first call that does not throw
  // or return false, so a success is never followed by a second (duplicate) caption track.
  var attempts = [
    function () { return seq.createCaptionTrack(item, 0, Sequence.CAPTION_FORMAT_SUBTITLE); },
    function () { return seq.createCaptionTrack(item, 0); }
  ];
  for (var k = 0; k < attempts.length; k++) {
    try {
      if (attempts[k]() !== false) return "OK:Sent. Check for a new caption track on the sequence (delete the old one if you sent before).";
    } catch (e) {}
  }
  return "PARTIAL:This Premiere build refused to create the track. The .srt is in the Project panel; drag it onto the sequence.";
}

function seekTo(sec) {
  var seq = app.project.activeSequence;
  if (!seq) return "ERR:No sequence.";
  seq.setPlayerPosition(String(Math.round(sec * 254016000000))); // ticks per second
  return "OK";
}
