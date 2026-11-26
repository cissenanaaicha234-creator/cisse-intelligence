import express from "express";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import OpenAI from "openai";
import crypto from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";

const app = express();
const here = path.dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PORT || 10000;

app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json({ limit: "20kb" }));
app.use(express.static(path.join(here, "public")));

const chatLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 12,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: "Trop de messages en peu de temps. Réessaie dans une minute." }
});

app.get("/api/status", (_req, res) => {
  res.json({ ready: Boolean(process.env.OPENAI_API_KEY), app: "CISSE INTELLIGENCE" });
});

app.post("/api/chat", chatLimiter, async (req, res) => {
  const message = typeof req.body?.message === "string" ? req.body.message.trim() : "";
  if (!message || message.length > 4000) {
    return res.status(400).json({ error: "Écris un message de 1 à 4 000 caractères." });
  }
  if (!process.env.OPENAI_API_KEY) {
    return res.status(503).json({
      error: "Le moteur IA n'est pas encore connecté. L'administrateur doit configurer la clé API dans les variables secrètes du serveur."
    });
  }
  try {
    const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
    const response = await client.responses.create({
      model: process.env.OPENAI_MODEL || "gpt-6-luna",
      instructions: "Tu es CISSE AI, assistant francophone, utile, respectueux et adapté à un public adolescent. Réponds en français clair. Aide à apprendre, écrire et réfléchir. Ne demande jamais de mot de passe, de clé API ou d'informations personnelles sensibles.",
      input: message,
      max_output_tokens: 700
    });
    res.json({ answer: response.output_text || "Je n'ai pas pu formuler une réponse. Réessaie." });
  } catch (err) {
    console.error("Erreur API IA:", err?.message || err);
    res.status(502).json({ error: "Le service IA n'a pas répondu. Vérifie la configuration du serveur et réessaie." });
  }
});

app.get("/admin", (req, res) => {
  const supplied = req.get("x-admin-password") || req.query.key || "";
  const expected = process.env.ADMIN_PASSWORD || "";
  if (!expected) return res.status(503).send("Le mot de passe administrateur doit être configuré sur le serveur.");
  const a = Buffer.from(String(supplied));
  const b = Buffer.from(String(expected));
  const valid = a.length === b.length && crypto.timingSafeEqual(a, b);
  if (!valid) return res.status(401).send("Accès refusé. Le mot de passe administrateur est incorrect.");
  res.sendFile(path.join(here, "public", "admin.html"));
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`CISSE INTELLIGENCE lancé sur le port ${PORT}`);
});
