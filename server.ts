import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI, Type } from "@google/genai";
import dns from "dns";
import ModelClient, { isUnexpected } from "@azure-rest/ai-inference";
import { AzureKeyCredential } from "@azure/core-auth";
import OpenAI from "openai";

// Fix Node warning regarding localhost lookup
dns.setDefaultResultOrder("ipv4first");

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json());

const PORT = 3000;

// Lazy initialize Gemini AI client
let aiInstance: GoogleGenAI | null = null;
function getGemini(): GoogleGenAI {
  if (!aiInstance) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error("GEMINI_API_KEY environment variable is required");
    }
    aiInstance = new GoogleGenAI({
      apiKey: apiKey,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
  }
  return aiInstance;
}

// 1. API: Health Check
app.get("/api/health", (req, res) => {
  res.json({ status: "ok", time: new Date().toISOString() });
});

// 1.5 API: Welcome Message (Called on homepage initial mount to verify backend is active)
app.get("/api/welcome", (req, res) => {
  res.json({ 
    success: true, 
    message: "اتصال موفق به سرور همسفره! سرویس هوشمند هوش‌مصنوعی آماده به کار است.",
    timestamp: new Date().toISOString() 
  });
});


// const client = ModelClient(
//   "https://models.inference.ai.azure.com",
//   new AzureKeyCredential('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')
// );

const client = new OpenAI({
  baseURL: "https://models.github.ai/inference",
  apiKey: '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',
});


app.post("/chat/completions", async (req, res) => {
  try {
    const { messages } = req.body;

    const response = await client.chat.completions.create({
      model: "openai/gpt-4o",
      messages: [
        {
          role: "system",
          content: `
You are "سرآشپز هم‌سفره" (HamSofre AI Chef).
You are a friendly Persian chef.
Answer mainly in Persian.
Give practical cooking advice.
          `,
        },
        ...messages,
      ],
      temperature: 0.7,
      max_tokens: 1000,
    });

    res.json({
      reply: response.choices[0].message.content,
    });

  } catch (error) {
    console.error("AI Error:", error);

    const errorMessage = error instanceof Error ? error.message : String(error);
    res.status(500).json({
      error: errorMessage || "An error occurred while processing the request.",
    });
  }
});

// 4. Vite Dev Middleware & Static Client Build serving
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
