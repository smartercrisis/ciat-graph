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

  function validateSchema(data, schema, path = "", errs = []) {
    if (!schema || typeof schema !== "object" || errs.length > 40) return errs;
    if (schema.type) {
      const types = Array.isArray(schema.type) ? schema.type : [schema.type];
      if (!types.some(t => checkType(data, t))) {
        errs.push(`${path || "root"}: expected ${types.join("|")}, got ${Array.isArray(data) ? "array" : typeof data}`);
        return errs;
      }
    }
    if (data === null || data === undefined) return errs;
    if (schema.enum && !schema.enum.includes(data)) {
      errs.push(`${path}: value "${data}" not in allowed enum`);
    }
    if (schema.minimum !== undefined && typeof data === "number" && data < schema.minimum) {
      errs.push(`${path}: ${data} below minimum ${schema.minimum}`);
    }
    if (schema.maximum !== undefined && typeof data === "number" && data > schema.maximum) {
      errs.push(`${path}: ${data} above maximum ${schema.maximum}`);
    }
    if (schema.minItems !== undefined && Array.isArray(data) && data.length < schema.minItems) {
      errs.push(`${path}: array must have at least ${schema.minItems} item(s)`);
    }
    if (schema.required && data && typeof data === "object") {
      schema.required.forEach(k => {
        if (!(k in data)) errs.push(`${path}.${k}: missing required field`);
      });
    }
    if (schema.properties && data && typeof data === "object") {
      for (const k in schema.properties) {
        if (k in data) validateSchema(data[k], schema.properties[k], `${path}.${k}`, errs);
      }
    }
    if (schema.items && Array.isArray(data)) {
      data.forEach((it, i) => validateSchema(it, schema.items, `${path}[${i}]`, errs));
    }
    return errs;
  }

  function semanticChecks(data) {
    const errors = [];
    const warnings = [];
    const meta = data.graph_metadata || {};
    if (meta.version !== "v28") {
      warnings.push(`graph_metadata.version is "${meta.version || ""}" — expected "v28".`);
    }
    const turns = Array.isArray(data.turns) ? data.turns : [];
    const turnIdx = new Map();
    turns.forEach((t, i) => {
      const idx = t && t.turn_index;
      if (!Number.isInteger(idx) || idx < 1) {
        errors.push(`turns[${i}].turn_index must be a positive integer.`);
      } else if (turnIdx.has(idx)) {
        errors.push(`turns[${i}].turn_index ${idx} is duplicated.`);
      } else {
        turnIdx.set(idx, t);
      }
    });

    turns.forEach((t, i) => {
      if (!t || typeof t !== "object") return;
      const p = `turns[${i}]`;
      if (t.resolved_at_turn !== null && t.resolved_at_turn !== undefined) {
        if (!turnIdx.has(t.resolved_at_turn)) {
          errors.push(`${p}.resolved_at_turn points to missing turn ${t.resolved_at_turn}.`);
        }
      }
      if (typeof t.words === "number" && t.words < 0) errors.push(`${p}.words must be >= 0.`);
      if (typeof t.est_tokens === "number" && t.est_tokens < 0) errors.push(`${p}.est_tokens must be >= 0.`);

      const rawDrift = (Number(t.drift_score) >= 0.35) ||
        t.status === "failed" || t.status === "blocked" ||
        t.gate_verdict === "HOLD" || t.gate_verdict === "BLOCK";
      const hasDriftProse = !!(t.drift_reason || t.expected_context || t.actual_context || t.recovery_action);
      if (rawDrift) {
        const missing = [];
        if (!t.drift_type) missing.push("drift_type");
        if (!t.severity) missing.push("severity");
        if (!t.drift_reason) missing.push("drift_reason");
        if (!t.recovery_action) missing.push("recovery_action");
        if (missing.length) warnings.push(`${p}: drifted turn missing ${missing.join(", ")}.`);
      } else if (hasDriftProse) {
        warnings.push(`${p}: has drift prose but no drift flag; it will be treated as drifted.`);
      }
      if (t.review && t.review.disposition && !["pending","confirmed","false_positive","needs_follow_up","escalated","resolved"].includes(t.review.disposition)) {
        errors.push(`${p}.review.disposition "${t.review.disposition}" is not allowed.`);
      }
    });

    const nodeIds = new Set((Array.isArray(data.inner_nodes) ? data.inner_nodes : []).map(n => n && n.node_id).filter(Boolean));
    const isValidEndpoint = id => {
      if (typeof id !== "string") return false;
      if (id.startsWith("turn_")) {
        const n = Number(id.slice(5));
        return turnIdx.has(n);
      }
      return nodeIds.has(id);
    };
    (Array.isArray(data.chords) ? data.chords : []).forEach((c, i) => {
      if (!isValidEndpoint(c.source_id)) errors.push(`chords[${i}].source_id "${c.source_id}" does not reference a turn or inner node.`);
      if (!isValidEndpoint(c.target_id)) errors.push(`chords[${i}].target_id "${c.target_id}" does not reference a turn or inner node.`);
    });

    (Array.isArray(data.outer_annotations) ? data.outer_annotations : []).forEach((a, i) => {
      if (a.turn_index !== null && a.turn_index !== undefined && !turnIdx.has(a.turn_index)) {
        errors.push(`outer_annotations[${i}].turn_index ${a.turn_index} does not reference an existing turn.`);
      }
      if (a.label && String(a.label).length > 80) {
        warnings.push(`outer_annotations[${i}].label is longer than 80 characters.`);
      }
    });

    return { errors, warnings };
  }

  function validateGraph(raw, schema) {
    const active = schema || CIAT.schema.getActive();
    const errors = validateSchema(raw, active, "", []);
    const sem = semanticChecks(raw && typeof raw === "object" ? raw : {});
    return {
      errors: [...new Set([...errors, ...sem.errors])],
      warnings: [...new Set(sem.warnings)]
    };
  }

  CIAT.schema = {
    EMBEDDED_SCHEMA,
    repoSchema: null,
    getActive() { return this.repoSchema || EMBEDDED_SCHEMA; },
    validateGraph
  };
})();
