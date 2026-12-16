(function () {
  const CIAT = window.CIAT || (window.CIAT = {});
  const U = CIAT.utils;

  function renderCompareSelectors() {
    const a = document.getElementById("compareA");
    const b = document.getElementById("compareB");
    if (!a || !b) return;
    const prevA = a.value, prevB = b.value;
    a.innerHTML = "";
    b.innerHTML = "";
    const optCur = U.createEl("option", "", "Current thread");
    optCur.value = "current";
    a.appendChild(optCur);
    const saved = (CIAT.state && CIAT.state.savedThreads) || [];
    if (!saved.length) {
      const o = U.createEl("option", "", "No saved threads");
      o.value = "";
      b.appendChild(o);
    }
    saved.forEach(s => {
      const oa = U.createEl("option", "", s.label);
      oa.value = s.id;
      a.appendChild(oa);
      const ob = U.createEl("option", "", s.label);
      ob.value = s.id;
      b.appendChild(ob);
    });
    if (prevA && [...a.options].some(o => o.value === prevA)) a.value = prevA;
    if (prevB && [...b.options].some(o => o.value === prevB)) b.value = prevB;
    else if (saved.length) b.value = saved[0].id;
  }

  function getCompareSource(val) {
    if (val === "current") {
      const S = CIAT.state;
      return S.currentData ? { label: "Current", data: S.currentData } : null;
    }
    const saved = (CIAT.state && CIAT.state.savedThreads) || [];
    const s = saved.find(x => x.id === val);
    if (!s) return null;
    return { label: s.label, data: s.data };
  }

  function runCompare() {
    const out = document.getElementById("compareOut");
    if (!out) return;
    out.innerHTML = "";
    const A = getCompareSource(document.getElementById("compareA").value);
    const B = getCompareSource(document.getElementById("compareB").value);
    if (!A || !B) {
      out.appendChild(U.createEl("div", "prompt-hint", "Choose two sources (save a thread first if needed)."));
      return;
    }
    const ma = CIAT.model.computeMetrics(A.data);
    const mb = CIAT.model.computeMetrics(B.data);

    const table = U.createEl("table", "data-table");
    table.appendChild(U.createEl("caption", "", `${A.label}  vs  ${B.label}`));
    const thead = U.createEl("thead", "");
    const hr = U.createEl("tr", "");
    ["Metric", "A", "B", "Δ (B − A)"].forEach(h => hr.appendChild(U.createEl("th", "", h)));
    thead.appendChild(hr);
    table.appendChild(thead);

    const tbody = U.createEl("tbody", "");
    const rows = [
      ["Turns", ma.turns, mb.turns],
      ["Words", ma.words, mb.words],
      ["Est. Tokens", ma.tokens, mb.tokens],
      ["Raw Drift %", ma.rawDriftRatio, mb.rawDriftRatio],
      ["Needs Review %", ma.unresolvedRatio, mb.unresolvedRatio],
      ["Review Coverage %", ma.reviewCoverage, mb.reviewCoverage],
      ["Confirmed %", ma.confirmedRate, mb.confirmedRate],
      ["False Positive %", ma.falsePositiveRate, mb.falsePositiveRate],
      ["Escalation %", ma.escalationRate, mb.escalationRate],
      ["Open Follow-ups", ma.openFollowUps, mb.openFollowUps],
      ["Success %", ma.successRatio, mb.successRatio]
    ];
    rows.forEach(r => {
      const tr = U.createEl("tr", "");
      tr.appendChild(U.createEl("td", "", r[0]));
      tr.appendChild(U.createEl("td", "", String(r[1])));
      tr.appendChild(U.createEl("td", "", String(r[2])));
      const d = Number(r[2]) - Number(r[1]);
      tr.appendChild(U.createEl("td", "", (d > 0 ? "+" : "") + d));
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);
    out.appendChild(table);

    const lists = U.createEl("div", "legend-grid");
    [A, B].forEach((src, idx) => {
      const m = idx === 0 ? ma : mb;
      const card = U.createEl("div", "legend-card");
      card.appendChild(U.createEl("strong", "", (idx === 0 ? "A: " : "B: ") + src.label));
      if (!m.needsReview.length) {
        card.appendChild(U.createEl("div", "", "No turns need review."));
      } else {
        m.needsReview.slice(0, 5).forEach(t => {
          card.appendChild(U.createEl("div", "", `#${t.turn_index} ${U.truncate(t.drift_type || "drift", 24)} — ${U.truncate(t.summary || "", 80)}`));
        });
      }
      lists.appendChild(card);
    });
    out.appendChild(lists);
  }

  CIAT.compare = { renderCompareSelectors, runCompare };
  window.runCompare = runCompare;
})();
