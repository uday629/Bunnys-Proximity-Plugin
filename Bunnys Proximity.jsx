// =============================================================================
//  BUNNYS PROXIMITY  v1.4.0
//  Proximity animation suite for Adobe After Effects
//  created by Bunnys FrameLab
//  instagram.com/bunnysframelab  |  framelabmedia.odoo.com
//
//  Install: copy to  ...\Adobe After Effects <ver>\Support Files\Scripts\ScriptUI Panels\
//  then open it from the Window menu. (Or File > Scripts > Run Script File.)
//  Optional: put your logo next to this file as  bunnys_logo.png
//
//  How it works: one Controller layer (a guide ring + center point). Every
//  layer you animate is linked to it and reacts to its distance:
//  closer to the controller => stronger effect. Move / keyframe / wiggle the
//  controller and the whole layout comes alive.
// =============================================================================

(function BunnysProximity(thisObj) {

    var APP = {
        name: "Bunnys Proximity",
        version: "1.4.0",
        insta: "https://instagram.com/bunnysframelab",
        site: "https://framelabmedia.odoo.com"
    };
    var MARK = "// Bunnys Proximity";
    var CTRL_NAME = "Proximity Controller";

    // ------------------------------------------------------------------ brand
    var C = {
        blue: [31, 107, 255], violet: [106, 43, 255], red: [255, 31, 86], orange: [255, 138, 0],
        black: [8, 8, 10], card: [17, 17, 23], card2: [25, 25, 35], line: [45, 45, 62],
        text: [244, 246, 252], muted: [138, 144, 166], soft: [150, 182, 255]
    };
    var STOPS = [C.blue, C.violet, C.red, C.orange];

    function col(c, a) { return [c[0] / 255, c[1] / 255, c[2] / 255, (a === undefined ? 1 : a)]; }
    function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
    function grad(t) {
        if (t < 0) t = 0; if (t > 1) t = 1;
        var x = t * 3, i = Math.floor(x);
        if (i > 2) i = 2;
        return mix(STOPS[i], STOPS[i + 1], x - i);
    }

    // ------------------------------------------------------------ state
    var S = { radius: 400, strength: 100, falloff: 5, smooth: 0.25, invert: false, intensity: 100,
              ctrlName: CTRL_NAME, motion: 0, mSpeed: 1, mSize: 250, note: "" };
    var SEL = {};
    var UI = {};

    // =========================================================================
    //  PRESET LIBRARY
    //  kind "pos"  -> expression reads `value` (original position, no feedback)
    //  kind "obj"  -> expression reads `position`
    //  slider = [name, default, scaledByIntensity]
    // =========================================================================
    var PRESETS = [
        { id: "magnify", name: "Magnify", grp: "scale",
          tip: "Dock-style scale up as the controller gets close (macOS dock).",
          sliders: [["Magnify Amount", 80, true]],
          targets: [{ prop: "scale", kind: "p", body: [
              'function sc(v, k) { var r = []; for (var i = 0; i < v.length; i++) r.push(v[i] * k); return r; }',
              'var A = effect("Magnify Amount")(1) / 100;',
              'sc(value, 1 + A * p)'] }] },

        { id: "popin", name: "Pop-In", grp: "scale",
          tip: "Layers pop in from small to full size as the controller approaches.",
          sliders: [["Pop Min Scale", 0, false]],
          targets: [{ prop: "scale", kind: "p", body: [
              'function sc(v, k) { var r = []; for (var i = 0; i < v.length; i++) r.push(v[i] * k); return r; }',
              'var M = effect("Pop Min Scale")(1) / 100;',
              'sc(value, M + (1 - M) * p)'] }] },

        { id: "stretch", name: "Stretch", grp: "scale",
          tip: "Squash & stretch: wider and flatter near the controller.",
          sliders: [["Stretch Amount", 60, true]],
          targets: [{ prop: "scale", kind: "p", body: [
              'var A = effect("Stretch Amount")(1) / 100;',
              'var r = [value[0] * (1 + A * p), value[1] * (1 - A * p * 0.5)];',
              'if (value.length == 3) r.push(value[2]);',
              'r'] }] },

        { id: "repel", name: "Repel", grp: "pos",
          tip: "Layers get pushed away from the controller (force field).",
          sliders: [["Repel Distance", 160, true]],
          targets: [{ prop: "pos", kind: "pos", body: [
              'var A = effect("Repel Distance")(1);',
              'var L = d; if (L < 0.001) { dx = 0; dy = -1; L = 1; }',
              'var ox = dx / L * A * p, oy = dy / L * A * p;',
              'value.length == 3 ? [value[0] + ox, value[1] + oy, value[2]] : [value[0] + ox, value[1] + oy]'] }] },

        { id: "attract", name: "Magnet", grp: "pos",
          tip: "Layers get pulled toward the controller (magnetic buttons).",
          sliders: [["Magnet Pull", 60, true]],
          targets: [{ prop: "pos", kind: "pos", body: [
              'var k = effect("Magnet Pull")(1) / 100 * p;',
              'var ox = (cp[0] - me[0]) * k, oy = (cp[1] - me[1]) * k;',
              'value.length == 3 ? [value[0] + ox, value[1] + oy, value[2]] : [value[0] + ox, value[1] + oy]'] }] },

        { id: "orbit", name: "Orbit", grp: "pos",
          tip: "Layers swirl around the controller by an angle based on distance.",
          sliders: [["Orbit Degrees", 90, true]],
          targets: [{ prop: "pos", kind: "pos", body: [
              'var a = effect("Orbit Degrees")(1) * p * Math.PI / 180;',
              'var nx = cp[0] + dx * Math.cos(a) - dy * Math.sin(a);',
              'var ny = cp[1] + dx * Math.sin(a) + dy * Math.cos(a);',
              'value.length == 3 ? [nx, ny, value[2]] : [nx, ny]'] }] },

        { id: "wave", name: "Ripple", grp: "pos",
          tip: "A traveling wave ripples out from the controller.",
          sliders: [["Wave Height", 40, true], ["Wave Speed", 1, false], ["Wave Length", 300, false]],
          targets: [{ prop: "pos", kind: "pos", body: [
              'var H = effect("Wave Height")(1), SP = effect("Wave Speed")(1), WL = Math.max(1, effect("Wave Length")(1));',
              'var w = Math.sin(2 * Math.PI * (time * SP - d / WL)) * H * p;',
              'value.length == 3 ? [value[0], value[1] + w, value[2]] : [value[0], value[1] + w]'] }] },

        { id: "shake", name: "Shake", grp: "pos",
          tip: "Jitter that gets stronger near the controller.",
          sliders: [["Shake Amount", 30, true], ["Shake Speed", 8, false]],
          targets: [{ prop: "pos", kind: "pos", body: [
              'wiggle(effect("Shake Speed")(1), effect("Shake Amount")(1) * p)'] }] },

        { id: "fade", name: "Fade", grp: "opacity",
          tip: "Opacity rises as the controller gets close (spotlight reveal).",
          sliders: [["Far Opacity", 10, false]],
          targets: [{ prop: "opacity", kind: "p", body: [
              'var FO = effect("Far Opacity")(1);',
              'FO + (value - FO) * p'] }] },

        { id: "spin", name: "Spin", grp: "rot",
          tip: "Layers rotate by an amount that grows near the controller.",
          sliders: [["Spin Degrees", 180, true]],
          targets: [{ prop: "rotz", kind: "p", body: [
              'value + effect("Spin Degrees")(1) * p'] }] },

        { id: "look", name: "Look At", grp: "rot",
          tip: "Layers turn to face the controller. Use Look Offset to fix the facing axis.",
          sliders: [["Look Offset", 0, false]],
          targets: [{ prop: "rotz", kind: "obj", body: [
              'var a = radiansToDegrees(Math.atan2(cp[1] - me[1], cp[0] - me[0])) + effect("Look Offset")(1);',
              'var diff = (((a - value) % 360) + 540) % 360 - 180;',
              'value + diff * p'] }] },

        { id: "tilt", name: "3D Tilt", grp: "tilt",
          tip: "Layers become 3D and tilt toward the controller (hover cards). Negative = opposite way.",
          sliders: [["Tilt Degrees", 35, true]],
          targets: [
              { prop: "roty", kind: "obj", setup: function (l) { l.threeDLayer = true; }, body: [
                  'var edge = clamp((R - d) / (R * 0.3), 0, 1) * S;',
                  'value + effect("Tilt Degrees")(1) * clamp(dx / R, -1, 1) * edge'] },
              { prop: "rotx", kind: "obj", body: [
                  'var edge = clamp((R - d) / (R * 0.3), 0, 1) * S;',
                  'value - effect("Tilt Degrees")(1) * clamp(dy / R, -1, 1) * edge'] }] },

        { id: "tint", name: "Tint", grp: "tint",
          tip: "Adds a Fill effect whose strength follows proximity. Change its color in Effect Controls.",
          sliders: [["Tint Amount", 100, false]],
          targets: [{ fx: "ADBE Fill", fxName: "BP Tint", param: "ADBE Fill-0007", pname: "Opacity", kind: "p",
                      init: function (e) { try { e.property("ADBE Fill-0003").setValue(col(C.orange)); } catch (x) {} },
                      body: ['effect("Tint Amount")(1) * p'] }] },

        { id: "focus", name: "Focus", grp: "focus",
          tip: "Depth-of-field look: sharp at the controller, blurred far away. (Blur is heavy on many layers.)",
          sliders: [["Blur Amount", 30, true]],
          targets: [{ fx: "ADBE Gaussian Blur 2", fxName: "BP Blur", param: "ADBE Gaussian Blur 2-0001", pname: "Blurriness", kind: "p",
                      init: function (e) { try { e.property("ADBE Gaussian Blur 2-0003").setValue(1); } catch (x) {} },
                      body: ['effect("Blur Amount")(1) * (1 - p)'] }] },

        { id: "glow", name: "Glow", grp: "glow",
          tip: "Adds a Glow effect that lights up near the controller. (Glow is heavy on many layers.)",
          sliders: [["Glow Amount", 2, true]],
          targets: [{ fx: "ADBE Glo2", fxName: "BP Glow", param: "ADBE Glo2-0004", pname: "Glow Intensity", kind: "p",
                      init: function (e) {
                          try { e.property("ADBE Glo2-0002").setValue(35); } catch (x) {}
                          try { e.property("ADBE Glo2-0003").setValue(60); } catch (y) {}
                      },
                      body: ['effect("Glow Amount")(1) * p'] }] }
    ];

    // One-click combinations (the looks people use most)
    var LOOKS = [
        { name: "Dock",       ids: ["magnify", "fade"] },
        { name: "Magnetic",   ids: ["attract", "magnify"] },
        { name: "Spotlight",  ids: ["glow", "focus", "fade"] },
        { name: "3D Hover",   ids: ["tilt", "magnify", "fade"] },
        { name: "Ripple",     ids: ["wave", "fade"] },
        { name: "Force Field", ids: ["repel", "spin"] },
        { name: "Reveal",     ids: ["popin", "fade", "tint"] }
    ];

    var PROPN = { scale: "ADBE Scale", pos: "ADBE Position", rotz: "ADBE Rotate Z",
                  rotx: "ADBE Rotate X", roty: "ADBE Rotate Y", opacity: "ADBE Opacity" };

    // ---------------------------------------------------- expression builder
    // kind "p"   : cheap - reads the layer's shared "BP Proximity" slider (computed ONCE per layer)
    // kind "pos" : needs the geometry and the ORIGINAL position (`value`), so it computes it itself
    // kind "obj" : needs the geometry too (Look At / 3D Tilt) and reads `position`
    function buildExpr(kind, body) {
        if (kind === "p") {
            return [MARK + " | shared proximity", 'var p = effect("BP Proximity")(1);'].concat(body).join("\n");
        }
        var head = [
            MARK + " | link: BP Controller effect",
            'var C = effect("BP Controller")(1);',
            'var R = Math.max(1, C.effect("BP Radius")(1));',
            'var S = C.effect("BP Strength")(1) / 100;',
            'var F = Math.round(C.effect("BP Falloff")(1));',
            'var INV = C.effect("BP Invert")(1) > 0;',
            'var cpC = C.toComp(C.anchorPoint);',
            // never touch `parent` on a layer that has none - AE throws "layer has no parent" and kills the expression
            'var cp = (thisLayer.hasParent) ? thisLayer.parent.fromComp(cpC) : cpC;',
            (kind === "pos" ? 'var me = value;' : 'var me = position;'),
            'var dx = me[0] - cp[0], dy = me[1] - cp[1];',
            'var d = Math.sqrt(dx * dx + dy * dy);',
            'var t = clamp(1 - d / R, 0, 1);',
            'if (F == 2) t = t * t * (3 - 2 * t); else if (F == 3) t = t * t * t; else if (F == 4) t = Math.sqrt(t); else if (F == 5) t = t * t * t * (t * (t * 6 - 15) + 10);',
            'if (INV) t = 1 - t;',
            'var p = t * S;'
        ];
        return head.concat(body).join("\n");
    }

    var PROX_EXPR = null;
    function proxExpr() { if (!PROX_EXPR) PROX_EXPR = buildExpr("obj", ['p']); return PROX_EXPR; }

    function smoothExpr() {
        return [MARK + " | controller smoothing",
                'var w = effect("BP Smooth")(1);',
                'w > 0.001 ? thisProperty.smooth(w, 5) : value'].join("\n");
    }

    // modes: 0 Roam (figure-8 across the whole comp), 1 Wiggle, 2 Sweep, 3 Circle, 4 Manual
    function motionExpr(mode) {
        var h = [MARK + " | controller motion",
                 'var sp = effect("BP Motion Speed")(1), sz = effect("BP Motion Size")(1);'];
        if (mode === 0) {
            h.push('var a = time * sp * Math.PI * 2 * 0.25;');
            h.push('[value[0] + Math.sin(a) * thisComp.width * 0.38, value[1] + Math.sin(a * 2) * thisComp.height * 0.3]');
        }
        if (mode === 1) h.push('wiggle(sp, sz)');
        if (mode === 2) h.push('[value[0] + Math.sin(time * sp * Math.PI * 2) * sz, value[1]]');
        if (mode === 3) h.push('[value[0] + Math.cos(time * sp * Math.PI * 2) * sz, value[1] + Math.sin(time * sp * Math.PI * 2) * sz]');
        return h.join("\n");
    }

    // ------------------------------------------------------- AE-side helpers
    function getComp() {
        var c = null;
        try { c = app.project.activeItem; } catch (e) {}
        if (!c || !(c instanceof CompItem)) { alert("Open a composition first (click inside its Timeline or Composition panel)."); return null; }
        return c;
    }

    function findCtrl(comp) {
        try { return comp.layers.byName(S.ctrlName); } catch (e) { return null; }
    }

    function findEffect(layer, name) {
        var fx = layer.property("ADBE Effect Parade");
        if (!fx) return null;
        for (var i = 1; i <= fx.numProperties; i++) { if (fx.property(i).name === name) return fx.property(i); }
        return null;
    }

    function ensureEffect(layer, match, name) {
        var e = findEffect(layer, name);
        if (e) return e;
        e = layer.property("ADBE Effect Parade").addProperty(match);
        e.name = name;
        return e;
    }

    function ensureSlider(layer, name, val, overwrite) {
        var e = findEffect(layer, name), isNew = false;
        if (!e) { e = ensureEffect(layer, "ADBE Slider Control", name); isNew = true; }
        var pr = e.property(1);
        if (isNew || (overwrite && pr.value !== val)) pr.setValue(val);      // unchanged value = no re-evaluation of every layer
        return e;
    }

    function ensureCheckbox(layer, name, on, overwrite) {
        var e = findEffect(layer, name), isNew = false;
        if (!e) { e = ensureEffect(layer, "ADBE Checkbox Control", name); isNew = true; }
        var pr = e.property(1), v = on ? 1 : 0;
        if (isNew || (overwrite && pr.value !== v)) pr.setValue(v);
        return e;
    }

    // `only` = "radius" | "strength" | "falloff" | "invert": touch just that one control
    function pushControllerValues(ctrl, only) {
        if (!only || only === "radius")   ensureSlider(ctrl, "BP Radius", S.radius, true);
        if (!only || only === "strength") ensureSlider(ctrl, "BP Strength", S.strength, true);
        if (!only || only === "falloff")  ensureSlider(ctrl, "BP Falloff", S.falloff, true);
        if (!only || only === "invert")   ensureCheckbox(ctrl, "BP Invert", S.invert, true);
    }

    // The shared per-layer proximity value (0..1). Every cheap preset reads this instead of redoing the maths.
    function ensureProximity(layer, errs) {
        var e = ensureSlider(layer, "BP Proximity", 0, false), pr = e.property(1), x = proxExpr();
        if (pr.expression !== x) {
            pr.expression = x;
            try { pr.expressionEnabled = true; } catch (e1) {}
            var err = "";
            try { err = pr.expressionError; } catch (e2) {}
            if (err) errs.push("Proximity on \"" + layer.name + "\": " + err);
        }
    }

    // JavaScript expression engine is several times faster than the legacy one
    function preferFastEngine() {
        try {
            if (app.project.expressionEngine && app.project.expressionEngine !== "javascript-1.0") {
                app.project.expressionEngine = "javascript-1.0";
                return true;
            }
        } catch (e) {}
        return false;
    }

    // Draws the radius ring + center dot on a shape-layer controller.
    // Every step has its own try/catch: a cosmetic failure must never throw the controller away.
    function drawRing(L, withDot) {
        var notes = [], root, g1, c1, el, st, g2, c2, el2, fl;
        try { root = L.property("ADBE Root Vectors Group"); } catch (e0) { return ["no shape contents"]; }
        try {
            g1 = root.addProperty("ADBE Vector Group"); g1.name = "Radius Ring";
            c1 = g1.property("ADBE Vectors Group");
            el = c1.addProperty("ADBE Vector Shape - Ellipse");
            st = c1.addProperty("ADBE Vector Graphic - Stroke");
        } catch (e1) { return ["ring: " + e1.message]; }
        try { st.property("ADBE Vector Stroke Color").setValue([1, 0.54, 0, 1]); } catch (e2) { notes.push("ring color"); }
        try { st.property("ADBE Vector Stroke Width").setValue(3); } catch (e3) { notes.push("ring width"); }
        try {
            el.property("ADBE Vector Ellipse Size").expression =
                MARK + '\nvar r = effect("BP Radius")(1); [r * 2, r * 2]';
        } catch (e4) { notes.push("ring radius link"); }
        if (withDot) try {
            g2 = root.addProperty("ADBE Vector Group"); g2.name = "Center";
            c2 = g2.property("ADBE Vectors Group");
            el2 = c2.addProperty("ADBE Vector Shape - Ellipse");
            el2.property("ADBE Vector Ellipse Size").setValue([26, 26]);
            fl = c2.addProperty("ADBE Vector Graphic - Fill");
            fl.property("ADBE Vector Fill Color").setValue([0.12, 0.42, 1, 1]);
        } catch (e5) { notes.push("center dot"); }
        try { L.guideLayer = true; } catch (e6) { notes.push("guide flag"); }
        return notes;
    }

    function createController(comp) {
        var L = null, note = "";
        try {
            L = comp.layers.addShape();
            L.name = S.ctrlName;
            pushControllerValues(L);
        } catch (e) {
            note = "Shape controller failed (" + e.message + "), used a Null instead";
            if (L) { try { L.remove(); } catch (x) {} }
            L = comp.layers.addNull();
            L.name = S.ctrlName;
            pushControllerValues(L);
        }
        try { L.property("ADBE Transform Group").property("ADBE Position").setValue([comp.width / 2, comp.height / 2]); } catch (ep) {}
        if (L.matchName === "ADBE Vector Layer") {
            var rn = drawRing(L, true);
            if (rn.length) note = (note ? note + ". " : "") + "Controller ring incomplete: " + rn.join(", ");
        }
        S.note = note;
        return L;
    }

    // Older versions put a "Proximity Logo" layer on the controller. The logo now lives in the panel header only,
    // so remove that leftover layer and make sure the controller has its center dot again.
    function removeOldLogo(comp) {
        var i, L, removed = false, ctrl = findCtrl(comp);
        for (i = comp.numLayers; i >= 1; i--) {
            L = comp.layer(i);
            if (L.name === LOGO_LAYER) { try { L.remove(); removed = true; } catch (e) {} }
        }
        if (removed && ctrl && ctrl.matchName === "ADBE Vector Layer") {
            try {
                var rv = ctrl.property("ADBE Root Vectors Group"), has = false, j;
                for (j = 1; j <= rv.numProperties; j++) { if (rv.property(j).name === "Center") has = true; }
                if (!has) {
                    var g2 = rv.addProperty("ADBE Vector Group"); g2.name = "Center";
                    var c2 = g2.property("ADBE Vectors Group");
                    c2.addProperty("ADBE Vector Shape - Ellipse").property("ADBE Vector Ellipse Size").setValue([26, 26]);
                    c2.addProperty("ADBE Vector Graphic - Fill").property("ADBE Vector Fill Color").setValue([0.12, 0.42, 1, 1]);
                }
            } catch (e2) {}
        }
    }

    function useSelectedAsController(comp) {
        var sel = comp.selectedLayers;
        if (sel.length !== 1) { alert("Select exactly one layer to use as the controller."); return null; }
        S.ctrlName = sel[0].name;
        saveSettings();
        pushControllerValues(sel[0]);
        return sel[0];
    }

    // NOTE: in ExtendScript a ShapeLayer / TextLayer is NOT "instanceof AVLayer",
    // so we test by capability instead (anything with an Effect Parade, minus camera/light).
    function isTarget(l, ctrl) {
        if (ctrl && l.index === ctrl.index) return false;
        if (l.name === LOGO_LAYER) return false;
        var mn = l.matchName;
        if (mn === "ADBE Camera Layer" || mn === "ADBE Light Layer") return false;
        try { return !!l.property("ADBE Effect Parade"); } catch (e) { return false; }
    }

    function activeComp() {
        var c = null;
        try { c = app.project.activeItem; } catch (e) { return null; }
        return (c && c instanceof CompItem) ? c : null;
    }

    function getTransformProp(layer, key) {
        return layer.property("ADBE Transform Group").property(PROPN[key]);
    }

    function applyPresetToLayer(layer, ctrl, P, mult, errs) {
        var i, s, t, prop, e;
        for (i = 0; i < P.sliders.length; i++) {
            s = P.sliders[i];
            ensureSlider(layer, s[0], s[2] ? s[1] * mult : s[1], true);
        }
        for (i = 0; i < P.targets.length; i++) {
            t = P.targets[i];
            if (t.setup) t.setup(layer);
            if (t.fx) {
                e = findEffect(layer, t.fxName);
                if (!e) {
                    e = ensureEffect(layer, t.fx, t.fxName);
                    if (t.init) t.init(e);
                }
                prop = e.property(t.param);
                if (!prop) {                       // fall back to the display name (never to a guessed index)
                    for (var q = 1; q <= e.numProperties; q++) {
                        if (e.property(q).name === t.pname) { prop = e.property(q); break; }
                    }
                }
            } else {
                prop = getTransformProp(layer, t.prop);
                if (prop && t.prop === "pos" && prop.dimensionsSeparated) prop.dimensionsSeparated = false;
            }
            if (!prop) throw new Error(P.name + ": property not available on layer \"" + layer.name + "\"");
            if (!t._expr) t._expr = buildExpr(t.kind, t.body);      // built once, reused for every layer
            prop.expression = t._expr;
            try { prop.expressionEnabled = true; } catch (ee) {}
            // AE evaluates the expression right away: surface its real error instead of failing silently
            var err = "";
            try { err = prop.expressionError; } catch (ex) {}
            if (err) errs.push(P.name + " on \"" + layer.name + "\": " + err);
        }
    }

    function linkLayer(layer, ctrl) {
        var e = ensureEffect(layer, "ADBE Layer Control", "BP Controller");
        e.property(1).setValue(ctrl.index);
    }

    function clearLayer(layer) {
        var i, j, P, t, prop, e;
        for (i = 0; i < PRESETS.length; i++) {
            P = PRESETS[i];
            for (j = 0; j < P.targets.length; j++) {
                t = P.targets[j];
                if (t.fx) continue;
                prop = null;
                try { prop = getTransformProp(layer, t.prop); } catch (x) {}
                if (prop && prop.expression && prop.expression.indexOf(MARK) === 0) {
                    prop.expression = "";
                }
            }
        }
        var names = { "BP Controller": 1, "BP Proximity": 1, "BP Tint": 1, "BP Blur": 1, "BP Glow": 1 };
        for (i = 0; i < PRESETS.length; i++) {
            for (j = 0; j < PRESETS[i].sliders.length; j++) names[PRESETS[i].sliders[j][0]] = 1;
        }
        var fx = layer.property("ADBE Effect Parade");
        if (fx) {
            for (i = fx.numProperties; i >= 1; i--) {
                if (names[fx.property(i).name]) fx.property(i).remove();
            }
        }
    }

    function selectedPresets() {
        var out = [];
        for (var i = 0; i < PRESETS.length; i++) { if (SEL[PRESETS[i].id]) out.push(PRESETS[i]); }
        return out;
    }

    // ------------------------------------------------------------ actions
    function doCreateController() {
        var comp = getComp(); if (!comp) return;
        app.beginUndoGroup(APP.name + ": Create Controller");
        try {
            S.note = "";
            removeOldLogo(comp);
            var ex = findCtrl(comp);
            if (ex) { pushControllerValues(ex); autoMotion(ex); } else { autoMotion(createController(comp)); }
        } catch (e) { alert("Could not create controller:\n" + e.message); }
        app.endUndoGroup();
        refreshStatus(true);
        if (S.note) setProgress(S.note);
    }

    function doUseSelected() {
        var comp = getComp(); if (!comp) return;
        app.beginUndoGroup(APP.name + ": Use Selected as Controller");
        try {
            useSelectedAsController(comp);
            S.note = "";
        } catch (e) { alert(e.message); }
        app.endUndoGroup();
        refreshStatus(true);
        if (S.note) setProgress(S.note);
    }

    function doSelectController() {
        var comp = getComp(); if (!comp) return;
        var c = findCtrl(comp);
        if (!c) { alert("No controller named \"" + S.ctrlName + "\" in this comp."); return; }
        for (var i = 1; i <= comp.numLayers; i++) comp.layer(i).selected = false;
        c.selected = true;
    }

    function doUpdateController(which) {
        saveSettings();
        var comp = activeComp();            // silent: no alert while just moving sliders
        if (!comp) return;
        var c = findCtrl(comp);
        if (!c) { return; }
        app.beginUndoGroup(APP.name + ": Update Controller");
        try { pushControllerValues(c, which); } catch (e) { alert(e.message); }
        app.endUndoGroup();
    }

    function doApply() {
        var comp = getComp(); if (!comp) return;
        var chosen = selectedPresets();
        if (!chosen.length) { alert("Pick at least one preset (or a Look) first."); return; }
        var ctrl = findCtrl(comp);
        var sel = comp.selectedLayers, targets = [], locked = 0, i;
        for (i = 0; i < sel.length; i++) {
            if (!isTarget(sel[i], ctrl)) continue;
            if (sel[i].locked) { locked++; continue; }
            targets.push(sel[i]);
        }
        if (!targets.length) {
            alert(locked ? "All selected layers are locked. Unlock them first."
                         : "Select the layers you want to animate (the controller itself is skipped).");
            return;
        }

        app.beginUndoGroup(APP.name + ": Apply");
        var errors = [], done = 0, mult = S.intensity / 100;
        S.note = "";
        var needProx = false, k0, j0;
        for (k0 = 0; k0 < chosen.length; k0++) {
            for (j0 = 0; j0 < chosen[k0].targets.length; j0++) { if (chosen[k0].targets[j0].kind === "p") needProx = true; }
        }
        try {
            if (preferFastEngine()) S.note = "Expression engine switched to JavaScript (faster)";
            removeOldLogo(comp);
            if (!ctrl) ctrl = createController(comp);
            for (i = 0; i < targets.length; i++) {
                if (i % 5 === 0) setProgress("Applying " + (i + 1) + " / " + targets.length + " ...");
                try {
                    linkLayer(targets[i], ctrl);
                    if (needProx) ensureProximity(targets[i], errors);
                    for (var k = 0; k < chosen.length; k++) applyPresetToLayer(targets[i], ctrl, chosen[k], mult, errors);
                    done++;
                } catch (e) { errors.push(targets[i].name + ": " + e.message); }
            }
            try { autoMotion(ctrl); } catch (em) { errors.push("Controller motion: " + em.message); }
        } catch (e2) { errors.push(e2.message); }
        app.endUndoGroup();
        refreshStatus(true);
        setProgress("Done: " + done + " layer" + (done === 1 ? "" : "s") + (locked ? " (" + locked + " locked skipped)" : "") +
                    (S.motion === 4 ? ". Move the controller" : ". Press Space to preview"));
        if (errors.length) {
            // identical errors repeat once per layer - show each distinct one only once
            var seen = {}, uniq = [];
            for (var u = 0; u < errors.length; u++) {
                var key = errors[u].replace(/on "[^"]*"/, "");
                if (!seen[key]) { seen[key] = 1; uniq.push(errors[u]); }
            }
            alert("Applied, but After Effects reported:\n\n" + uniq.slice(0, 5).join("\n\n") +
                  (errors.length > uniq.length ? "\n\n(" + errors.length + " messages in total)" : ""));
        }
        if (S.note) setProgress(S.note);
    }

    function setProgress(msg) {
        if (!UI.status) return;
        UI.status.text = msg;
        try { UI.win.update(); } catch (e) {}
    }

    function doClear() {
        var comp = getComp(); if (!comp) return;
        var ctrl = findCtrl(comp);
        var sel = comp.selectedLayers;
        if (!sel.length) { alert("Select the layers to clear."); return; }
        app.beginUndoGroup(APP.name + ": Remove");
        var n = 0;
        try {
            for (var i = 0; i < sel.length; i++) {
                if (!isTarget(sel[i], ctrl) || sel[i].locked) continue;
                clearLayer(sel[i]); n++;
            }
        } catch (e) { alert(e.message); }
        app.endUndoGroup();
        setProgress("Removed from " + n + " layer" + (n === 1 ? "" : "s"));
    }

    // Puts the chosen motion on the controller, or (Manual) softens a hand-keyframed path.
    function applyMotion(ctrl) {
        var pos = ctrl.property("ADBE Transform Group").property("ADBE Position");
        if (pos.dimensionsSeparated) pos.dimensionsSeparated = false;
        if (S.motion === 4) {
            if (S.smooth > 0.001) {
                ensureSlider(ctrl, "BP Smooth", S.smooth, true);
                pos.expression = smoothExpr();
                pos.expressionEnabled = true;
            } else if (pos.expression && pos.expression.indexOf(MARK) === 0) pos.expression = "";
        } else {
            ensureSlider(ctrl, "BP Motion Speed", S.mSpeed, true);
            ensureSlider(ctrl, "BP Motion Size", S.mSize, true);
            pos.expression = motionExpr(S.motion);
            pos.expressionEnabled = true;
        }
    }

    // The animation must come out of the box: a freshly applied controller starts moving by itself.
    // It never overrides the user's own keyframes or their own expression.
    function autoMotion(ctrl) {
        if (!ctrl || S.motion === 4) return;
        var pos = ctrl.property("ADBE Transform Group").property("ADBE Position");
        if (pos.numKeys > 0) return;
        if (pos.expression && pos.expression.indexOf(MARK) !== 0) return;
        applyMotion(ctrl);
    }

    function doMotion(quiet) {
        var comp = activeComp();
        if (!comp) { if (!quiet) alert("Open a composition first."); return; }
        var ctrl = findCtrl(comp);
        if (!ctrl) { if (!quiet) alert("Create the controller first (or press Apply on some layers)."); return; }
        app.beginUndoGroup(APP.name + ": Controller Motion");
        try { applyMotion(ctrl); } catch (e) { alert(e.message); }
        app.endUndoGroup();
    }

    function openUrl(url) {
        try {
            if ($.os.indexOf("Windows") >= 0) system.callSystem('cmd.exe /c start "" "' + url + '"');
            else system.callSystem('open "' + url + '"');
        } catch (e) { alert(url); }
    }

    var lastRefresh = 0;
    function refreshStatus(force) {
        if (!UI.status) return;
        var now = new Date().getTime();
        if (!force && now - lastRefresh < 400) return;     // throttle (called on hover/activate)
        lastRefresh = now;
        var txt = "Open a comp", ok = false, c = activeComp();
        if (c) {
            if (findCtrl(c)) { txt = "Controller ready: " + S.ctrlName; ok = true; }
            else { txt = "No controller in this comp yet"; }
        }
        if (UI.status.text === txt && UI.statusOk === ok) return;
        UI.statusOk = ok;
        UI.status.text = txt;
        setFg(UI.status, ok ? C.soft : C.orange);
    }

    // ---------------------------------------------------------- saved settings
    var SKEY = "BunnysProximity";
    function loadSettings() {
        try {
            var keys = ["radius", "strength", "falloff", "intensity", "mSpeed", "mSize", "smooth"];
            for (var i = 0; i < keys.length; i++) {
                if (app.settings.haveSetting(SKEY, keys[i])) {
                    var v = parseFloat(app.settings.getSetting(SKEY, keys[i]));
                    if (!isNaN(v)) S[keys[i]] = v;
                }
            }
            if (app.settings.haveSetting(SKEY, "invert")) S.invert = (app.settings.getSetting(SKEY, "invert") === "1");
            if (app.settings.haveSetting(SKEY, "ctrlName")) S.ctrlName = app.settings.getSetting(SKEY, "ctrlName");
            if (S.falloff < 1 || S.falloff > 5) S.falloff = 5;
        } catch (e) {}
    }
    function saveSettings() {
        try {
            var keys = ["radius", "strength", "falloff", "intensity", "mSpeed", "mSize", "smooth", "ctrlName"];
            for (var i = 0; i < keys.length; i++) app.settings.saveSetting(SKEY, keys[i], String(S[keys[i]]));
            app.settings.saveSetting(SKEY, "invert", S.invert ? "1" : "0");
        } catch (e) {}
    }

    // =========================================================================
    //  UI HELPERS (custom-drawn ScriptUI controls)
    // =========================================================================
    function redraw(el) {
        try { el.notify("onDraw"); } catch (e) { try { el.visible = false; el.visible = true; } catch (e2) {} }
    }

    function mkFont(size, bold) {
        try { return ScriptUI.newFont("Arial", bold ? ScriptUI.FontStyle.BOLD : ScriptUI.FontStyle.REGULAR, size); }
        catch (e) {
            try { return ScriptUI.newFont("Arial", bold ? "BOLD" : "REGULAR", size); } catch (e2) { return null; }
        }
    }
    var F_TITLE = mkFont(17, true), F_SMALL = mkFont(10, false), F_BOLD = mkFont(11, true),
        F_TINY = mkFont(9, true), F_TILE = mkFont(10, true);

    function setBg(el, c) {
        try { el.graphics.backgroundColor = el.graphics.newBrush(el.graphics.BrushType.SOLID_COLOR, col(c)); } catch (e) {}
    }
    function setFg(el, c, font) {
        try { el.graphics.foregroundColor = el.graphics.newPen(el.graphics.PenType.SOLID_COLOR, col(c), 1); } catch (e) {}
        if (font) { try { el.graphics.font = font; } catch (e2) {} }
    }

    function fillRect(g, x, y, w, h, c, a) {
        g.newPath(); g.rectPath(x, y, w, h);
        g.fillPath(g.newBrush(g.BrushType.SOLID_COLOR, col(c, a)));
    }
    function strokeRect(g, x, y, w, h, c, a, wd) {
        g.newPath(); g.rectPath(x + 0.5, y + 0.5, w - 1, h - 1);
        g.strokePath(g.newPen(g.PenType.SOLID_COLOR, col(c, a), wd || 1));
    }
    function fillGrad(g, x, y, w, h, a, step) {
        step = step || 4;
        if (w > 300 && step < 6) step = 6;           // wide bars: fewer strips, same look, faster repaint
        var n = Math.ceil(w / step), i, c, sw;
        for (i = 0; i < n; i++) {
            c = grad(n > 1 ? i / (n - 1) : 0);
            sw = Math.min(step + 1, w - i * step);
            if (sw <= 0) break;
            g.newPath(); g.rectPath(x + i * step, y, sw, h);
            g.fillPath(g.newBrush(g.BrushType.SOLID_COLOR, col(c, a)));
        }
    }
    function drawTxt(g, s, x, y, c, font) {
        g.drawString(s, g.newPen(g.PenType.SOLID_COLOR, col(c), 1), x, y, font || g.font);
    }
    function drawTxtC(g, s, cx, y, c, font) {
        var w = 0;
        try { w = g.measureString(s, font || g.font)[0]; } catch (e) { w = s.length * 6; }
        drawTxt(g, s, cx - w / 2, y, c, font);
    }
    function textW(g, s, font) {
        try { return g.measureString(s, font || g.font)[0]; } catch (e) { return s.length * 6; }
    }

    // ------------------------------------------------------------- logo
    // Bunnys FrameLab logo, embedded as base64 so the script stays ONE file:
    //   HEADER_PNG  48x48 opaque PNG     -> panel header (written to a file, shown by a native image control)
    //   HEADER_RGB  48x48 raw RGB        -> drawn pixel by pixel if no file can be written (always visible)
    var HEADER_PNG = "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";
    var HEADER_RGB = "CAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCBs+DzuGEDyICB5ACAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKJBQCdkEBhEkBTSoBCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKEEGfG2z/HW7/HW//HHD/EUScCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKWTAB6oEA+ogB9oYC94YBuGQBIxMCCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKEkzAHGz/GmP8GWP6GWP6GmP7HG7/EUSmCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKTioC+IcA7IAB5XoB5noB5nkB+IMA3HUAMBkCCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKEEW5G2j/GV/6GWL/GmP/GmT/GmP/GV/5G2v/CyxqCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKHQ8C4XoB7X8B6XsA7XwA7HwA63sA5XgB834A23IAIBACCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCzOOGGb/GF76F1//GGD/GGD/GWH+GWH/F1/9F2D8Fl7xBAsbCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKnVQB+4UA6HoA8H0A63oA6XgC53gC6HkA5HYA9H4Au2ABCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKBhlGFV//Flz6Fl3+Flz+Fl3+FV3+Fl7/FV3/FV3+Flz7FmP/DTWNCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKMhoC84AA7HsA7HoB6nkB6nkC5ncD6HgA6HYA53UA4HEA93sBfz8BCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKD0vbFV3+FVj9FVr/FVr/Flr+FVz/EVDmD0nRFV3/FVn8FVn+ElTuBAgUCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKm1IB+4MA5ncB7XsB024BvmIA73oA53QA6HMA6HQA5nIA5XEA7XQAMRcCCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCCVyE1z/E1X7E1f/E1b+FFf/E1f9Elj/Ci2GEE/oFVn+E1f+ElT7EVn/CCRrCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKHQ4C43UB7HkB6XcB53YB73kAfT4B0moB6nQC5nEB6HIA6XEA5G4A83QArFEBCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKAgQODUjlEVP+EVL8EVL+EVP+EVL8EVX/DUTXAgcVDUDDElf/EFH7Dk77DU/+CzzGCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKazYC+34B5nMC6XQA63UB5nICJhICfz4B+XoA5HAA6HAA524A5mwA5GoA8G8APRsCCAgKCAgKCAgKCAgKCAgKCAgKCAgKBh9mDlP/Dk37D0//D1D/D0//Dk37DlL/ByFtCAgKAwgaDEjnDU39Ckf8B0P+BkP6BAsnCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKtVkB9XgA5nIA5nIA9nkAUScCCAgKJxIC5W4A6G4A5mwA52sA5moA4mgA8W4BokkBCAgKCAgKCAgKCAgKCAgKCAgKCAgKCTvKDU/+DUz8DUz/DUz/DUv9DEv/C0TtAwUTCAgKCAgKBRZNCEf/Az78ADf6ADb/AhdsCAgKCAgKCAgKCAgKCAgKCAgKCAgKIA8C5W8A63AA5G0B+HcAlkgBCAgKCAgKCAgKoEsB9HEA5GkA5moA5WkA42cA42YA4WMAIQ4CCAgKCAgKCAgKCAgKCAgKAw0wCkn9DEn+DEn+DEn+DEn+C0f6CUr/BiueCAgKCAgKCAgKCAgKAiiuADj/ACz3CCr/ERquCAgKCAgKCAgKCAgKCAgKCAgKCAgKUicC+XUB5GoB7W8B4WkBFwoCCAgKCAgKCAgKSCAC8m8A42gA5GgA42YA4mQB32EB9GkAbC0BCAgKCAgKCAgKCAgKCAgKBCB5CEn/CUX7CUb/CEX/CEX/BkL9BEP/AxBACAgKCAgKCAgKCAgKAgUbACfsDh/9KRD9NAXlOAF8YQCEhw9gnSs5qC8SpDoBhjcCtVEB83AA5WkB9nEAYy0BCAgKCAgKCAgKCAgKCAgKyVoA6mkA4mQB42MB5GMA4mEA7mUArkgBCAgKCAgKCAgKCAgKCAgKBDC6BkX/BkL7BkL/BED+Az/8AT/+ATDSCAgKCAgKCAgKCAgKCAgKAQYnDRLTKAb9OwD0UAD0ewHqogC7wRN21TJH5TwS7lUA92QB82gA6mcA6mgB62kBVSUCCAgKCAgKCAgKCAgKCAgKdDEB9WoB4mEB5mMA5GAA4V4A418A2FgBFwgCCAgKCAgKCAgKCAgKAjjmA0D/Aj79AT3/ATv/ADj7ADn/ARNgCAgKCAgKCAgKCAgKAgx6Ewz4KgH8NwDySADvYADkhADDoQCZvAxhzyY+2zIP3ksA41gB6F8A7GQA62UA6WUA9msAq0gBFgkCCAgKCAgKCAgKGAkC21wA6GIA418A4l0A4V0A4FsA7F4APhcCCAgKCAgKCAgKAggmADr9ADv/ADr+ADf/ADX7ADT/ASfRCAgKCAgKCAgKCAgKBwmNGAb/KAD0MwDvQgDsUwDmbwDSjwC1qACLvwBf0xU93yoQ40QA5lMB6lsA618A62EB62IA6GEA+2kAzFQBGgoCCAgKCAgKCAgKcS0B9GQA3lsA5F0A41sA3VcA710BYiUBCAgKCAgKCAgKAgw6ADn/ADb9ADX+ADP+ADH7AC7/Ago8CAgKCAgKCAgKCARqGgP/JADuLwDrPgDoTQDjYADUewC/kwClqQCAvwBb0wM94xgS5TsA5ksB6FUA6lsA6l4A6l8A6mAA4lwB9WQBuUoBCAgKCAgKCAgKCAgKv00A72EA4FkA4lgA3VUB8VsAfC4BCAgKCAgKCAgKAg1DADb+ADL8ADH+AC/6ADH/ARR6CAgKCAgKCAgKBAElGgH0IQDxKwDoOgDkRwDfWADWawDDggCwlgCZqgB3vgBY0QA/5gMZ6C4A6EQA6E4A6VUA6lgA6VoA6FsA6F0A4lsA+WMAcCsBCAgKCAgKCAgKLBEC4lgA5VcC3lQB3lQA8VsAhjEBCAgKCAgKCAgKAgs8ADH/AC/6Aiz8Ai7/ARiSCAgKCAgKCAgKCAgKEgGiIAH+JQDkNADiQgDcUQDVYwDHdgC0iQCjmwCKrQBxvgBZ0AFD4wAk6hwB6DwA6UYA6U4A6VIA6VYA6FcA6VgA6FgA6VkA3FMAFgcCCAgKCAgKCAgKQxgC5VYA6FgA2VIA8FkAfS0BCAgKCAgKCAgKAgUcASv7Ay3/Ayn+ARN8CAgKCAgKCAgKCAgKBgAlHgHvIgHpLQDeOwDYSgDSWgDIbAC4fgCojgCYnwCBsABuvwBazwBF4AAt6ggK6S8A6T0A6UYA6UwA6lAA6lIA51MB5FMA41MA91oAbScBCAgKCAgKCAgKCAgKOxUC0EwA7FYA9FcAWh8BCAgKCAgKCAgKCAgKAhmiAh/DAQk7CAgKCAgKCAgKCAgKCAgKEAB6IQL8JgDfOADmRgDdUgDIYQC6cwCthAChkgCQowB8sgBswABazgBH3AAy6AAY7BoA6jQA6j0A6kUA5kkB5kwA71EB9lQA5U8B61MAvUMBCAgKCAgKCAgKCAgKCAgKFgcCjjEBvUABFQYCCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKGQG8IgL2DwBQGABTOQCiWwDEcAC8egCmhgCYlgCJpwB5tABrwABZzQBJ2gA15AAm6wUN6yYA6DQA5j0A8UcA9kwAz0EBeScBNBEC0EYA7lAAKg0CCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKBgAgHgLgJAHnCAAnCAgKCAgKFwAsSgBxfwCglACbmgCCpwB1tgBpwgBbzABJ2gA54QAr5gAY6RIB8y0A9zgAwDMAWxoBCAgKCAgKCAgKwT0A/VEAYB0BCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCQA6IQLqKwDgDgA7CAgKCAgKCAgKCAgKGQAeXwBdoAB/tgB5vQBquQBTzgBKzgA33QAp8gAg+wUIyB0AVxECCAgKCAgKCAgKCAgKCAgKyzsB/UsAiigBCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKEgF9JQDmMgDcIAByCAgKCAgKCAgKCAgKCAgKCAgKJQAbfwBQgABHhwA43ABPuwA1fQAXwwAcYwAHCAgKCAgKCAgKCAgKCAgKCAgKLgwC6UEA7EIAxjUACAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKDQFZIgLrKQDTNADMQgDAEAAkCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKqwBLzwBM3wA8RwASCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKoSYB8T8A3zoA80AAoCYBCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKBwApHwPiJADaLQDOOQDESgDBUAClHQAxCAgKCAgKCAgKCAgKNQAjXgA4mgBRyQBdxgBK1wA81QAvggAZYQAODgADCAgKCAgKCAgKFQIClRoB8TcA4jcA5jgA4DcA9jwAahcBCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKFgKiIgLnJwDNMQDKQADBTAC2XQCzawCrWwB6SABTTwBMegBirwB6vgB2xwBszQBf2gBR5ABB6gA29AAu9QAjzgAWjQALewQDlhAB1x8C8y4B5DAA5TMA5TQA4jQA4zYA2jEAGQQCCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAAyIgP4JQDpLQDeOADNRAC9UACyXQCqawCifwCljgChmgCXpACHpwB3sQBsmABQegA3bgAmeQAhnAAj0gAo5QAk7AAb+wAR/QoB+hkA7h4B4yQC4ykB4y4A6jQA8jYA8TYA/zoAgRcBCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKAwARAwAPBwAnDQFcEgBqHQCIMgCoRwC8WgC9YwCubQCheQCbgwCTjgCLmgCArwB5PQAlCAgKCAgKCAgKCAgKCAgKCAgKugAf7wAg5gAX6AIK6QwA6RUA7RwB9iAC7ygB0CoAoyABehcBYhIBPgkCDwECEQECCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKAwU0CgBTDQBgEgGFFwCWFwB3FwBdGABKIABQNQBuVgCTcgCjfQCdhgCUkQCMnACBrAB5hABOHAAOCAgKCAgKCAgKCAgKZgAU3QAm6QAi6gAb7AAR7QIG8gkB3RIAoxIBbQ0CWQoCZQwCfxECmRcBmxcCZAgCUQcCNQUCDwACCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKDQBRKAD0LADfNgDcQwDMSgCvRgCIQgBtVAB2cwCPhwCUkgCLngCBpgB2vABytgBeUAAkCAgKIgAJpgAm7wAw5gAq5gAl6QAf7AAX5wAMwAAFnAMCrQoB2BUB+B4B/yYB/SgA/y0AqhsBCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKIACyJQC1KACeMQCTPgCSUACZYQCcagCSdQCPiACSkgCLnQCBqAB4qwBqugBl1wBkKgAToQAr9AA+1gAv4gAs5QAp5gAj6wAe4gEX1wAR4AAH1wYAwxAAthYAuRgAwBsB3CIARwoCCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKBQAaCAAnEABPEwBVFwBOIABVKwBeNwBkSABvYgCFfgCYiACRkQCKnQCCpgB3uwB0vgBnsQBUKQAShgAl2QA77AA35QAw4QAr5AAm5gAh6wAe0QAWpgARjgANfgAHcQEEYwMDXQYCYgYBMwICHQECCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKBgE1DABSDgBbDwBWDQBEJQCePQDTRgC7VAC3YACvagCldQCdfQCWhgCRkACKnACCrwB9dABHJAASCAgKCAgKCAgKEQAEVAATzAAt6wAw4AAo5QAk5QAf6gAb8QAX9wAT+wEK9wMD/w8A7RIAWgUBUQMBWQMBTQQBLwMCCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKKwCJRwC/TwCsWAChZQCdcQCZfACXhQCRkACLngCDQwAvJAAVawA7ngBPtQBStABGmAAvTwAWIwAJrQAl7QAu4AAm4wAk5QAe5wAY5QAV5QEQ9gML3AYCPgMCCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKIgBXTACnYACxZwChcACXewCVhACRkgCOWABKYABCuAB1xABxwwBlxgBdzABY3ABK6wBCuAAuXAAVxQAo5gAq4gAm4gAi5QAc9AAY9gASqgAJIAACCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCwAVMwBdXgCUdwCkfQCagwCRggCCgwBurwCDqwBxsABpuABjwABcwwBYygBM0QA+5AE82AAyuwAp4gAt4QAo8AAn6gAhtAATSwAGCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCwAPMQBDaQCDiQCbiwCLmACFngB6qQBzsQBsuABlvgBexABZyQBT0gBE1gE72wE23gAy5gAw5gArkAAYOQAJCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKTABXigCOnACLoAB9pgBzrQBrtABlugBfwABZxQBUzABG1AE94AE76QA3vwAoQAAMCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKHgAfYwBamQB6sQB9ugB1vQBswgBlyQBf0QBb2gBR3QBCvQEzZgAYCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKFgASRAAwbgBGjABPmgBPnQBKkQBAcQAsPgATCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgKCAgK";
    var LOGO_LAYER = "Proximity Logo";             // only used to clean up layers made by older versions

    // base64 -> binary string (one char per byte). We do NOT use File.decode: it decodes UTF-8
    // and chokes on raw PNG bytes such as 0x89.
    var B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    function b64ToBin(str) {
        var out = [], i = 0, a, b, c, d;
        while (i < str.length) {
            a = B64.indexOf(str.charAt(i++)); b = B64.indexOf(str.charAt(i++));
            c = B64.indexOf(str.charAt(i++)); d = B64.indexOf(str.charAt(i++));
            if (a < 0 || b < 0) break;
            out.push(String.fromCharCode(((a << 2) | (b >> 4)) & 255));
            if (c >= 0) out.push(String.fromCharCode((((b & 15) << 4) | (c >> 2)) & 255));
            if (d >= 0) out.push(String.fromCharCode((((c & 3) << 6) | d) & 255));
        }
        return out.join("");
    }

    // Writes an embedded PNG to  <user data>/Bunnys FrameLab/<name>  (only if missing / changed).
    // Needs  Preferences > Scripting & Expressions > "Allow Scripts to Write Files and Access Network".
    function writeDataFile(name, b64) {
        try {
            var dir = new Folder(Folder.userData.fsName + "/Bunnys FrameLab");
            if (!dir.exists) dir.create();
            var f = new File(dir.fsName + "/" + name);
            var data = b64ToBin(b64);
            if (!f.exists || f.length !== data.length) {
                f.encoding = "BINARY";
                if (!f.open("w")) return null;
                f.write(data);
                f.close();
            }
            return (f.exists && f.length === data.length) ? f : null;
        } catch (e) { return null; }
    }

    // Guaranteed fallback: paint the logo from raw pixels with plain rectangles (needs no files, no image support)
    var PIXELS = null;
    function drawLogoPixels(g, x0, y0) {
        if (!PIXELS) PIXELS = b64ToBin(HEADER_RGB);
        var n = 48, cache = {}, i, j, o, r, gg, b, k;
        for (j = 0; j < n; j++) {
            for (i = 0; i < n; i++) {
                o = (j * n + i) * 3;
                r = PIXELS.charCodeAt(o); gg = PIXELS.charCodeAt(o + 1); b = PIXELS.charCodeAt(o + 2);
                if (r < 22 && gg < 22 && b < 22) continue;             // backdrop
                k = (r >> 3) + "," + (gg >> 3) + "," + (b >> 3);
                if (!cache[k]) cache[k] = g.newBrush(g.BrushType.SOLID_COLOR, [r / 255, gg / 255, b / 255, 1]);
                g.newPath(); g.rectPath(x0 + i, y0 + j, 1, 1); g.fillPath(cache[k]);
            }
        }
    }

    // ---------------------------------------------------------- header
    function mkHeader(parent) {
        var bar = parent.add("button", undefined, "");
        bar.alignment = ["fill", "top"];
        bar.minimumSize = [0, 3]; bar.maximumSize = [10000, 3]; bar.preferredSize = [300, 3];
        bar.onDraw = function () { try { fillGrad(this.graphics, 0, 0, this.size[0], this.size[1], 1, 6); } catch (e) {} };

        var row = parent.add("group");
        row.orientation = "row"; row.alignment = ["fill", "top"]; row.alignChildren = ["left", "center"];
        row.margins = [10, 4, 0, 4]; row.spacing = 8;
        setBg(row, C.black);

        // native image control from the written file; if that is not possible the pixel painter below takes over
        var hasLogo = false, lf = writeDataFile("bunnys_header_logo.png", HEADER_PNG);
        if (lf) { try { row.add("image", undefined, lf); hasLogo = true; } catch (e1) {} }

        var t = row.add("button", undefined, "");
        t.alignment = ["fill", "center"];
        t.minimumSize = [0, 50]; t.maximumSize = [10000, 50]; t.preferredSize = [300, 50];
        t.onDraw = function () {
            try {
                var g = this.graphics, w = this.size[0], hh = this.size[1], x = 4;
                fillRect(g, 0, 0, w, hh, C.black);
                if (!hasLogo) {                       // no file access: paint the real logo from raw pixels
                    drawLogoPixels(g, 0, 1);
                    x = 56;
                }
                drawTxt(g, "BUNNYS PROXIMITY", x, 8, C.text, F_TITLE);
                drawTxt(g, "PROXIMITY ANIMATION SUITE", x, 32, C.muted, F_TINY);
                var v = "v" + APP.version, vw = textW(g, v, F_TINY);
                drawTxt(g, v, w - vw - 12, 18, C.muted, F_TINY);
            } catch (e) {}
        };

        var ln = parent.add("button", undefined, "");
        ln.alignment = ["fill", "top"];
        ln.minimumSize = [0, 1]; ln.maximumSize = [10000, 1]; ln.preferredSize = [300, 1];
        ln.onDraw = function () { try { fillRect(this.graphics, 0, 0, this.size[0], this.size[1], C.line); } catch (e) {} };
        return row;
    }

    // ---------------------------------------------------------- buttons
    function drawBtn() {
        try {
            var g = this.graphics, w = this.size[0], h = this.size[1];
            var k = this._kind, on = this._on, hov = this._hover, label = this._text;
            if (k === "primary") {
                fillGrad(g, 0, 0, w, h, hov ? 1 : 0.92, 3);
                if (hov) strokeRect(g, 0, 0, w, h, C.text, 0.6, 1);
                drawTxtC(g, label, w / 2, (h - 12) / 2, C.text, F_BOLD);
            } else if (k === "chip") {
                fillRect(g, 0, 0, w, h, on ? C.card2 : C.card);
                if (on) { fillGrad(g, 0, h - 2, w, 2, 1, 3); }
                strokeRect(g, 0, 0, w, h, hov ? C.orange : C.line, 1, 1);
                drawTxtC(g, label, w / 2, (h - 11) / 2, on ? C.text : C.soft, F_TINY);
            } else if (k === "link") {
                drawTxt(g, label, 0, (h - 11) / 2, hov ? C.orange : C.muted, F_SMALL);
            } else if (k === "danger") {
                fillRect(g, 0, 0, w, h, C.card);
                strokeRect(g, 0, 0, w, h, hov ? C.red : C.line, 1, 1);
                drawTxtC(g, label, w / 2, (h - 12) / 2, hov ? C.red : C.muted, F_BOLD);
            } else { // ghost
                fillRect(g, 0, 0, w, h, hov ? C.card2 : C.card);
                strokeRect(g, 0, 0, w, h, hov ? C.blue : C.line, 1, 1);
                drawTxtC(g, label, w / 2, (h - 12) / 2, C.text, F_BOLD);
            }
        } catch (e) {}
    }

    function mkBtn(parent, text, w, h, kind, onClick) {
        var b = parent.add("button", undefined, "");
        b._text = text; b._kind = kind; b._on = false; b._hover = false;
        b.preferredSize = [w > 0 ? w : 60, h];
        b.minimumSize = [w > 0 ? Math.min(w, 40) : 20, h];
        b.maximumSize = [10000, h];
        if (w <= 0) b.alignment = ["fill", "center"];
        b.onDraw = drawBtn;
        b.onClick = function () { try { if (onClick) onClick(this); } catch (e) { alert(e.message); } };
        try {
            b.addEventListener("mouseover", function () { b._hover = true; redraw(b); });
            b.addEventListener("mouseout", function () { b._hover = false; redraw(b); });
        } catch (e) {}
        return b;
    }

    // ---------------------------------------------------------- section title
    function mkSection(parent, text) {
        var row = parent.add("group");
        row.orientation = "row"; row.alignChildren = ["left", "center"]; row.alignment = ["fill", "top"]; row.spacing = 8;
        row.margins = [0, 4, 0, 2];
        var t = row.add("statictext", undefined, text);
        setFg(t, C.orange, F_BOLD);
        var ln = row.add("button", undefined, "");
        ln.alignment = ["fill", "center"]; ln.preferredSize = [100, 2]; ln.minimumSize = [10, 2]; ln.maximumSize = [10000, 2];
        ln.onDraw = function () { try { fillGrad(this.graphics, 0, 0, this.size[0], this.size[1], 0.55, 4); } catch (e) {} };
        return row;
    }

    // ---------------------------------------------------------- slider
    function mkSlider(parent, label, min, max, val, decimals, onCommit) {
        var row = parent.add("group");
        row.orientation = "row"; row.alignChildren = ["left", "center"]; row.alignment = ["fill", "top"]; row.spacing = 6;
        var lb = row.add("statictext", undefined, label);
        lb.preferredSize = [58, 18]; setFg(lb, C.muted, F_SMALL);
        var sl = row.add("button", undefined, "");
        sl.alignment = ["fill", "center"]; sl.preferredSize = [110, 20]; sl.minimumSize = [50, 20]; sl.maximumSize = [10000, 20];
        var ed = row.add("edittext", undefined, "");
        ed.preferredSize = [48, 20];
        var o = { min: min, max: max, value: val, el: sl, ed: ed };
        var dragging = false, lastMove = 0;

        function fmt(v) { return decimals ? v.toFixed(decimals) : String(Math.round(v)); }
        function norm(v) { return (v - min) / (max - min); }
        function clampV(v) {
            if (v < min) v = min; if (v > max) v = max;
            if (decimals) { var m = Math.pow(10, decimals); v = Math.round(v * m) / m; } else { v = Math.round(v); }
            return v;
        }
        function setVal(v) { o.value = clampV(v); ed.text = fmt(o.value); redraw(sl); }
        o.set = function (v) { setVal(v); };
        ed.text = fmt(val);

        sl.onDraw = function () {
            try {
                var g = this.graphics, w = this.size[0], h = this.size[1];
                var pad = 8, tw = w - pad * 2, cy = h / 2, t = norm(o.value);
                fillRect(g, pad, cy - 2, tw, 4, C.card2);
                if (t > 0) fillGrad(g, pad, cy - 2, Math.max(1, tw * t), 4, 1, 3);
                var tx = pad + tw * t;
                g.newPath(); g.ellipsePath(tx - 7, cy - 7, 14, 14);
                g.fillPath(g.newBrush(g.BrushType.SOLID_COLOR, col(C.black)));
                g.newPath(); g.ellipsePath(tx - 7, cy - 7, 14, 14);
                g.strokePath(g.newPen(g.PenType.SOLID_COLOR, col(grad(t)), 2));
            } catch (e) {}
        };
        function fromX(x) {
            var pad = 8, tw = Math.max(1, sl.size[0] - pad * 2);
            return min + (max - min) * Math.min(1, Math.max(0, (x - pad) / tw));
        }
        try {
            sl.addEventListener("mousedown", function (e) { dragging = true; setVal(fromX(e.clientX)); });
            sl.addEventListener("mousemove", function (e) {
                if (!dragging) return;
                var now = new Date().getTime();
                if (now - lastMove < 30) return;               // ~30 fps is plenty; keeps the drag light
                lastMove = now;
                setVal(fromX(e.clientX));
            });
            sl.addEventListener("mouseup", function (e) {
                if (!dragging) return;
                dragging = false;
                try { setVal(fromX(e.clientX)); } catch (x) {}  // land exactly where the mouse was released
                if (onCommit) onCommit(o.value);
            });
            sl.addEventListener("mouseout", function () { if (dragging) { dragging = false; if (onCommit) onCommit(o.value); } });
        } catch (e) {}
        ed.onChange = function () {
            var v = parseFloat(ed.text);
            if (isNaN(v)) v = o.value;
            setVal(v);
            if (onCommit) onCommit(o.value);
        };
        return o;
    }

    // ---------------------------------------------------------- preset tiles
    function drawGlyph(g, id, cx, cy, rgba) {
        var h = 11, i, a;
        var pen = g.newPen(g.PenType.SOLID_COLOR, rgba, 1.6);
        var br = g.newBrush(g.BrushType.SOLID_COLOR, rgba);
        function ring(x, y, r) { g.newPath(); g.ellipsePath(x - r, y - r, r * 2, r * 2); g.strokePath(pen); }
        function dot(x, y, r) { g.newPath(); g.ellipsePath(x - r, y - r, r * 2, r * 2); g.fillPath(br); }
        function ln(x1, y1, x2, y2) { g.newPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.strokePath(pen); }
        function poly(p, close) {
            g.newPath(); g.moveTo(p[0][0], p[0][1]);
            for (var j = 1; j < p.length; j++) g.lineTo(p[j][0], p[j][1]);
            if (close) g.lineTo(p[0][0], p[0][1]);
            g.strokePath(pen);
        }
        switch (id) {
            case "magnify": ring(cx - h * 0.95, cy, h * 0.26); ring(cx, cy, h * 0.58); ring(cx + h * 0.95, cy, h * 0.26); break;
            case "popin": dot(cx, cy, h * 0.24); ring(cx, cy, h * 0.78); break;
            case "stretch": g.newPath(); g.ellipsePath(cx - h, cy - h * 0.45, h * 2, h * 0.9); g.strokePath(pen); break;
            case "repel":
                dot(cx, cy, h * 0.2);
                for (i = 0; i < 4; i++) { a = Math.PI / 4 + i * Math.PI / 2; ln(cx + Math.cos(a) * h * 0.5, cy + Math.sin(a) * h * 0.5, cx + Math.cos(a) * h, cy + Math.sin(a) * h); }
                break;
            case "attract":
                dot(cx, cy, h * 0.26);
                for (i = 0; i < 4; i++) { a = Math.PI / 4 + i * Math.PI / 2; dot(cx + Math.cos(a) * h * 0.95, cy + Math.sin(a) * h * 0.95, h * 0.13); ln(cx + Math.cos(a) * h * 0.8, cy + Math.sin(a) * h * 0.8, cx + Math.cos(a) * h * 0.38, cy + Math.sin(a) * h * 0.38); }
                break;
            case "orbit":
                g.newPath(); g.ellipsePath(cx - h, cy - h * 0.55, h * 2, h * 1.1); g.strokePath(pen);
                dot(cx, cy, h * 0.2); dot(cx + h * 0.77, cy - h * 0.35, h * 0.2);
                break;
            case "wave":
                var pts = [];
                for (i = 0; i <= 12; i++) pts.push([cx - h + i * (2 * h / 12), cy + Math.sin(i / 12 * Math.PI * 3) * h * 0.45]);
                poly(pts, false);
                break;
            case "shake":
                poly([[cx - h, cy], [cx - h * 0.6, cy - h * 0.5], [cx - h * 0.2, cy + h * 0.5], [cx + h * 0.2, cy - h * 0.5], [cx + h * 0.6, cy + h * 0.5], [cx + h, cy]], false);
                break;
            case "fade": ring(cx, cy, h * 0.82); dot(cx, cy, h * 0.42); break;
            case "spin":
                var ap = [];
                for (i = 0; i <= 10; i++) { a = (0.4 + i * 0.5) ; ap.push([cx + Math.cos(a) * h * 0.8, cy + Math.sin(a) * h * 0.8]); }
                poly(ap, false);
                var e1 = ap[ap.length - 1];
                ln(e1[0], e1[1], e1[0] + 4, e1[1] + 1); ln(e1[0], e1[1], e1[0] + 1, e1[1] - 4);
                break;
            case "look": poly([[cx - h * 0.8, cy + h * 0.75], [cx + h * 0.95, cy], [cx - h * 0.8, cy - h * 0.75]], true); dot(cx - h * 0.25, cy, h * 0.15); break;
            case "tilt": poly([[cx - h * 0.9, cy + h * 0.7], [cx - h * 0.6, cy - h * 0.7], [cx + h * 0.9, cy - h * 0.35], [cx + h * 0.7, cy + h * 0.95]], true); break;
            case "tint": dot(cx, cy, h * 0.82); break;
            case "focus": ring(cx, cy, h * 0.3); ring(cx, cy, h * 0.62); ring(cx, cy, h * 0.94); break;
            case "glow":
                dot(cx, cy, h * 0.34);
                for (i = 0; i < 8; i++) { a = i * Math.PI / 4; ln(cx + Math.cos(a) * h * 0.62, cy + Math.sin(a) * h * 0.62, cx + Math.cos(a) * h * 0.98, cy + Math.sin(a) * h * 0.98); }
                break;
        }
    }

    function drawTile() {
        try {
            var g = this.graphics, w = this.size[0], h = this.size[1];
            var P = this._preset, on = !!SEL[P.id], hov = this._hover;
            fillRect(g, 0, 0, w, h, C.card);
            if (on) {
                fillGrad(g, 0, 0, w, h, 1, 3);
            } else {
                strokeRect(g, 0, 0, w, h, hov ? C.orange : C.line, 1, 1);
            }
            drawGlyph(g, P.id, w / 2, h * 0.4, on ? col(C.text) : col(hov ? C.orange : C.soft));
            drawTxtC(g, P.name, w / 2, h - 17, on ? C.text : (hov ? C.text : C.muted), F_TILE);
        } catch (e) {}
    }

    function snapshotSel() {
        var o = {};
        for (var i = 0; i < PRESETS.length; i++) o[PRESETS[i].id] = !!SEL[PRESETS[i].id];
        return o;
    }

    // repaint only the tiles whose state actually changed
    function redrawChanged(before) {
        var i;
        for (i = 0; i < UI.tiles.length; i++) {
            var id = UI.tiles[i]._preset.id;
            if (before[id] !== !!SEL[id]) redraw(UI.tiles[i]);
        }
        updateLookChips();
    }

    function redrawTiles() {
        for (var i = 0; i < UI.tiles.length; i++) redraw(UI.tiles[i]);
        updateLookChips();
    }

    // a Look chip lights up while its exact combination is selected
    function updateLookChips() {
        if (!UI.chips) return;
        for (var c = 0; c < UI.chips.length; c++) {
            var L = UI.chips[c]._look, on = true, count = 0, i;
            for (i = 0; i < PRESETS.length; i++) { if (SEL[PRESETS[i].id]) count++; }
            if (count !== L.ids.length) on = false;
            for (i = 0; on && i < L.ids.length; i++) { if (!SEL[L.ids[i]]) on = false; }
            if (UI.chips[c]._on !== on) { UI.chips[c]._on = on; redraw(UI.chips[c]); }
        }
    }

    function toggleTile(P) {
        var before = snapshotSel();
        if (SEL[P.id]) { SEL[P.id] = false; }
        else {
            for (var i = 0; i < PRESETS.length; i++) { if (PRESETS[i].grp === P.grp) SEL[PRESETS[i].id] = false; }
            SEL[P.id] = true;
        }
        redrawChanged(before);
    }

    function applyLook(L) {
        var before = snapshotSel(), i;
        for (i = 0; i < PRESETS.length; i++) SEL[PRESETS[i].id] = false;
        for (i = 0; i < L.ids.length; i++) SEL[L.ids[i]] = true;
        redrawChanged(before);
    }

    function buildTiles(container, cols) {
        while (container.children.length) container.remove(container.children[0]);
        UI.tiles = [];
        var row = null;
        for (var i = 0; i < PRESETS.length; i++) {
            if (i % cols === 0) {
                row = container.add("group");
                row.orientation = "row"; row.spacing = 6; row.alignment = ["fill", "top"]; row.alignChildren = ["fill", "top"];
            }
            (function (P) {
                var t = row.add("button", undefined, "");
                t._preset = P; t._hover = false;
                t.preferredSize = [62, 58]; t.minimumSize = [44, 56]; t.maximumSize = [200, 64];
                t.helpTip = P.name + ": " + P.tip;
                t.onDraw = drawTile;
                t.onClick = function () { toggleTile(P); };
                try {
                    t.addEventListener("mouseover", function () { t._hover = true; redraw(t); });
                    t.addEventListener("mouseout", function () { t._hover = false; redraw(t); });
                } catch (e) {}
                UI.tiles.push(t);
            })(PRESETS[i]);
        }
    }

    // =========================================================================
    //  BUILD PANEL
    // =========================================================================
    function buildUI(host) {
        loadSettings();
        var win = (host instanceof Panel) ? host : new Window("palette", APP.name + "  |  Bunnys FrameLab", undefined, { resizeable: true });
        UI.win = win;
        win.orientation = "column"; win.alignChildren = ["fill", "top"]; win.margins = 0; win.spacing = 0;
        setBg(win, C.black);

        mkHeader(win);

        var body = win.add("group");
        body.orientation = "row"; body.alignChildren = ["fill", "top"]; body.alignment = ["fill", "fill"];
        body.margins = [12, 10, 12, 8]; body.spacing = 14;

        // ---------------- left: controller
        var left = body.add("group");
        left.orientation = "column"; left.alignChildren = ["fill", "top"]; left.spacing = 5;
        left.preferredSize = [270, -1]; left.minimumSize = [230, 0];

        mkSection(left, "CONTROLLER");
        UI.status = left.add("statictext", undefined, "Open a comp");
        UI.status.alignment = ["fill", "top"]; UI.status.preferredSize = [230, 16];
        setFg(UI.status, C.orange, F_SMALL);

        var br = left.add("group");
        br.orientation = "row"; br.spacing = 5; br.alignment = ["fill", "top"]; br.alignChildren = ["fill", "center"];
        mkBtn(br, "Create", 0, 24, "ghost", doCreateController);
        mkBtn(br, "Use Selected", 0, 24, "ghost", doUseSelected);
        mkBtn(br, "Select", 0, 24, "ghost", doSelectController);

        UI.sRadius = mkSlider(left, "Radius", 20, 2000, S.radius, 0, function (v) { S.radius = v; doUpdateController("radius"); });
        UI.sStr = mkSlider(left, "Strength", 0, 200, S.strength, 0, function (v) { S.strength = v; doUpdateController("strength"); });

        var fr = left.add("group");
        fr.orientation = "row"; fr.spacing = 6; fr.alignment = ["fill", "top"]; fr.alignChildren = ["left", "center"];
        var fl = fr.add("statictext", undefined, "Falloff"); fl.preferredSize = [58, 18]; setFg(fl, C.muted, F_SMALL);
        var dd = fr.add("dropdownlist", undefined, ["Linear", "Smooth", "Sharp", "Soft", "Smoother"]);
        dd.selection = S.falloff - 1; dd.preferredSize = [78, 22];
        dd.onChange = function () { S.falloff = this.selection.index + 1; doUpdateController("falloff"); };
        dd.helpTip = "Smoother = the softest edge, no visible kink where the radius ends";
        var inv = fr.add("checkbox", undefined, "Invert");
        setFg(inv, C.text, F_SMALL);
        inv.value = S.invert;
        inv.onClick = function () { S.invert = this.value; doUpdateController("invert"); };

        mkSection(left, "CONTROLLER MOTION");
        var mr = left.add("group");
        mr.orientation = "row"; mr.spacing = 5; mr.alignment = ["fill", "top"]; mr.alignChildren = ["fill", "center"];
        var md = mr.add("dropdownlist", undefined, ["Roam", "Wiggle", "Sweep", "Circle", "Manual"]);
        md.selection = S.motion; md.preferredSize = [130, 22];
        md.helpTip = "Roam = the controller glides a figure-8 across the whole comp. Manual = you drag / keyframe it yourself.";
        md.onChange = function () { S.motion = this.selection.index; doMotion(true); };
        mkBtn(mr, "Apply", 60, 24, "ghost", function () { doMotion(false); });
        UI.sSpeed = mkSlider(left, "Speed", 0.1, 5, S.mSpeed, 1, function (v) { S.mSpeed = v; saveSettings(); });
        UI.sSize = mkSlider(left, "Size", 20, 1000, S.mSize, 0, function (v) { S.mSize = v; saveSettings(); });
        UI.sSize.el.helpTip = "Wiggle / Sweep / Circle size in pixels. Roam fits the comp by itself.";
        UI.sSmooth = mkSlider(left, "Smooth", 0, 1, S.smooth, 2, function (v) { S.smooth = v; saveSettings(); });
        UI.sSmooth.el.helpTip = "Seconds of smoothing for a hand-keyframed controller path (Manual mode, then press Apply). 0 = off.";

        // ---------------- right: presets
        var right = body.add("group");
        right.orientation = "column"; right.alignChildren = ["fill", "top"]; right.alignment = ["fill", "fill"]; right.spacing = 6;

        mkSection(right, "TRENDING LOOKS");
        var chips = right.add("group");
        chips.orientation = "row"; chips.spacing = 5; chips.alignment = ["fill", "top"]; chips.alignChildren = ["fill", "center"];
        UI.chips = [];
        for (var i = 0; i < LOOKS.length; i++) {
            (function (L) {
                var cb = mkBtn(chips, L.name, 0, 22, "chip", function () { applyLook(L); });
                cb._look = L; UI.chips.push(cb);
            })(LOOKS[i]);
        }

        mkSection(right, "ANIMATION PRESETS");
        UI.tileBox = right.add("group");
        UI.tileBox.orientation = "column"; UI.tileBox.spacing = 6; UI.tileBox.alignment = ["fill", "top"]; UI.tileBox.alignChildren = ["fill", "top"];
        UI.cols = 8;
        buildTiles(UI.tileBox, UI.cols);

        UI.sInt = mkSlider(right, "Intensity", 10, 300, S.intensity, 0, function (v) { S.intensity = v; saveSettings(); });

        var ab = right.add("group");
        ab.orientation = "row"; ab.spacing = 8; ab.alignment = ["fill", "top"]; ab.alignChildren = ["fill", "center"];
        mkBtn(ab, "APPLY TO SELECTED LAYERS", 0, 32, "primary", doApply);
        mkBtn(ab, "REMOVE", 90, 32, "danger", doClear);

        // ---------------- footer
        var foot = win.add("group");
        foot.orientation = "row"; foot.alignment = ["fill", "bottom"]; foot.alignChildren = ["left", "center"];
        foot.margins = [12, 4, 12, 8]; foot.spacing = 12;
        var cr = foot.add("statictext", undefined, "created by Bunnys FrameLab");
        setFg(cr, C.muted, F_SMALL);
        mkBtn(foot, "instagram.com/bunnysframelab", 170, 16, "link", function () { openUrl(APP.insta); });
        mkBtn(foot, "framelabmedia.odoo.com", 130, 16, "link", function () { openUrl(APP.site); });

        // ---------------- responsive layout
        function relayout() {
            var w = 0;
            try { w = win.size ? win.size[0] : 0; } catch (e) {}
            if (!w) return;
            var cols = (w >= 860) ? 8 : (w >= 640 ? 5 : 4);
            var stacked = (w < 560);
            var changed = false;
            if (cols !== UI.cols) { UI.cols = cols; buildTiles(UI.tileBox, cols); changed = true; }
            var want = stacked ? "column" : "row";
            if (body.orientation !== want) { body.orientation = want; changed = true; }
            if (changed) { try { win.layout.layout(true); } catch (e2) {} }
        }
        win.onResizing = win.onResize = function () { relayout(); try { this.layout.resize(); } catch (e) {} };

        // keep the status line honest: refresh whenever the panel is touched / focused
        win.onActivate = function () { refreshStatus(); };
        try { win.addEventListener("mouseover", function () { refreshStatus(); }); } catch (eh) {}

        refreshStatus(true);
        win.layout.layout(true);
        win.minimumSize = [330, 360];
        return win;
    }

    // ------------------------------------------------------------- launch
    try {
        var w = buildUI(thisObj);
        if (w instanceof Window) {
            w.preferredSize = [880, -1];            // natural height, full width: no blank gap, nothing cut off
            w.layout.layout(true); w.layout.resize();
            w.center(); w.show();
        }
        else { w.layout.layout(true); }
    } catch (err) {
        alert(APP.name + " could not start:\n" + err.message + (err.line ? "\n(line " + err.line + ")" : ""));
    }

})(this);
