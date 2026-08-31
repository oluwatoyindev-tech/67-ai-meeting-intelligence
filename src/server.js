"use strict";
// AI Meeting Intelligence — paste a meeting transcript and get a summary, action
// items and decisions.
const path = require("path");
const express = require("express");
const cors = require("cors");
const app = express();
app.use(cors()); app.use(express.json({ limit: "3mb" })); app.use(express.static(path.join(__dirname, "..", "public")));
const PORT = process.env.PORT || 7207;
const asyncH = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
async function generate(system, user) { const key = process.env.ANTHROPIC_API_KEY; if (!key) return null; let A; try { A = require("@anthropic-ai/sdk"); } catch { return null; } const c = new A({ apiKey: key }); try { const r = await c.messages.create({ model: "claude-opus-5", max_tokens: 1200, system, messages: [{ role: "user", content: user }] }); return r.content.filter((b) => b.type === "text").map((b) => b.text).join("\n").trim(); } catch { return null; } }

const ACTION = /\b(i'?ll|we'?ll|will|need to|going to|let'?s|action item|to-?do|follow up|by (monday|tuesday|wednesday|thursday|friday|next week|tomorrow|eod)|assign|take care of|send|prepare|schedule|review|update)\b/i;
const DECISION = /\b(decided|agreed|we'?ll go with|final decision|approved|signed off|conclusion|consensus|resolved)\b/i;
function sentences(text) { return text.replace(/\r/g, "").split(/(?<=[.!?])\s+|\n+/).map((s) => s.trim()).filter((s) => s.length > 8); }

app.get("/api/health", (req, res) => res.json({ ok: true, provider: process.env.ANTHROPIC_API_KEY ? "anthropic" : "built-in" }));
app.post("/api/analyze", asyncH(async (req, res) => {
  const transcript = String(req.body?.transcript || "");
  if (transcript.trim().length < 40) return res.status(400).json({ error: "Please paste a meeting transcript." });
  const sents = sentences(transcript);
  const actions = sents.filter((s) => ACTION.test(s)).slice(0, 12);
  const decisions = sents.filter((s) => DECISION.test(s)).slice(0, 8);

  let summary = await generate("You are a meeting assistant. Summarise this transcript in 3-4 sentences, then list action items and decisions.", transcript.slice(0, 9000));
  if (summary == null) {
    summary = `This ${sents.length}-line discussion covered several points. ${sents.slice(0, 2).join(" ")} ${actions.length} action item(s) and ${decisions.length} decision(s) were identified.\n\n(Built-in extraction — set ANTHROPIC_API_KEY for an AI summary.)`;
  }
  res.json({ summary, actions, decisions, lines: sents.length });
}));
app.use((err, req, res, _n) => { console.error(err); res.status(500).json({ error: "Server error." }); });
app.listen(PORT, () => console.log(`AI Meeting Intelligence on http://localhost:${PORT}`));
