(function () {
  const CIAT = window.CIAT || (window.CIAT = {});
  const NS = "http://www.w3.org/2000/svg";
  const BASE_VIEW = { x: -350, y: -350, w: 1700, h: 1700 };
  const INSPECTOR_DEFAULT = "Tap any turn node, inner node, or outer label on the graph to inspect its summary, alignment status, and review fields.";

  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } }
  function lsRemove(k) { try { localStorage.removeItem(k); } catch (e) {} }

  function setStatus(msg) {
    const el = document.getElementById("statusTxt");
    if (el) el.textContent = msg;
  }
  function setErr(msg) {
    const box = document.getElementById("errBox");
    if (!box) return;
    box.textContent = msg || "";
    if (msg) box.classList.add("show"); else box.classList.remove("show");
  }
  function setWarn(msg) {
    const box = document.getElementById("warnBox");
    if (!box) return;
    if (msg) { box.textContent = msg; box.classList.add("show"); }
    else { box.textContent = ""; box.classList.remove("show"); }
  }
  function renderValidation(errors = [], warnings = []) {
    const list = document.getElementById("validationList");
    if (!list) return;
    list.innerHTML = "";
    const items = [
      ...errors.map(e => ({ type: "error", text: "ERROR: " + e })),
      ...warnings.map(w => ({ type: "warning", text: "WARNING: " + w }))
    ];
    if (!items.length) {
      list.appendChild(createEl("div", "validation-item", "Schema validation passed with no warnings."));
      return;
    }
    items.slice(0, 30).forEach(it => {
      list.appendChild(createEl("div", `validation-item ${it.type}`, it.text));
    });
    if (items.length > 30) {
      list.appendChild(createEl("div", "validation-item warning", `+${items.length - 30} more issues…`));
    }
  }
  function showWarnings(list) {
    const uniq = [...new Set((list || []).filter(Boolean))];
    if (!uniq.length) { setWarn(""); return; }
    const shown = uniq.slice(0, 6);
    const extra = uniq.length - shown.length;
    setWarn("⚠ " + shown.join("\n⚠ ") + (extra > 0 ? `\n⚠ +${extra} more` : ""));
  }

  function createEl(tag, className, textContent = null) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (textContent !== null) el.textContent = textContent;
    return el;
  }
  function mkSvg(tag, attrs) {
    const n = document.createElementNS(NS, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    return n;
  }
  function polar(cx, cy, r, deg) {
    const rad = (deg - 90) * Math.PI / 180;
    return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
  }
  function countWords(text) {
    const s = String(text || "").trim();
    if (!s) return 0;
    return s.split(/\s+/).filter(Boolean).length;
  }
  function truncate(s, max) {
    const str = String(s || "");
    if (str.length <= max) return str;
    return str.slice(0, Math.max(0, max - 1)) + "…";
  }
  function clamp01(n) {
    const x = Number(n);
    if (!isFinite(x)) return 0;
    return Math.min(1, Math.max(0, x));
  }
  function fmtNum(n) {
    const x = Number(n) || 0;
    if (x >= 10000) return (x / 1000).toFixed(1) + "k";
    return String(x);
  }
  function mdCell(v) {
    return String(v ?? "").replace(/\|/g, "\\|").replace(/\r?\n/g, " ");
  }

  async function copyText(text) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (e) {}
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(ta);
      return ok;
    } catch (e) { return false; }
  }

  function downloadBlob(data, type, filename) {
    const blob = (data instanceof Blob) ? data : new Blob([data], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  CIAT.utils = {
    NS, BASE_VIEW, INSPECTOR_DEFAULT,
    lsGet, lsSet, lsRemove,
    setStatus, setErr, setWarn, renderValidation, showWarnings,
    createEl, mkSvg, polar, countWords, truncate, clamp01, fmtNum, mdCell,
    copyText, downloadBlob
  };
  window.setStatus = setStatus;
  window.setErr = setErr;
  window.setWarn = setWarn;
  window.showWarnings = showWarnings;
})();
