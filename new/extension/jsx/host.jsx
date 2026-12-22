// Feasibility test: can a panel edit MOGRT text clips on ONE chosen video track? ES3 only (var/function).
// Every function takes the track index v (0 = V1) and never touches other tracks.
var TPS = 254016000000; // ticks per second

function T_call(name, args) {
  try { return String($.global[name].apply(null, args)); }
  catch (e) { return "ERR|" + e + " (line " + e.line + ")"; }
}

function seqNow() {
  var s = app.project.activeSequence;
  if (!s) throw new Error("No active sequence");
  return s;
}
function timeFromSec(sec) { var t = new Time(); t.ticks = String(Math.round(sec * TPS)); return t; }
function snapSec(s, sec) { var f = Number(s.timebase); return Math.round(sec * TPS / f) * f / TPS; }
function enc(x) { return encodeURIComponent(String(x)); }
function pad(n) { return (n < 10 ? "0" : "") + n; }
function tcStr(frames, fi, sep) {
  var f = frames % fi, secs = Math.floor(frames / fi);
  return pad(Math.floor(secs / 3600)) + sep + pad(Math.floor(secs / 60) % 60) + sep + pad(secs % 60) + sep + pad(f);
}
function clipStartingAt(track, sec) {
  for (var i = 0; i < track.clips.numItems; i++) {
    if (Math.abs(track.clips[i].start.seconds - sec) < 0.06) return track.clips[i];
  }
  return null;
}
function findTextProp(comp) {
  var i, n;
  for (i = 0; i < comp.properties.numItems; i++) {
    n = String(comp.properties[i].displayName).toLowerCase();
    if (n.indexOf("text") >= 0) return i;
  }
  for (i = 0; i < comp.properties.numItems; i++) {
    try { if (String(comp.properties[i].getValue()).indexOf("textEditValue") >= 0) return i; } catch (e) {}
  }
  return -1;
}

function T_info() {
  var s = seqNow();
  var out = ["VERSION|" + app.version];
  var qeOk = "no";
  try { app.enableQE(); qeOk = (typeof qe !== "undefined" && qe.project.getActiveSequence()) ? "yes" : "no"; } catch (e) { qeOk = "error: " + e; }
  out.push("SEQ|" + enc(s.name) + "|timebase=" + s.timebase + "|fps=" + (TPS / Number(s.timebase)) + "|qe=" + qeOk);
  for (var i = 0; i < s.videoTracks.numTracks; i++) {
    var tr = s.videoTracks[i], locked = "";
    try { if (tr.isLocked()) locked = "LOCKED"; } catch (e2) {}
    out.push("TRACK|" + i + "|" + enc(tr.name) + "|" + tr.clips.numItems + "|" + locked);
  }
  return out.join("\n");
}

function T_sig() {
  var s = seqNow(), out = [];
  for (var i = 0; i < s.videoTracks.numTracks; i++) {
    var tr = s.videoTracks[i], parts = [];
    for (var j = 0; j < tr.clips.numItems; j++) {
      parts.push(tr.clips[j].start.ticks + "-" + tr.clips[j].end.ticks + "-" + tr.clips[j].name);
    }
    out.push("SIG|" + i + "|" + enc(parts.join(";")));
  }
  return out.join("\n");
}

function T_clips(v) {
  var tr = seqNow().videoTracks[v], out = [];
  var n = Math.min(tr.clips.numItems, 8);
  for (var i = 0; i < n; i++) {
    var c = tr.clips[i], mgt = "?", comp = null;
    try { mgt = c.isMGT(); } catch (e) {}
    try { comp = c.getMGTComponent(); } catch (e2) {}
    out.push("CLIP|" + i + "|" + enc(c.name) + "|" + c.start.seconds + "|" + c.end.seconds + "|isMGT=" + mgt + "|mgtComponent=" + (comp ? "yes" : "NULL"));
    if (comp) {
      for (var p = 0; p < comp.properties.numItems; p++) {
        var pr = comp.properties[p], val;
        try { val = pr.getValue(); } catch (e3) { val = "<getValue failed: " + e3 + ">"; }
        out.push("PROP|" + i + "|" + p + "|" + enc(pr.displayName) + "|" + enc(val));
      }
    }
    var names = [];
    try {
      for (var k = 0; k < c.components.numItems; k++) {
        var cm = c.components[k];
        names.push(cm.displayName + "(" + cm.properties.numItems + " props)");
        if (String(cm.displayName).toLowerCase().indexOf("text") >= 0) {
          for (var q = 0; q < cm.properties.numItems; q++) {
            var pp = cm.properties[q], vv;
            try { vv = pp.getValue(); } catch (e5) { vv = "<getValue failed: " + e5 + ">"; }
            out.push("TPROP|" + i + "|" + enc(cm.displayName) + "|" + q + "|" + enc(pp.displayName) + "|" + enc(vv));
          }
        }
      }
    } catch (e4) { names.push("<components failed: " + e4 + ">"); }
    out.push("COMPS|" + i + "|" + enc(names.join(", ")));
  }
  return out.join("\n");
}

function clipAtV(v, c) { return seqNow().videoTracks[v].clips[c]; }

// Finds the editable text property: MOGRT component first, else any component named like "Text"
// (native Graphics clips keep their text there).
function locateText(clip) {
  var comp = null, i, p, cm;
  try { comp = clip.getMGTComponent(); } catch (e) {}
  if (comp) {
    p = findTextProp(comp);
    if (p >= 0) return { pr: comp.properties[p], label: "MGT component / " + comp.properties[p].displayName };
  }
  try {
    for (i = 0; i < clip.components.numItems; i++) {
      cm = clip.components[i];
      if (String(cm.displayName).toLowerCase().indexOf("text") < 0) continue;
      p = findTextProp(cm);
      if (p >= 0) return { pr: cm.properties[p], label: "component '" + cm.displayName + "' / " + cm.properties[p].displayName };
    }
  } catch (e2) {}
  return null;
}

function T_getText(v, c) {
  var loc = locateText(clipAtV(v, c));
  if (!loc) return "ERR|no editable text property found on this clip (run 1 Inspect and send me the log)";
  return "TEXT|" + enc(loc.label) + "|" + enc(loc.pr.getValue());
}

function T_setText(v, c, encValue) {
  var loc = locateText(clipAtV(v, c));
  if (!loc) return "ERR|no editable text property found on this clip";
  loc.pr.setValue(decodeURIComponent(encValue), true);
  return "SET|" + enc(loc.pr.getValue());
}

// Shrink the end by up to 0.5 s, then extend it back. Proves the end setter works both ways.
function T_trim(v, c) {
  var clip = clipAtV(v, c), e0 = clip.end.seconds;
  var d = Math.min(0.5, (e0 - clip.start.seconds) / 2);
  clip.end = timeFromSec(e0 - d);
  var r1 = clip.end.seconds;
  clip.end = timeFromSec(e0);
  var r2 = clip.end.seconds;
  var ok = Math.abs(r1 - (e0 - d)) < 0.05 && Math.abs(r2 - e0) < 0.05;
  return (ok ? "PASS" : "FAIL") + "|end " + e0 + " -> " + r1 + " -> " + r2;
}

// Cut method 1: QE razor, trying several timecode formats; stops at the first that adds a clip.
function T_cutQE(v, c) {
  var s = seqNow(), tr = s.videoTracks[v], clip = tr.clips[c];
  var mid = snapSec(s, (clip.start.seconds + clip.end.seconds) / 2);
  if (mid <= clip.start.seconds || mid >= clip.end.seconds) return "ERR|clip too short to cut";
  var before = tr.clips.numItems, log = [];
  app.enableQE();
  var q = qe.project.getActiveSequence(), qt = q.getVideoTrackAt(v);
  s.setPlayerPosition(String(Math.round(mid * TPS)));
  var fps = TPS / Number(s.timebase), frames = Math.round(mid * fps), fi = Math.round(fps), forms = [];
  try { forms.push(["CTI.timecode", String(q.CTI.timecode)]); } catch (e) { log.push("CTI.timecode unavailable"); }
  forms.push(["HH:MM:SS:FF", tcStr(frames, fi, ":")]);
  forms.push(["HH;MM;SS;FF", tcStr(frames, fi, ";")]);
  forms.push(["frame number", String(frames)]);
  forms.push(["ticks", String(Math.round(mid * TPS))]);
  for (var i = 0; i < forms.length; i++) {
    try { qt.razor(forms[i][1]); }
    catch (e2) { log.push(forms[i][0] + " '" + forms[i][1] + "' threw: " + e2); continue; }
    if (tr.clips.numItems > before) {
      var nc = clipStartingAt(tr, mid);
      return "PASS|cut with format " + forms[i][0] + " '" + forms[i][1] + "'; new clip " + (nc ? "starts at " + nc.start.seconds + "s (expected " + mid + "s)" : "NOT found at " + mid + "s (cut landed elsewhere?)") + (log.length ? " | earlier: " + log.join("; ") : "");
    }
    log.push(forms[i][0] + " '" + forms[i][1] + "': no error but no new clip");
  }
  return "FAIL|" + log.join("; ");
}

// Cut method 2: shorten A, then overwrite a copy of A's project item at the midpoint.
function T_cutOverwrite(v, c) {
  var s = seqNow(), tr = s.videoTracks[v];
  if (tr.clips.numItems !== 1) return "ERR|this test needs the track to hold ONLY the one test clip (a copy could overwrite neighbours)";
  var clip = tr.clips[c], oldEnd = clip.end.seconds, item = clip.projectItem;
  var mid = snapSec(s, (clip.start.seconds + oldEnd) / 2);
  if (!item) return "FAIL|clip.projectItem is null for this clip";
  clip.end = timeFromSec(mid);
  var log = [], made = null;
  var tries = [["Time object", timeFromSec(mid)], ["ticks string", String(Math.round(mid * TPS))]];
  for (var i = 0; i < tries.length && !made; i++) {
    try { s.overwriteClip(item, tries[i][1], v, 0); }
    catch (e) { log.push(tries[i][0] + " threw: " + e); continue; }
    made = clipStartingAt(tr, mid);
    if (!made) log.push(tries[i][0] + ": no clip appeared at " + mid + "s");
  }
  if (!made) { clip.end = timeFromSec(oldEnd); return "FAIL|" + log.join("; ") + " (original end restored)"; }
  var defaultEnd = made.end.seconds;
  made.end = timeFromSec(oldEnd);
  return "PASS|copy placed at " + made.start.seconds + "s, default end was " + defaultEnd + "s, trimmed to " + made.end.seconds + "s";
}

// Cut method 3: shorten A, then import the .mogrt again at the midpoint.
function T_cutImport(v, c, encPath) {
  var s = seqNow(), tr = s.videoTracks[v];
  if (tr.clips.numItems !== 1) return "ERR|this test needs the track to hold ONLY the one test clip";
  var clip = tr.clips[c], oldEnd = clip.end.seconds;
  var mid = snapSec(s, (clip.start.seconds + oldEnd) / 2);
  clip.end = timeFromSec(mid);
  try { s.importMGT(decodeURIComponent(encPath), String(Math.round(mid * TPS)), v, 0); }
  catch (e) { clip.end = timeFromSec(oldEnd); return "FAIL|importMGT threw: " + e + " (original end restored)"; }
  var made = clipStartingAt(tr, mid);
  if (!made) { clip.end = timeFromSec(oldEnd); return "FAIL|importMGT ran but no clip appeared at " + mid + "s (original end restored)"; }
  var defaultEnd = made.end.seconds;
  made.end = timeFromSec(oldEnd);
  return "PASS|new clip at " + made.start.seconds + "s, default end was " + defaultEnd + "s, trimmed to " + made.end.seconds + "s (uses the template's default style, not the old clip's tweaks)";
}

// Merge clip c and c+1: put merged text in c, delete c+1 (no ripple), extend c to the old end of c+1.
function T_merge(v, c, encValue) {
  var tr = seqNow().videoTracks[v];
  if (c + 1 >= tr.clips.numItems) return "ERR|need two clips on this track (clip " + c + " and " + (c + 1) + ")";
  var a = tr.clips[c], b = tr.clips[c + 1], endB = b.end.seconds, before = tr.clips.numItems;
  var loc = locateText(a);
  if (!loc) return "ERR|no editable text property found on clip " + c;
  loc.pr.setValue(decodeURIComponent(encValue), true);
  b.remove(false, false);
  a.end = timeFromSec(endB);
  var ok = tr.clips.numItems === before - 1 && Math.abs(a.end.seconds - endB) < 0.05;
  return (ok ? "PASS" : "FAIL") + "|clips " + before + " -> " + tr.clips.numItems + "; merged clip end " + a.end.seconds + "s (expected " + endB + "s); text now|" + enc(loc.pr.getValue());
}

function T_selection() {
  var s = seqNow(), sel = s.getSelection(), out = [];
  if (!sel || !sel.length) return "SEL|nothing selected";
  for (var i = 0; i < sel.length; i++) {
    var found = -1;
    for (var t = 0; t < s.videoTracks.numTracks && found < 0; t++) {
      for (var j = 0; j < s.videoTracks[t].clips.numItems; j++) {
        if (s.videoTracks[t].clips[j].nodeId === sel[i].nodeId) { found = t; break; }
      }
    }
    out.push("SEL|" + enc(sel[i].name) + "|" + (found >= 0 ? "V" + (found + 1) : "not on a video track") + "|" + sel[i].start.seconds + "|" + sel[i].end.seconds);
  }
  return out.join("\n");
}
