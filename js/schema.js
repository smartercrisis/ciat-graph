(function () {
  const CIAT = window.CIAT || (window.CIAT = {});

  const EMBEDDED_SCHEMA = {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "title": "CIAT Thread Graph v28",
    "type": "object",
    "required": ["graph_metadata", "summary_metrics", "turns", "inner_nodes", "chords", "outer_annotations"],
    "properties": {
      "graph_metadata": {
        "type": "object",
        "required": ["title", "thread_id", "version", "generated_at"]
      },
      "summary_metrics": { "type": "object" },
      "turns": { "type": "array", "minItems": 1 },
      "inner_nodes": { "type": "array" },
      "chords": { "type": "array" },
      "outer_annotations": { "type": "array" }
    }
  };

  const ALLOWED_DISPOSITIONS = [
    "pending",
    "confirmed",
    "false_positive",
    "needs_follow_up",
    "escalated",
    "resolved"
  ];

  function checkType(val, t) {
    if (t === "object") return val !== null && typeof val === "object" && !Array.isArray(val);
    if (t === "array") return Array.isArray(val);
    if (t === "string") return typeof val === "string";
    if (t === "number") return typeof val === "number" && isFinite(val);
    if (t === "integer") return Number.isInteger(val);
    if (t === "boolean") return typeof val === "boolean";
    if (t === "null") return val === null;
    return true;
  }

  function validateSchema(data, schema, path = "", warns = []) {
    if (!schema || typeof schema !== "object" || warns.length > 60) return warns;
    if (schema.type) {
      const types = Array.isArray(schema.type) ? schema.type : [schema.type];
      if (!types.some(t => checkType(data, t))) {
        warns.push(`${path || "root"}: expected ${types.join("|")}, got ${Array.isArray(data) ? "array" : typeof data} — using fallback.`);
        return warns;
      }
    }
    if (data === null || data === undefined) return warns;
    if (schema.enum && !schema.enum.includes(data)) {
      warns.push(`${path}: value "${data}" not in allowed enum — normalized.`);
    }
    if (schema.minimum !== undefined && typeof data === "number" && data < schema.minimum) {
      warns.push(`${path}: ${data} below minimum ${schema.minimum} — clamped.`);
    }
    if (schema.maximum !== undefined && typeof data === "number" && data > schema.maximum) {
      warns.push(`${path}: ${data} above maximum ${schema.maximum} — clamped.`);
    }
    if (schema.minItems !== undefined && Array.isArray(data) && data.length < schema.minItems) {
      warns.push(`${path}: array has fewer than ${schema.minItems} item(s) — rendering partial view.`);
    }
    if (schema.required && data && typeof data === "object") {
      schema.required.forEach(k => {
        if (!(k in data)) warns.push(`${path}.${k}: missing field — defaulted.`);
      });
    }
    if (schema.properties && data && typeof data === "object") {
      for (const k in schema.properties) {
        if (k in data) validateSchema(data[k], schema.properties[k], `${path}.${k}`, warns);
      }
    }
    if (schema.items && Array.isArray(data)) {
      data.forEach((it, i) => validateSchema(it, schema.items, `${path}[${i}]`, warns));
    }
    return warns;
  }

  function semanticChecks(data) {
    const warnings = [];
    const safe = (data && typeof data === "object" && !Array.isArray(data)) ? data : {};
    const meta = safe.graph_metadata || {};
    if (meta.version && meta.version !== "v28") {
      warnings.push(`graph_metadata.version is "${meta.version}" — expected "v28".`);
    }

    const turns = Array.isArray(safe.turns) ? safe.turns : [];
    const turnIdx = new Map();
    turns.forEach((t, i) => {
      const idx = t && t.turn_index;
      if (Number.isInteger(idx) && idx >= 1) {
        if (turnIdx.has(idx)) warnings.push(`turns[${i}].turn_index ${idx} is duplicated — kept both.`);
        else turnIdx.set(idx, t);
      } else {
        warnings.push(`turns[${i}].turn_index missing/non-integer — will auto-number.`);
      }
    });

    turns.forEach((t, i) => {
      if (!t || typeof t !== "object") return;
      const p = `turns[${i}]`;
      if (t.resolved_at_turn !== null && t.resolved_at_turn !== undefined && !turnIdx.has(t.resolved_at_turn)) {
        warnings.push(`${p}.resolved_at_turn references missing turn ${t.resolved_at_turn}.`);
      }
      if (typeof t.words === "number" && t.words < 0) warnings.push(`${p}.words < 0 — will clamp.`);
      if (typeof t.est_tokens === "number" && t.est_tokens < 0) warnings.push(`${p}.est_tokens < 0 — will clamp.`);
      if (t.review && t.review.disposition && !ALLOWED_DISPOSITIONS.includes(t.review.disposition)) {
        warnings.push(`${p}.review.disposition "${t.review.disposition}" defaulted to pending.`);
      }
    });

    const nodeIds = new Set((Array.isArray(safe.inner_nodes) ? safe.inner_nodes : []).map(n => n && n.node_id).filter(Boolean));
    const isValidEndpoint = id => {
      if (typeof id !== "string") return false;
      if (id.startsWith("turn_")) return turnIdx.has(Number(id.slice(5)));
      return nodeIds.has(id);
    };
    (Array.isArray(safe.chords) ? safe.chords : []).forEach((c, i) => {
      if (!c || typeof c !== "object") return;
      if (!isValidEndpoint(c.source_id)) warnings.push(`chords[${i}].source_id "${c.source_id}" unmatched.`);
      if (!isValidEndpoint(c.target_id)) warnings.push(`chords[${i}].target_id "${c.target_id}" unmatched.`);
    });

    (Array.isArray(safe.outer_annotations) ? safe.outer_annotations : []).forEach((a, i) => {
      if (!a || typeof a !== "object") return;
      if (a.turn_index !== null && a.turn_index !== undefined && !turnIdx.has(a.turn_index)) {
        warnings.push(`outer_annotations[${i}].turn_index ${a.turn_index} unmatched.`);
      }
      if (a.label && String(a.label).length > 80) {
        warnings.push(`outer_annotations[${i}].label exceeds 80 chars.`);
      }
    });

    return warnings;
  }

  function validateGraph(raw, schema) {
    const active = schema || CIAT.schema.getActive();
    const schemaWarns = validateSchema(raw, active, "", []);
    const semWarns = semanticChecks(raw);
    return {
      errors: [],
      warnings: [...new Set([...schemaWarns, ...semWarns])]
    };
  }

  CIAT.schema = {
    EMBEDDED_SCHEMA,
    repoSchema: null,
    getActive() { return this.repoSchema || EMBEDDED_SCHEMA; },
    validateGraph
  };
})();
