(function () {
  const CIAT = window.CIAT || (window.CIAT = {});
  const U = CIAT.utils;

  function resetInspectorDefault() {
    const heading = document.getElementById("inspectorHeading");
    const box = document.getElementById("inspectorBox");
    if (heading) heading.textContent = "Selected Node / Turn";
    if (box) box.textContent = U.INSPECTOR_DEFAULT;
  }

  function showInspector(title, buildFn) {
    const heading = document.getElementById("inspectorHeading");
    const box = document.getElementById("inspectorBox");
    if (heading) heading.textContent = title;
    if (box) {
      box.innerHTML = "";
      buildFn(box);
    }
  }

  function statusPillClass(status) {
    const s = String(status || "open").toLowerCase();
    if (["accepted", "accepted_by_default", "passed"].includes(s)) return "green";
    if (["rejected", "blocked"].includes(s)) return "red";
    if (["deferred", "reduced", "open"].includes(s)) return "blue";
    return "neutral";
  }

  function buildCorrectivePrompt(t) {
    return [
      "The previous assistant turn drifted from the thread context.",
      "",
      `Drift type: ${t.drift_type || "unspecified"}`,
      `Reason: ${t.drift_reason || "n/a"}`,
      `Expected: ${t.expected_context || "n/a"}`,
      `Actual: ${t.actual_context || "n/a"}`,
      "",
      `Please recover: ${t.recovery_action || "Return to the expected context."}`
    ].join("\n");
  }

  function isoToLocalInput(iso) {
    if (!iso) return "";
    const d = new Date(iso);
    if (isNaN(d.getTime())) return "";
    const pad = n => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }
  function localInputToIso(val) {
    if (!val) return "";
    const d = new Date(val);
    return isNaN(d.getTime()) ? "" : d.toISOString();
  }

  function inspectTurnPanel(t) {
    if (!t) return;
    const S = CIAT.state;
    const rawDrift = CIAT.model.isDriftedRaw(t);
    const needsReview = CIAT.model.isNeedsReview(t);
    const reviewedSuccess = CIAT.model.isReviewedSuccess(t);
    const disp = CIAT.model.dispositionOf(t);
    const review = t.review || CIAT.model.defaultReview();

    showInspector(`Turn #${t.turn_index} (${String(t.actor || "turn").toUpperCase()})`, box => {
      const badgeRow = U.createEl("div", "badge-row");
      const statusLabel = !rawDrift ? "ALIGNED" : (needsReview ? "NEEDS REVIEW" : "REVIEWED");
      badgeRow.appendChild(U.createEl("span", `pill ${needsReview ? "red" : (reviewedSuccess ? "green" : "neutral")}`, statusLabel));
      badgeRow.appendChild(U.createEl("span", "pill neutral", `Words: ${CIAT.model.turnWords(t)} | ~${CIAT.model.turnTokens(t)} tok`));
      badgeRow.appendChild(U.createEl("span", "pill neutral", `Drift: ${(Number(t.drift_score) || 0).toFixed(2)}`));
      if (rawDrift) {
        const sev = CIAT.model.effectiveSeverity(t);
        if (sev) badgeRow.appendChild(U.createEl("span", "pill neutral", `Severity: ${sev}`));
        if (t.drift_type) badgeRow.appendChild(U.createEl("span", "pill neutral", `Type: ${t.drift_type}`));
        if (t.resolved_at_turn) badgeRow.appendChild(U.createEl("span", "pill blue", `Recovery → turn #${t.resolved_at_turn}`));
      }
      badgeRow.appendChild(U.createEl("span", `pill ${CIAT.ui.dispositionPillClass(t)}`, CIAT.ui.dispositionLabel(t)));
      box.appendChild(badgeRow);

      box.appendChild(U.createEl("div", "", t.summary || "No summary provided."));

      if (t.excerpt) {
        const d = U.createEl("details", "");
        d.style.marginTop = "8px";
        const s = U.createEl("summary", "", "Excerpt");
        s.style.cursor = "pointer";
        s.style.fontSize = "12px";
        s.style.color = "var(--muted)";
        d.appendChild(s);
        const p = U.createEl("div", "", t.excerpt);
        p.style.marginTop = "6px";
        p.style.fontSize = "12px";
        p.style.color = "var(--muted)";
        p.style.whiteSpace = "pre-wrap";
        d.appendChild(p);
        box.appendChild(d);
      }

      if (Array.isArray(t.attachments) && t.attachments.length) {
        const arow = U.createEl("div", "chip-wrap");
        arow.style.marginTop = "8px";
        t.attachments.forEach(a => arow.appendChild(U.createEl("span", "chip", "📎 " + a)));
        box.appendChild(arow);
      }

      if (rawDrift || t.drift_reason || t.expected_context || t.actual_context || t.recovery_action) {
        const actionBox = U.createEl("div", "actionable-box");
        if (t.drift_reason) {
          const row = U.createEl("div", "actionable-row");
          row.appendChild(U.createEl("strong", "", "Reason"));
          row.appendChild(document.createTextNode(t.drift_reason));
          actionBox.appendChild(row);
        }
        if (t.expected_context) {
          const row = U.createEl("div", "actionable-row");
          row.appendChild(U.createEl("strong", "", "Expected"));
          row.appendChild(document.createTextNode(t.expected_context));
          actionBox.appendChild(row);
        }
        if (t.actual_context) {
          const row = U.createEl("div", "actionable-row");
          row.appendChild(U.createEl("strong", "", "Actual"));
          row.appendChild(document.createTextNode(t.actual_context));
          actionBox.appendChild(row);
        }
        if (t.recovery_action) {
          const row = U.createEl("div", "actionable-row");
          row.appendChild(U.createEl("strong", "", "Recovery"));
          row.appendChild(document.createTextNode(t.recovery_action));
          actionBox.appendChild(row);
        }
        const actionBtns = U.createEl("div", "btn-row");
        if (t.recovery_action) {
          const copyBtn = U.createEl("button", "small-btn", "📋 Copy Recovery Action");
          copyBtn.type = "button";
          copyBtn.onclick = async () => {
            const ok = await U.copyText(t.recovery_action);
            setStatus(ok ? "Recovery action copied" : "Copy failed");
          };
          actionBtns.appendChild(copyBtn);
          const fixBtn = U.createEl("button", "small-btn", "📋 Copy Corrective Prompt");
          fixBtn.type = "button";
          fixBtn.onclick = async () => {
            const ok = await U.copyText(buildCorrectivePrompt(t));
            setStatus(ok ? "Corrective prompt copied" : "Copy failed");
          };
          actionBtns.appendChild(fixBtn);
        }
        if (actionBtns.children.length) actionBox.appendChild(actionBtns);
        box.appendChild(actionBox);
      }

      /* Review form */
      const form = U.createEl("div", "review-form");
      form.appendChild(U.createEl("h3", "", "Review Decision"));
      const grid = U.createEl("div", "review-grid");

      const mkField = (label, inputEl) => {
        const row = U.createEl("label", "form-row");
        row.appendChild(U.createEl("span", "", label));
        row.appendChild(inputEl);
        return row;
      };

      const dispSel = U.createEl("select", "");
      [
        ["pending", "Pending / Needs review"],
        ["confirmed", "Confirmed drift"],
        ["false_positive", "False positive"],
        ["needs_follow_up", "Needs follow-up"],
        ["escalated", "Escalated"],
        ["resolved", "Resolved"]
      ].forEach(([v, l]) => {
        const o = U.createEl("option", "", l);
        o.value = v;
        dispSel.appendChild(o);
      });
      dispSel.value = disp;

      const reviewerIn = U.createEl("input", "");
      reviewerIn.type = "text";
      reviewerIn.value = review.reviewer || "";
      reviewerIn.placeholder = "Reviewer name";

      const ownerIn = U.createEl("input", "");
      ownerIn.type = "text";
      ownerIn.value = review.owner || "";
      ownerIn.placeholder = "Owner";

      const sevSel = U.createEl("select", "");
      [["", "—"], ["low", "Low"], ["medium", "Medium"], ["high", "High"], ["critical", "Critical"]].forEach(([v, l]) => {
        const o = U.createEl("option", "", l);
        o.value = v;
        sevSel.appendChild(o);
      });
      sevSel.value = review.severity || "";

      const reviewedAtIn = U.createEl("input", "");
      reviewedAtIn.type = "datetime-local";
      reviewedAtIn.value = isoToLocalInput(review.reviewed_at || "");

      grid.appendChild(mkField("Disposition", dispSel));
      grid.appendChild(mkField("Reviewer", reviewerIn));
      grid.appendChild(mkField("Owner", ownerIn));
      grid.appendChild(mkField("Review severity", sevSel));
      grid.appendChild(mkField("Reviewed at", reviewedAtIn));
      form.appendChild(grid);

      const followRow = U.createEl("label", "form-row");
      followRow.appendChild(U.createEl("span", "", "Follow-up action"));
      const followIn = U.createEl("textarea", "");
      followIn.value = review.follow_up_action || "";
      followIn.placeholder = "What should happen next?";
      followRow.appendChild(followIn);
      form.appendChild(followRow);

      const notesRow = U.createEl("label", "form-row");
      notesRow.appendChild(U.createEl("span", "", "Notes"));
      const notesIn = U.createEl("textarea", "");
      notesIn.value = review.notes || "";
      notesIn.placeholder = "Reviewer notes";
      notesRow.appendChild(notesIn);
      form.appendChild(notesRow);

      const actions = U.createEl("div", "review-actions");
      const saveBtn = U.createEl("button", "primary small-btn", "Save Review");
      saveBtn.type = "button";
      saveBtn.onclick = () => {
        const newDisp = dispSel.value;
        let reviewedIso = localInputToIso(reviewedAtIn.value);
        if (newDisp !== "pending" && !reviewedIso) reviewedIso = new Date().toISOString();
        if (newDisp === "pending") reviewedIso = "";
        const updated = {
          reviewer: reviewerIn.value.trim(),
          disposition: newDisp,
          owner: ownerIn.value.trim(),
          severity: sevSel.value,
          follow_up_action: followIn.value.trim(),
          reviewed_at: reviewedIso,
          notes: notesIn.value.trim()
        };
        const threadId = (S.currentData && S.currentData.graph_metadata && S.currentData.graph_metadata.thread_id) || null;
        if (threadId) CIAT.persistence.setReview(threadId, t.turn_index, updated);
        if (S.currentData) {
          const turn = (S.currentData.turns || []).find(x => x.turn_index === t.turn_index);
          if (turn) turn.review = updated;
          window.drawDashboard(S.currentData);
          const fresh = (S.currentData.turns || []).find(x => x.turn_index === t.turn_index) || { ...t, review: updated };
          inspectTurnPanel(fresh);
        }
        setStatus("Review saved");
      };
      actions.appendChild(saveBtn);

      const resetBtn = U.createEl("button", "small-btn", "Reset to Pending");
      resetBtn.type = "button";
      resetBtn.onclick = () => {
        const updated = CIAT.model.defaultReview();
        const threadId = (S.currentData && S.currentData.graph_metadata && S.currentData.graph_metadata.thread_id) || null;
        if (threadId) CIAT.persistence.setReview(threadId, t.turn_index, updated);
        if (S.currentData) {
          const turn = (S.currentData.turns || []).find(x => x.turn_index === t.turn_index);
          if (turn) turn.review = updated;
          window.drawDashboard(S.currentData);
          const fresh = (S.currentData.turns || []).find(x => x.turn_index === t.turn_index) || { ...t, review: updated };
          inspectTurnPanel(fresh);
        }
        setStatus("Review reset to pending");
      };
      actions.appendChild(resetBtn);

      if (t.recovery_action) {
        const fixBtn2 = U.createEl("button", "small-btn", "Copy Corrective Prompt");
        fixBtn2.type = "button";
        fixBtn2.onclick = async () => {
          const ok = await U.copyText(buildCorrectivePrompt(t));
          setStatus(ok ? "Corrective prompt copied" : "Copy failed");
        };
        actions.appendChild(fixBtn2);
      }

      form.appendChild(actions);
      box.appendChild(form);

      if (S.currentData && S.currentData.chords) {
        const conns = S.currentData.chords.filter(c =>
          c.source_id === `turn_${t.turn_index}` || c.target_id === `turn_${t.turn_index}`
        );
        if (conns.length > 0) {
          const evBox = U.createEl("div", "");
          evBox.style.marginTop = "12px";
          evBox.style.fontSize = "11px";
          evBox.style.color = "var(--muted)";
          evBox.appendChild(U.createEl("strong", "", "Connected Evidence: "));
          conns.forEach(c => {
            const other = c.source_id === `turn_${t.turn_index}` ? c.target_id : c.source_id;
            const node = (S.currentData.inner_nodes || []).find(n => n.node_id === other);
            evBox.appendChild(U.createEl("span", "chip", `↳ ${node ? node.label : other} (${c.relation})`));
          });
          box.appendChild(evBox);
        }
      }
    });
  }

  function inspectInnerNode(n) {
    const S = CIAT.state;
    showInspector(`Inner Node: ${n.label || n.node_id}`, box => {
      const row = U.createEl("div", "badge-row");
      row.appendChild(U.createEl("span", "pill gold", n.node_type || "node"));
      row.appendChild(U.createEl("span", "pill neutral", n.node_id));
      row.appendChild(U.createEl("span", "pill neutral", `calls: ${n.call_count || 0}`));
      box.appendChild(row);
      box.appendChild(U.createEl("div", "", n.label || ""));
      const conns = (S.currentData && S.currentData.chords ? S.currentData.chords : [])
        .filter(c => c.source_id === n.node_id || c.target_id === n.node_id);
      if (conns.length) {
        const wrap = U.createEl("div", "chip-wrap");
        wrap.style.marginTop = "8px";
        conns.forEach(c => {
          const other = c.source_id === n.node_id ? c.target_id : c.source_id;
          wrap.appendChild(U.createEl("span", "chip", `↳ ${other} (${c.relation})`));
        });
        box.appendChild(wrap);
      }
    });
    const panel = document.getElementById("inspectorPanel");
    if (panel) panel.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function inspectAnnotation(a, shouldScroll) {
    const S = CIAT.state;
    showInspector(`${String(a.category || "item").toUpperCase()}: ${a.label || ""}`, box => {
      const row = U.createEl("div", "badge-row");
      row.appendChild(U.createEl("span", `pill ${statusPillClass(a.status)}`, String(a.status || "open").toUpperCase()));
      row.appendChild(U.createEl("span", "pill neutral", `Turn #${a.turn_index ?? "?"}`));
      box.appendChild(row);
      box.appendChild(U.createEl("div", "", a.label || ""));
      const turn = (S.currentData && S.currentData.turns ? S.currentData.turns : []).find(t => t.turn_index === a.turn_index);
      if (turn) {
        const b = U.createEl("button", "primary small-btn", "Go to Turn #" + turn.turn_index);
        b.type = "button";
        b.style.marginTop = "8px";
        b.onclick = () => selectTurn(turn, { scroll: true });
        box.appendChild(b);
      }
    });
    if (shouldScroll) {
      const panel = document.getElementById("inspectorPanel");
      if (panel) panel.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  function selectTurn(t, opts = {}) {
    if (!t) return;
    const S = CIAT.state;
    S.selectedTurnIndex = t.turn_index;
    if (S.currentData) window.drawDashboard(S.currentData);
    inspectTurnPanel(t);
    if (opts.scroll) {
      const panel = document.getElementById("inspectorPanel");
      if (panel) panel.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  function resetSelection() {
    const S = CIAT.state;
    S.selectedTurnIndex = null;
    if (window.stopPlayback) window.stopPlayback();
    if (S.currentData) window.drawDashboard(S.currentData);
    resetInspectorDefault();
  }

  CIAT.inspector = {
    resetInspectorDefault,
    showInspector,
    statusPillClass,
    inspectTurnPanel,
    buildCorrectivePrompt,
    inspectInnerNode,
    inspectAnnotation,
    selectTurn,
    resetSelection
  };
  window.resetSelection = resetSelection;
})();
