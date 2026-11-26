import express from "express";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import OpenAI from "openai";
import path from "node:path";
import { fileURLToPath } from "node:url";

const app = express();
const here = path.dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PORT || 10000;

app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json({ limit: "20kb" }));

// Page principale
app.get("/", (_req, res) => {
  res.sendFile(path.join(here, "index.html"));
});

// Limitation des messages
const chatLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 12,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    error: "Trop de messages. Réessaie dans une minute."
  }
});

// Vérification du service
app.get("/api/status", (_req, res) => {
  res.json({
    ready: Boolean(
      process.env.OPENAI_API_KEY && process.env.OPENAI_MODEL
    ),
    app: "CISSE INTELLIGENCE"
  });
});

// Discussion avec CISSE AI
app.post("/api/chat", chatLimiter, async (req, res) => {
  const message =
    typeof req.body?.message === "string"
      ? req.body.message.trim()
      : "";

  if (!message || message.length > 4000) {
    return res.status(400).json({
      error: "Écris un message de 1 à 4 000 caractères."
    });
  }

  if (!process.env.OPENAI_API_KEY || !process.env.OPENAI_MODEL) {
    return res.status(503).json({
      error: "Le moteur IA n'est pas encore configuré."
    });
  }

  try {
    const client = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY
    });

    const response = await client.responses.create({
      model: process.env.OPENAI_MODEL,
      instructions:
        "Tu es CISSE AI, l'assistant de CISSE INTELLIGENCE. Tu réponds en français clair, avec respect et pédagogie. Tu aides les utilisateurs à apprendre, écrire et réfléchir. Tu ne demandes jamais de mot de passe, de clé API ou d'informations personnelles sensibles.",
      input: message,
      max_output_tokens: 700
    });

    res.json({
      answer:
        response.output_text ||
        "Je n'ai pas pu formuler une réponse. Réessaie."
    });

  } catch (err) {
    console.error("Erreur API IA:", err?.message || err);

    res.status(502).json({
      error: "Le service IA n'a pas répondu. Réessaie plus tard."
    });
  }
});

// Démarrage du serveur
app.listen(PORT, "0.0.0.0", () => {
  console.log(`CISSE INTELLIGENCE lancé sur le port ${PORT}`);
});
