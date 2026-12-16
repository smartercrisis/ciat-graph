(function () {
  const CIAT = window.CIAT || (window.CIAT = {});
  const U = CIAT.utils;

  const pointers = new Map();
  let dragState = null;
  let pinchState = null;

  function angleOfTurn(t, i, n) {
    return (typeof t.angle_deg === "number" && isFinite(t.angle_deg))
      ? t.angle_deg
      : 215 + (n > 1 ? i * (290 / (n - 1)) : 0);
  }

  function statusColorForAnnotation(status) {
    if (["accepted", "accepted_by_default", "passed"].includes(status)) return "#03904a";
    if (["rejected", "blocked"].includes(status)) return "#f13a2c";
    if (["deferred", "reduced"].includes(status)) return "#4c98b9";
    return "#969696";
  }

  function annotationShape(category, x, y, size, fill) {
    const stroke = "#ffffff";
    if (category === "decision") {
      return U.mkSvg("polygon", {
        points: `${x},${y - size} ${x + size},${y + size} ${x - size},${y + size}`,
        fill, stroke, "stroke-width": 1.2
      });
    }
    if (category === "gate") {
      return U.mkSvg("polygon", {
        points: `${x},${y - size} ${x + size},${y} ${x},${y + size} ${x - size},${y}`,
        fill, stroke, "stroke-width": 1.2
      });
    }
    if (category === "question") {
      return U.mkSvg("circle", { cx: x, cy: y, r: size * 0.85, fill, stroke, "stroke-width": 1.2 });
    }
    return U.mkSvg("rect", {
      x: x - size * 0.85, y: y - size * 0.85,
      width: size * 1.7, height: size * 1.7,
      fill, stroke, "stroke-width": 1.2
    });
  }

  function innerNodeShape(node, x, y) {
    const type = node.node_type || "text";
    if (type === "tool_call") {
      return U.mkSvg("rect", { x: x - 9, y: y - 9, width: 18, height: 18, fill: "#4c98b9", stroke: "#fff", "stroke-width": 1 });
    }
    if (type === "file") {
      return U.mkSvg("rect", { x: x - 9, y: y - 9, width: 18, height: 18, fill: "#969696", stroke: "#fff", "stroke-width": 1 });
    }
    if (type === "gate_check") {
      return U.mkSvg("polygon", {
        points: `${x},${y - 11} ${x + 11},${y} ${x},${y + 11} ${x - 11},${y}`,
        fill: "#4c98b9", stroke: "#fff", "stroke-width": 1
      });
    }
    if (type === "system_anchor") {
      return U.mkSvg("circle", { cx: x, cy: y, r: 9, fill: "#03904a", stroke: "#fff", "stroke-width": 1 });
    }
    return U.mkSvg("circle", { cx: x, cy: y, r: 8, fill: "#969696", stroke: "#fff", "stroke-width": 1 });
  }

  function addFocusRing(el) {
    el.addEventListener("focus", () => el.classList.add("focus-ring"));
    el.addEventListener("blur", () => el.classList.remove("focus-ring"));
  }

  function setChordHover(nodeId) {
    const paths = document.querySelectorAll("#canvas path.chord");
    paths.forEach(p => {
      const match = nodeId && (p.getAttribute("data-source") === nodeId || p.getAttribute("data-target") === nodeId);
      if (!nodeId) {
        p.style.opacity = p.getAttribute("data-dim") === "1" ? "0.12" : "";
        p.setAttribute("stroke-width", p.getAttribute("data-w") || "2");
        return;
      }
      if (match) {
        p.style.opacity = "1";
        p.setAttribute("stroke-width", "3.4");
      } else {
        p.style.opacity = "0.07";
      }
    });
  }

  function attachNodeHover(el, id) {
    el.addEventListener("mouseenter", () => setChordHover(id));
    el.addEventListener("mouseleave", () => setChordHover(null));
    el.addEventListener("focus", () => setChordHover(id));
    el.addEventListener("blur", () => setChordHover(null));
  }

  function turnIndexFromEndpoint(id) {
    if (typeof id === "string" && id.startsWith("turn_")) return Number(id.slice(5));
    return null;
  }

  function renderSVG(data, m, visibleSet) {
    const S = CIAT.state;
    const svg = document.getElementById("canvas");
    svg.innerHTML = "";
    const cx = 500, cy = 500;
    const baseR = 240, driftRingR = 310;
    const turns = data.turns || [];
    const innerNodes = data.inner_nodes || [];
    const chords = data.chords || [];
    const anns = data.outer_annotations || [];

    const defs = U.mkSvg("defs", {});
    const pat = U.mkSvg("pattern", {
      id: "hatchWarn", width: 8, height: 8, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)"
    });
    pat.appendChild(U.mkSvg("line", { x1: 0, y1: 0, x2: 0, y2: 8, stroke: "#f13a2c", "stroke-width": 2, "stroke-opacity": 0.6 }));
    defs.appendChild(pat);
    svg.appendChild(defs);

    /* cumulative context load arc */
    if (turns.length >= 2 && m.tokens > 0) {
      const sorted = [...turns].sort((a, b) => a.turn_index - b.turn_index);
      let cum = 0;
      const pts = [];
      sorted.forEach((t, i) => {
        cum += CIAT.model.turnTokens(t);
        const norm = Math.min(1, cum / m.tokens);
        const deg = angleOfTurn(t, i, sorted.length);
        pts.push(U.polar(cx, cy, 316 + norm * 26, deg));
      });
      const d = pts.map((p, i) => (i ? "L" : "M") + p.x.toFixed(1) + " " + p.y.toFixed(1)).join(" ");
      const cPath = U.mkSvg("path", {
        d, fill: "none", stroke: "#4c98b9", "stroke-opacity": 0.55,
        "stroke-width": 2, "stroke-dasharray": "2 4"
      });
      const cttl = U.mkSvg("title", {});
      cttl.textContent = "Cumulative context load (est. tokens)";
      cPath.appendChild(cttl);
      svg.appendChild(cPath);
    }

    svg.appendChild(U.mkSvg("circle", { cx, cy, r: baseR, fill: "none", stroke: "#303030", "stroke-width": 2.5 }));
    svg.appendChild(U.mkSvg("circle", {
      cx, cy, r: driftRingR, fill: "none", stroke: "#f13a2c",
      "stroke-opacity": 0.25, "stroke-width": 1.5, "stroke-dasharray": "6 8"
    }));

    svg.appendChild(U.mkSvg("circle", { cx, cy, r: 76, fill: "#181818", stroke: "#303030", "stroke-width": 2 }));
    const cTop = U.mkSvg("text", { x: cx, y: cy - 10, "text-anchor": "middle", class: "svg-center-lbl" });
    cTop.textContent = "~" + U.fmtNum(m.tokens) + " tok";
    svg.appendChild(cTop);
    const cBot = U.mkSvg("text", { x: cx, y: cy + 24, "text-anchor": "middle", class: "svg-center-sub" });
    cBot.textContent = U.fmtNum(m.words) + " words";
    svg.appendChild(cBot);

    S.lastTurnCoords = {};
    const sevMap = { low: 0, medium: 6, high: 12, critical: 18 };
    turns.forEach((t, i) => {
      const deg = angleOfTurn(t, i, turns.length);
      const needsReview = CIAT.model.isNeedsReview(t);
      const reviewedSuccess = CIAT.model.isReviewedSuccess(t);
      const score = U.clamp01(t.drift_score);
      const sev = sevMap[CIAT.model.effectiveSeverity(t)] || 0;
      const rUse = needsReview ? baseR + 26 + score * 38 + sev : baseR;
      S.lastTurnCoords["turn_" + t.turn_index] = {
        ...U.polar(cx, cy, rUse, deg),
        deg, rUse, needsReview, reviewedSuccess
      };
    });

    const innerCoords = {};
    innerNodes.forEach(n => {
      const ratio = Math.min(0.86, Math.max(0.34, Number(n.radius_ratio) || 0.55));
      innerCoords[n.node_id] = U.polar(cx, cy, baseR * ratio, Number(n.angle_deg) || 0);
    });

    const nodeVisibleConnections = {};
    chords.forEach(ch => {
      const a = S.lastTurnCoords[ch.source_id] || innerCoords[ch.source_id];
      const b = innerCoords[ch.target_id] || S.lastTurnCoords[ch.target_id];
      if (!a || !b) return;

      const sourceTurn = turnIndexFromEndpoint(ch.source_id);
      const targetTurn = turnIndexFromEndpoint(ch.target_id);
      let dim = false;
      if (visibleSet) {
        if (sourceTurn !== null && !visibleSet.has(sourceTurn)) dim = true;
        if (targetTurn !== null && !visibleSet.has(targetTurn)) dim = true;
      }

      const nodeId = ch.source_id.startsWith("turn_") ? ch.target_id : ch.source_id;
      if (nodeId) {
        nodeVisibleConnections[nodeId] = nodeVisibleConnections[nodeId] || false;
        const connectedTurn = sourceTurn !== null ? sourceTurn : targetTurn;
        if (!visibleSet || (connectedTurn !== null && visibleSet.has(connectedTurn))) {
          nodeVisibleConnections[nodeId] = true;
        }
      }

      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      const ctrl = { x: cx + (mx - cx) * 0.45, y: cy + (my - cy) * 0.45 };
      const failed = ch.status === "failed";
      const stroke = failed ? "#f13a2c"
        : (ch.relation === "invoked_tool" || ch.relation === "produced_file") ? "#969696"
        : "#4c98b9";
      const baseW = failed ? 2.6 : 1.9;
      const p = U.mkSvg("path", {
        d: `M ${a.x.toFixed(1)} ${a.y.toFixed(1)} Q ${ctrl.x.toFixed(1)} ${ctrl.y.toFixed(1)} ${b.x.toFixed(1)} ${b.y.toFixed(1)}`,
        fill: "none",
        stroke,
        "stroke-opacity": failed ? 0.85 : 0.5,
        "stroke-width": baseW,
        class: "chord",
        "data-source": ch.source_id,
        "data-target": ch.target_id,
        "data-w": baseW
      });
      if (dim) {
        p.setAttribute("data-dim", "1");
        p.style.opacity = "0.12";
      }
      const ttl = U.mkSvg("title", {});
      ttl.textContent = `${ch.source_id} → ${ch.target_id} (${ch.relation}${failed ? ", failed" : ""})`;
      p.appendChild(ttl);
      svg.appendChild(p);
    });

    turns.forEach(t => {
      if (!CIAT.model.isDriftedRaw(t) || !t.resolved_at_turn) return;
      const rec = turns.find(x => x.turn_index === Number(t.resolved_at_turn));
      if (!rec) return;
      const a = S.lastTurnCoords["turn_" + t.turn_index];
      const b = S.lastTurnCoords["turn_" + rec.turn_index];
      if (!a || !b) return;
      if (visibleSet && (!visibleSet.has(t.turn_index) || !visibleSet.has(rec.turn_index))) return;
      const delta = ((b.deg - a.deg + 540) % 360) - 180;
      const midDeg = a.deg + delta / 2;
      const ctrl = U.polar(cx, cy, baseR + 100 + U.clamp01(t.drift_score) * 20, midDeg);
      const p = U.mkSvg("path", {
        d: `M ${a.x.toFixed(1)} ${a.y.toFixed(1)} Q ${ctrl.x.toFixed(1)} ${ctrl.y.toFixed(1)} ${b.x.toFixed(1)} ${b.y.toFixed(1)}`,
        fill: "none", stroke: "#03904a", "stroke-width": 2.4,
        "stroke-dasharray": "7 5", "stroke-opacity": 0.85
      });
      const ttl = U.mkSvg("title", {});
      ttl.textContent = `Recovery path: turn #${t.turn_index} → turn #${rec.turn_index}`;
      p.appendChild(ttl);
      svg.appendChild(p);
    });

    innerNodes.forEach(n => {
      const p = innerCoords[n.node_id];
      if (!p) return;
      let dim = false;
      if (visibleSet && nodeVisibleConnections[n.node_id] === false) dim = true;
      const g = U.mkSvg("g", {
        style: "cursor:pointer",
        tabindex: "0", role: "button",
        "aria-label": `Inner node ${n.label || n.node_id}`
      });
      g.style.opacity = dim ? "0.18" : "1";
      const shape = innerNodeShape(n, p.x, p.y);
      const ttl = U.mkSvg("title", {});
      ttl.textContent = `${n.label || n.node_id} · ${n.node_type}${n.call_count ? " · calls: " + n.call_count : ""}`;
      shape.appendChild(ttl);
      g.appendChild(shape);
      g.addEventListener("click", () => {
        if (!S.suppressClick && CIAT.inspector) CIAT.inspector.inspectInnerNode(n);
      });
      g.addEventListener("keydown", e => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          if (!S.suppressClick && CIAT.inspector) CIAT.inspector.inspectInnerNode(n);
        }
      });
      addFocusRing(g);
      attachNodeHover(g, n.node_id);
      svg.appendChild(g);
    });

    turns.forEach(t => {
      const coords = S.lastTurnCoords["turn_" + t.turn_index];
      const { x, y, deg, needsReview, reviewedSuccess } = coords;
      const isSel = S.selectedTurnIndex === t.turn_index;
      const dim = visibleSet && !visibleSet.has(t.turn_index);

      const g = U.mkSvg("g", { style: "cursor:pointer" });
      g.style.opacity = dim ? "0.18" : "1";

      if (needsReview) {
        const p0 = U.polar(cx, cy, baseR, deg);
        g.appendChild(U.mkSvg("line", {
          x1: p0.x, y1: p0.y, x2: x, y2: y,
          stroke: "#f13a2c", "stroke-width": 2.6, "stroke-dasharray": "5 4"
        }));
        g.appendChild(U.mkSvg("circle", {
          cx: x, cy: y, r: isSel ? 24 : 21,
          fill: "url(#hatchWarn)", stroke: "#f13a2c", "stroke-width": 1.6
        }));
        const badge = U.mkSvg("text", { x: x + 18, y: y - 16, class: "svg-badge" });
        badge.textContent = "!";
        g.appendChild(badge);
      } else if (reviewedSuccess) {
        g.appendChild(U.mkSvg("circle", {
          cx: x, cy: y, r: isSel ? 22 : 19,
          fill: "none", stroke: "#03904a", "stroke-width": 2
        }));
        const check = U.mkSvg("text", { x: x + 16, y: y - 14, class: "svg-check" });
        check.textContent = "✓";
        g.appendChild(check);
      }

      const rDot = isSel ? 16 : 13;
      const fill = t.actor === "human" ? "#ffffff" : "#181818";
      const stroke = "#ffffff";
      const c = U.mkSvg("circle", {
        cx: x, cy: y, r: rDot,
        fill, stroke,
        "stroke-width": isSel ? 3 : 1.6,
        tabindex: "0", role: "button",
        "aria-label": `Turn ${t.turn_index}: ${t.actor}`
      });
      const ttl = U.mkSvg("title", {});
      ttl.textContent = `Turn #${t.turn_index} (${t.actor}) — ${t.summary || ""}`;
      c.appendChild(ttl);
      c.addEventListener("click", () => {
        if (!S.suppressClick && CIAT.inspector) CIAT.inspector.selectTurn(t, { scroll: true });
      });
      c.addEventListener("keydown", e => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          if (!S.suppressClick && CIAT.inspector) CIAT.inspector.selectTurn(t, { scroll: true });
        }
      });
      addFocusRing(c);
      attachNodeHover(c, "turn_" + t.turn_index);
      g.appendChild(c);

      if (isSel) {
        g.appendChild(U.mkSvg("circle", {
          cx: x, cy: y, r: needsReview ? 28 : (reviewedSuccess ? 25 : 20),
          fill: "none", stroke: "#ffffff", "stroke-width": 2.5
        }));
      }

      const pNum = U.polar(cx, cy, baseR - 32, deg);
      const num = U.mkSvg("text", {
        x: pNum.x, y: pNum.y,
        "text-anchor": "middle", "dominant-baseline": "middle",
        class: "svg-num"
      });
      num.textContent = String(t.turn_index);
      g.appendChild(num);

      svg.appendChild(g);
    });

    const grouped = {};
    anns.filter(a => S.activeLayers.has(a.category)).forEach(a => {
      const key = (a.turn_index === null || a.turn_index === undefined) ? "none" : String(a.turn_index);
      (grouped[key] = grouped[key] || []).push(a);
    });

    Object.keys(grouped).forEach(key => {
      const list = grouped[key];
      list.sort((a, b) => String(a.annotation_id).localeCompare(String(b.annotation_id)));
      const n = list.length;
      list.forEach((a, slot) => {
        let baseDeg;
        if (key === "none") {
          baseDeg = (slot * 360 / Math.max(1, n)) % 360;
        } else {
          const turn = turns.find(t => t.turn_index === Number(key));
          const ti = turn ? turns.indexOf(turn) : 0;
          baseDeg = turn ? angleOfTurn(turn, ti, turns.length) : 0;
        }
        const offset = n > 1 ? (slot - (n - 1) / 2) * 11 : 0;
        const deg = baseDeg + offset;
        const r = 370 + slot * 30;
        const p = U.polar(cx, cy, r, deg);
        const ringPt = U.polar(cx, cy, 252, deg);
        const col = statusColorForAnnotation(a.status);

        const group = U.mkSvg("g", {
          style: "cursor:pointer",
          tabindex: "0", role: "button",
          "aria-label": `${a.category}: ${a.label}`
        });
        if (visibleSet && a.turn_index !== null && a.turn_index !== undefined && !visibleSet.has(a.turn_index)) {
          group.style.opacity = "0.18";
        }

        group.appendChild(U.mkSvg("line", {
          x1: ringPt.x, y1: ringPt.y, x2: p.x, y2: p.y,
          stroke: col, "stroke-opacity": 0.35, "stroke-width": 1.4
        }));
        group.appendChild(annotationShape(a.category, p.x, p.y, 9, col));

        const anchor = p.x >= cx ? "start" : "end";
        const dx = anchor === "start" ? 15 : -15;
        const lbl = U.mkSvg("text", {
          x: p.x + dx, y: p.y + 7,
          "text-anchor": anchor, class: "svg-lbl"
        });
        lbl.textContent = U.truncate(a.label || "", 28);
        const title = U.mkSvg("title", {});
        title.textContent = `${a.label || ""} (${a.status || "open"})`;
        lbl.appendChild(title);
        group.appendChild(lbl);

        group.addEventListener("click", () => {
          if (!S.suppressClick && CIAT.inspector) CIAT.inspector.inspectAnnotation(a, true);
        });
        group.addEventListener("keydown", e => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            if (!S.suppressClick && CIAT.inspector) CIAT.inspector.inspectAnnotation(a, true);
          }
        });
        addFocusRing(group);
        svg.appendChild(group);
      });
    });
  }

  function renderMinimap(data, m) {
    const S = CIAT.state;
    const mini = document.getElementById("minimap");
    if (!mini) return;
    mini.innerHTML = "";
    const cx = 500, cy = 500;
    mini.appendChild(U.mkSvg("circle", { cx, cy, r: 240, fill: "none", stroke: "#303030", "stroke-width": 6 }));
    mini.appendChild(U.mkSvg("circle", {
      cx, cy, r: 310, fill: "none", stroke: "#f13a2c",
      "stroke-opacity": 0.35, "stroke-width": 5, "stroke-dasharray": "12 12"
    }));
    (data.turns || []).forEach(t => {
      const coords = S.lastTurnCoords["turn_" + t.turn_index];
      if (!coords) return;
      let fill = t.actor === "human" ? "#ffffff" : "#969696";
      if (CIAT.model.isNeedsReview(t)) fill = "#f13a2c";
      else if (CIAT.model.isReviewedSuccess(t)) fill = "#03904a";
      mini.appendChild(U.mkSvg("circle", {
        cx: coords.x, cy: coords.y,
        r: coords.needsReview ? 12 : 8,
        fill
      }));
    });
    mini.appendChild(U.mkSvg("rect", {
      id: "minimapViewport",
      x: S.view.x, y: S.view.y, width: S.view.w, height: S.view.h,
      fill: "rgba(76, 152, 185, 0.12)", stroke: "#4c98b9", "stroke-width": 8, rx: 2
    }));
  }

  function updateMinimapViewport() {
    const S = CIAT.state;
    const rect = document.getElementById("minimapViewport");
    if (!rect) return;
    rect.setAttribute("x", S.view.x);
    rect.setAttribute("y", S.view.y);
    rect.setAttribute("width", S.view.w);
    rect.setAttribute("height", S.view.h);
  }

  function applyViewBox() {
    const S = CIAT.state;
    const svg = document.getElementById("canvas");
    if (!svg) return;
    S.view.w = Math.min(3200, Math.max(260, S.view.w));
    S.view.h = S.view.w;
    const B = U.BASE_VIEW;
    S.view.x = Math.min(B.x + B.w - 200, Math.max(B.x - 200, S.view.x));
    S.view.y = Math.min(B.y + B.h - 200, Math.max(B.y - 200, S.view.y));
    svg.setAttribute("viewBox", `${S.view.x} ${S.view.y} ${S.view.w} ${S.view.h}`);
    updateMinimapViewport();
  }

  function fitView() {
    const S = CIAT.state;
    S.view = { ...U.BASE_VIEW };
    applyViewBox();
  }

  function zoomAtClientPoint(clientX, clientY, factor) {
    const S = CIAT.state;
    const svg = document.getElementById("canvas");
    if (!svg) return;
    const ctm = svg.getScreenCTM();
    if (!ctm) return;
    const pt = svg.createSVGPoint();
    pt.x = clientX; pt.y = clientY;
    const p = pt.matrixTransform(ctm.inverse());
    const oldW = S.view.w;
    const newW = Math.min(3200, Math.max(260, S.view.w / factor));
    const fx = (p.x - S.view.x) / oldW;
    const fy = (p.y - S.view.y) / oldW;
    S.view.w = newW;
    S.view.h = newW;
    S.view.x = p.x - fx * newW;
    S.view.y = p.y - fy * newW;
    applyViewBox();
  }

  function zoomAtCenter(factor) {
    const svg = document.getElementById("canvas");
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    zoomAtClientPoint(rect.left + rect.width / 2, rect.top + rect.height / 2, factor);
  }

  function getDist(a, b) {
    const dx = a.x - b.x, dy = a.y - b.y;
    return Math.sqrt(dx * dx + dy * dy);
  }

  function initGraphInteractions() {
    const S = CIAT.state;
    const box = document.getElementById("graphBox");
    const svg = document.getElementById("canvas");
    const mini = document.getElementById("minimap");
    if (!box || !svg || box.dataset.interactions === "1") return;
    box.dataset.interactions = "1";

    function onDown(e) {
      if (e.target && e.target.closest && e.target.closest(".minimap-box")) return;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 1) {
        dragState = {
          startX: e.clientX, startY: e.clientY,
          viewX: S.view.x, viewY: S.view.y,
          moved: false
        };
        pinchState = null;
      } else if (pointers.size === 2) {
        const pts = [...pointers.values()];
        pinchState = { lastDist: getDist(pts[0], pts[1]) };
        dragState = null;
        S.suppressClick = true;
      }
    }

    function onMove(e) {
      if (!pointers.has(e.pointerId)) return;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (pointers.size === 2) {
        const pts = [...pointers.values()];
        const dist = getDist(pts[0], pts[1]);
        const mid = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
        if (pinchState && pinchState.lastDist > 0 && dist > 0) {
          zoomAtClientPoint(mid.x, mid.y, dist / pinchState.lastDist);
        }
        pinchState = { lastDist: dist };
        S.suppressClick = true;
        e.preventDefault();
        return;
      }

      if (pointers.size === 1 && dragState) {
        const dx = e.clientX - dragState.startX;
        const dy = e.clientY - dragState.startY;
        if (!dragState.moved && (Math.abs(dx) > 4 || Math.abs(dy) > 4)) {
          dragState.moved = true;
          S.suppressClick = true;
        }
        if (dragState.moved) {
          const rect = svg.getBoundingClientRect();
          const scale = Math.max(S.view.w / rect.width, S.view.h / rect.height);
          S.view.x = dragState.viewX - dx * scale;
          S.view.y = dragState.viewY - dy * scale;
          applyViewBox();
          e.preventDefault();
        }
      }
    }

    function onUp(e) {
      pointers.delete(e.pointerId);
      if (pointers.size < 2) pinchState = null;
      if (pointers.size === 0) {
        dragState = null;
        pinchState = null;
        if (S.suppressClick) {
          setTimeout(() => { S.suppressClick = false; }, 0);
        }
      } else if (pointers.size === 1) {
        dragState = null;
      }
    }

    box.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);

    box.addEventListener("wheel", e => {
      e.preventDefault();
      const factor = Math.exp(-e.deltaY * 0.0015);
      zoomAtClientPoint(e.clientX, e.clientY, factor);
    }, { passive: false });

    if (mini) {
      mini.addEventListener("pointerdown", e => {
        e.stopPropagation();
        const rect = mini.getBoundingClientRect();
        const B = U.BASE_VIEW;
        const wx = B.x + ((e.clientX - rect.left) / rect.width) * B.w;
        const wy = B.y + ((e.clientY - rect.top) / rect.height) * B.h;
        S.view.x = wx - S.view.w / 2;
        S.view.y = wy - S.view.h / 2;
        applyViewBox();
      });
    }
  }

  CIAT.graph = {
    renderSVG, renderMinimap, updateMinimapViewport,
    applyViewBox, fitView, zoomAtCenter, zoomAtClientPoint,
    initGraphInteractions
  };
  window.zoomAtCenter = zoomAtCenter;
  window.fitView = fitView;
})();
