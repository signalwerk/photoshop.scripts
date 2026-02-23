/** 
 * Grid Guides Creator.jsx
 * Photoshop ExtendScript (File > Scripts > Browse…)
 * Creates column/row guide grids.
 */

#target photoshop
app.bringToFront();

(function () {
  if (!app.documents.length) {
    alert("Open a document first.");
    return;
  }

  var doc = app.activeDocument;

  // ---------- helpers ----------
  function trim(s) { return (s + "").replace(/^\s+|\s+$/g, ""); }

  function parseNumber(s, fallback) {
    s = trim(s);
    if (s === "") return fallback;
    var n = Number(s);
    return isNaN(n) ? fallback : n;
  }

  // Accept "100", "100px", "10mm"
  function toPx(v, doc) {
    var s = trim(v).toLowerCase();
    if (s === "") return 0;

    var mmMatch = s.match(/^(-?\d+(\.\d+)?)\s*mm$/);
    if (mmMatch) {
      var mm = parseFloat(mmMatch[1]);
      // px = inches * ppi = (mm/25.4)*ppi
      return (mm / 25.4) * doc.resolution;
    }

    var pxMatch = s.match(/^(-?\d+(\.\d+)?)\s*px$/);
    if (pxMatch) return parseFloat(pxMatch[1]);

    // plain number -> px
    var n = parseFloat(s);
    return isNaN(n) ? 0 : n;
  }

  function getDocWpx(doc) { return doc.width.as("px"); }
  function getDocHpx(doc) { return doc.height.as("px"); }

  function clamp(x, lo, hi) { return Math.max(lo, Math.min(hi, x)); }

  // Create a guide using the DOM method
  function makeGuide(positionPx, vertical) {
    var direction = vertical ? Direction.VERTICAL : Direction.HORIZONTAL;
    doc.guides.add(direction, new UnitValue(positionPx, "px"));
  }

  function clearGuides() {
    // DOM is easiest here
    doc.guides.removeAll();
  }

  // ---------- UI ----------
  var w = new Window("dialog", "Grid / Guides Creator");
  w.alignChildren = "fill";

  // "Screenshot-like" 2-column layout: vertical left, horizontal right
  var top = w.add("group");
  top.orientation = "row";
  top.alignChildren = "top";
  top.spacing = 12;

  function addRow(parent, label, defaultVal) {
    var g = parent.add("group");
    g.orientation = "row";
    g.alignChildren = ["left","center"];
    var st = g.add("statictext", undefined, label);
    st.preferredSize.width = 120;
    var et = g.add("edittext", undefined, defaultVal);
    et.preferredSize.width = 110;
    return et;
  }

  var pV = top.add("panel", undefined, "Vertical (Columns)");
  pV.alignChildren = "left";
  pV.margins = 12;

  var vLeft   = addRow(pV, "Left margin",  "100px");
  var vRight  = addRow(pV, "Right margin", "100px");
  var vCols   = addRow(pV, "Columns",      "20");
  var vGutter = addRow(pV, "Gutter",       "200px");
  var vOuter  = pV.add("checkbox", undefined, "Add outer guides (margins)");
  vOuter.value = true;

  var pH = top.add("panel", undefined, "Horizontal (Rows)");
  pH.alignChildren = "left";
  pH.margins = 12;

  var hTop    = addRow(pH, "Top margin",    "0px");
  var hBottom = addRow(pH, "Bottom margin", "0px");
  var hRows   = addRow(pH, "Rows",          "94");
  var hGutter = addRow(pH, "Gutter",        "0px");
  var hOuter  = pH.add("checkbox", undefined, "Add outer guides (margins)");
  hOuter.value = true;

  var pOpt = w.add("panel", undefined, "Options");
  pOpt.alignChildren = "left";
  pOpt.margins = 12;

  var clearFirst = pOpt.add("checkbox", undefined, "Clear existing guides first");
  clearFirst.value = false;

  var btns = w.add("group");
  btns.alignment = "right";
  var ok = btns.add("button", undefined, "Create", { name: "ok" });
  var cancel = btns.add("button", undefined, "Cancel", { name: "cancel" });

  // ---------- logic ----------
  ok.onClick = function () {
    try {
      var docW = getDocWpx(doc);
      var docH = getDocHpx(doc);

      var leftPx   = toPx(vLeft.text, doc);
      var rightPx  = toPx(vRight.text, doc);
      var cols     = Math.max(1, Math.round(parseNumber(vCols.text, 1)));
      var gutterXPx= Math.max(0, toPx(vGutter.text, doc));

      var topPx    = toPx(hTop.text, doc);
      var bottomPx = toPx(hBottom.text, doc);
      var rows     = Math.max(1, Math.round(parseNumber(hRows.text, 1)));
      var gutterYPx= Math.max(0, toPx(hGutter.text, doc));

      leftPx   = clamp(leftPx, 0, docW);
      rightPx  = clamp(rightPx, 0, docW);
      topPx    = clamp(topPx, 0, docH);
      bottomPx = clamp(bottomPx, 0, docH);

      var usableW = Math.max(0, docW - leftPx - rightPx);
      var usableH = Math.max(0, docH - topPx - bottomPx);

      // total gutters between columns/rows
      var totalGx = gutterXPx * Math.max(0, cols - 1);
      var totalGy = gutterYPx * Math.max(0, rows - 1);

      var colW = (cols > 0) ? (usableW - totalGx) / cols : 0;
      var rowH = (rows > 0) ? (usableH - totalGy) / rows : 0;

      if (colW < 0 || rowH < 0) {
        alert("Margins + gutters exceed document size. Reduce margins/gutters or columns/rows.");
        return;
      }

      if (clearFirst.value) clearGuides();

      // Vertical guides
      if (vOuter.value) {
        makeGuide(leftPx, true);
        makeGuide(docW - rightPx, true);
      }
      // internal boundaries between columns
      var x = leftPx;
      for (var c = 0; c < cols - 1; c++) {
        x += colW;
        makeGuide(x, true);        // right edge of column
        if (gutterXPx > 0) {
          x += gutterXPx;
          makeGuide(x, true);        // left edge of next column (gutter boundary)
        }
      }

      // Horizontal guides
      if (hOuter.value) {
        makeGuide(topPx, false);
        makeGuide(docH - bottomPx, false);
      }
      var y = topPx;
      for (var r = 0; r < rows - 1; r++) {
        y += rowH;
        makeGuide(y, false);
        if (gutterYPx > 0) {
          y += gutterYPx;
          makeGuide(y, false);
        }
      }

      w.close();
    } catch (e) {
      alert("Error: " + e.message);
    }
  };

  w.center();
  w.show();
})();
