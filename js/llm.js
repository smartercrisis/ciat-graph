(function () {
  const CIAT = window.CIAT || (window.CIAT = {});
  const U = CIAT.utils;

  function onByokProviderChange() {
    const p = document.getElementById("byokProvider").value;
    const ep = document.getElementById("byokEndpoint");
    const model = document.getElementById("byokModel");
    if (p === "anthropic") {
      ep.value = "https://api.anthropic.com/v1/messages";
      model.value = "claude-sonnet-4-5";
    } else {
      ep.value = "https://api.openai.com/v1/chat/completions";
      model.value = "gpt-4o-mini";
    }
  }

  function syncByokState() {
    const S = CIAT.state;
    const enable = document.getElementById("byokEnable");
    const provider = document.getElementById("byokProvider");
    const endpoint = document.getElementById("byokEndpoint");
    const model = document.getElementById("byokModel");
    const key = document.getElementById("byokKey");
    const transcript = document.getElementById("byokTranscript");
    const runBtn = document.getElementById("byokRunBtn");
    const status = document.getElementById("byokStatus");
    if (!enable) return;
    const offline = !!(S.settings && S.settings.offline);
    if (offline) {
      enable.checked = false;
      enable.disabled = true;
      S.settings.byok = false;
      if (status) {
        status.textContent = "Offline mode is ON. Disable it in Report to use BYOK.";
        status.style.color = "var(--muted)";
      }
    } else {
      enable.disabled = false;
    }
    const on = !offline && enable.checked;
    S.settings.byok = on;
    [provider, endpoint, model, key, transcript, runBtn].forEach(el => {
      if (el) el.disabled = !on;
    });
  }

  async function runLLM() {
    const S = CIAT.state;
    const btn = document.getElementById("byokRunBtn");
    const status = document.getElementById("byokStatus");
    if (S.settings.offline) {
      status.textContent = "Blocked: offline mode is ON.";
      status.style.color = "var(--warning)";
      return;
    }
    if (!S.settings.byok) {
      status.textContent = "Blocked: enable the BYOK checkbox first.";
      status.style.color = "var(--warning)";
      return;
    }

    const provider = document.getElementById("byokProvider").value;
    const endpoint = document.getElementById("byokEndpoint").value.trim();
    const model = document.getElementById("byokModel").value.trim();
    const key = document.getElementById("byokKey").value.trim();
    const transcript = document.getElementById("byokTranscript").value;
    const prompt = (CIAT.prompt.getPromptText() || "") + "\n" + transcript;

    if (!endpoint || !model) {
      status.textContent = "Endpoint and model are required.";
      status.style.color = "var(--warning)";
      return;
    }
    if (provider === "anthropic" && !key) {
      status.textContent = "Anthropic requires an API key.";
      status.style.color = "var(--warning)";
      return;
    }

    btn.disabled = true;
    status.textContent = "Running extractor…";
    status.style.color = "var(--info)";

    try {
      let content = "";
      if (provider === "anthropic") {
        const res = await fetch(endpoint, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-api-key": key,
            "anthropic-version": "2023-06-01",
            "anthropic-dangerous-direct-browser-access": "true"
          },
          body: JSON.stringify({
            model,
            max_tokens: 8000,
            temperature: 0,
            messages: [{ role: "user", content: prompt }]
          })
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error?.message || data.message || `HTTP ${res.status}`);
        content = (data.content || []).filter(c => c.type === "text").map(c => c.text).join("");
      } else {
        const headers = { "Content-Type": "application/json" };
        if (key) headers.Authorization = `Bearer ${key}`;
        const res = await fetch(endpoint, {
          method: "POST",
          headers,
          body: JSON.stringify({
            model,
            temperature: 0,
            messages: [{ role: "user", content: prompt }]
          })
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error?.message || data.message || `HTTP ${res.status}`);
        content = data.choices?.[0]?.message?.content || "";
      }

      const parsed = CIAT.model.parseLoose(content);
      if (typeof window.renderRawObject === "function") {
        window.renderRawObject(parsed, "LLM extraction rendered");
      } else {
        throw new Error("renderRawObject is not available.");
      }
      status.textContent = "Extraction rendered.";
      status.style.color = "var(--success)";
    } catch (e) {
      status.textContent = "LLM error: " + e.message;
      status.style.color = "var(--warning)";
      setErr("LLM error: " + e.message);
    } finally {
      btn.disabled = false;
      syncByokState();
    }
  }

  function parseHeuristicTranscript(text) {
    const lines = String(text || "").split(/\r?\n/);
    const speakerRe = /^\s*(?:\*\*)?\s*(human|user|you|assistant|agent|ai|bot|model)\s*(?:\*\*)?\s*:\s*(.*)$/i;
    const messages = [];
    let current = null;

    for (const line of lines) {
      const m = line.match(speakerRe);
      if (m) {
        if (current) messages.push(current);
        const rawActor = m[1].toLowerCase();
        const actor = ["human", "user", "you"].includes(rawActor) ? "human" : "agent";
        current = { actor, text: m[2] };
      } else if (current) {
        current.text += "\n" + line;
      }
    }
    if (current) messages.push(current);
    return messages;
  }

  function runHeuristic() {
    const status = document.getElementById("heuristicStatus");
    const text = document.getElementById("heuristicInput").value;
    try {
      const msgs = parseHeuristicTranscript(text);
      if (!msgs.length) {
        throw new Error("No speaker-labelled lines found. Use lines like 'Human: …' and 'Assistant: …'.");
      }
      const n = msgs.length;
      const turns = msgs.map((msg, i) => {
        const cleanText = msg.text.trim();
        const words = U.countWords(cleanText);
        const angle = n > 1 ? 215 + i * (290 / (n - 1)) : 215;
        return {
          turn_index: i + 1,
          actor: msg.actor,
          summary: U.truncate(cleanText.replace(/\s+/g, " "), 140) || "(empty)",
          excerpt: U.truncate(cleanText, 300),
          angle_deg: angle,
          words,
          est_tokens: Math.round(words * 1.33),
          drift_score: 0,
          drift_type: "",
          severity: "",
          drift_reason: "",
          expected_context: "",
          actual_context: "",
          recovery_action: "",
          resolved_at_turn: null,
          attachments: [],
          status: "success",
          gate_verdict: "PASS",
          review: CIAT.model.defaultReview()
        };
      });

      const totalWords = turns.reduce((a, t) => a + t.words, 0);
      const totalTokens = turns.reduce((a, t) => a + t.est_tokens, 0);
      const data = {
        graph_metadata: {
          title: "Heuristic transcript parse",
          thread_id: "heuristic-" + Date.now(),
          version: "v28",
          generated_at: new Date().toISOString(),
          use_case: "general",
          layout: { start_angle_deg: 215, end_angle_deg: 145, theme: "ciat_ferrari" }
        },
        summary_metrics: {
          total_turns: turns.length,
          total_words: totalWords,
          est_tokens: totalTokens,
          total_tool_calls: 0,
          tool_names: [],
          total_topics: 1,
          topic_names: ["Offline parsed transcript"],
          total_decisions: 0,
          total_questions: 0,
          success_count: turns.length,
          failed_count: 0,
          skipped_count: 0,
          in_process_count: 0
        },
        turns,
        inner_nodes: [],
        chords: [],
        outer_annotations: [
          { annotation_id: "h1", category: "topic", status: "accepted", label: "Offline parsed transcript", turn_index: 1 }
        ]
      };

      if (typeof window.renderRawObject === "function") {
        window.renderRawObject(data, "Heuristic transcript parsed");
      } else {
        throw new Error("renderRawObject is not available.");
      }
      status.textContent = `Parsed ${turns.length} turns.`;
      status.style.color = "var(--success)";
    } catch (e) {
      status.textContent = e.message;
      status.style.color = "var(--warning)";
      setErr(e.message);
    }
  }

  CIAT.llm = { onByokProviderChange, syncByokState, runLLM, runHeuristic, parseHeuristicTranscript };
  window.onByokProviderChange = onByokProviderChange;
  window.runLLM = runLLM;
  window.runHeuristic = runHeuristic;
})();
