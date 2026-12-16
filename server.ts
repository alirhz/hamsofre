import "dotenv/config";
import express from "express";
import path from "path";
import { GoogleGenAI, Type } from "@google/genai";
import dns from "dns";
import fs from "fs";
import crypto from "crypto";
import { eq, and } from "drizzle-orm";
import { db } from "./src/db/index.js";
import { users as usersTable, recipes as recipesTable, savedRecipes as savedRecipesTable, generatedHistory as generatedHistoryTable } from "./src/db/schema.js";
import { seedDatabase } from "./src/db/seed.js";

// Blob storage: uses @vercel/blob when configured (e.g. on Vercel), else in-memory Map stub
const memoryBlobStore = new Map<string, { buffer: Buffer; contentType: string }>();
async function putBlob(
  pathname: string,
  body: Buffer,
  options?: { contentType?: string; access?: "public"; addRandomSuffix?: boolean }
) {
  if (process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID) {
    const { put } = await import("@vercel/blob");
    return put(pathname, body, {
      access: "public",
      contentType: options?.contentType,
      addRandomSuffix: options?.addRandomSuffix,
    });
  }
  const safeName = pathname.replace(/[^a-zA-Z0-9._-]/g, "_");
  const key = options?.addRandomSuffix ? `${Date.now()}-${crypto.randomBytes(4).toString("hex")}-${safeName}` : safeName;
  memoryBlobStore.set(key, {
    buffer: body,
    contentType: options?.contentType || "application/octet-stream",
  });
  return { url: `/api/blobs/${encodeURIComponent(key)}` };
}
async function deleteBlob(url: string) {
  if (url.includes(".blob.vercel-storage.com/") && (process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID)) {
    const { del } = await import("@vercel/blob");
    await del(url);
    return;
  }
  const prefix = "/api/blobs/";
  if (url.startsWith(prefix)) {
    const key = decodeURIComponent(url.slice(prefix.length));
    memoryBlobStore.delete(key);
  }
}

// Fix Node warning regarding localhost lookup
dns.setDefaultResultOrder("ipv4first");

const app = express();
app.set("trust proxy", 1);
// Increase body limit to support base64 image uploads
app.use(express.json({ limit: "20mb" }));

let seedPromise: Promise<void> | null = null;
function ensureSeeded() {
  if (!seedPromise) {
    seedPromise = seedDatabase().catch((err) => {
      console.error("[Seeder] Lazy seed failed:", err);
    });
  }
  return seedPromise;
}

app.get("/api/blobs/:key", (req, res) => {
  const item = memoryBlobStore.get(req.params.key);
  if (!item) {
    return res.status(404).end();
  }
  res.setHeader("Content-Type", item.contentType);
  res.setHeader("Cache-Control", "public, max-age=86400");
  res.send(item.buffer);
});

app.use("/api", async (req, _res, next) => {
  if (
    process.env.VERCEL === "1" &&
    req.path !== "/health" &&
    req.path !== "/welcome" &&
    !req.path.startsWith("/blobs/")
  ) {
    await ensureSeeded();
  }
  next();
});

const PORT = Number(process.env.PORT) || 3000;
const SESSION_COOKIE_NAME = "hamsofre_session";
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString("hex");
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

// Password hashing & verification helpers (scrypt)
function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `scrypt$${salt}$${derived}`;
}

function verifyPassword(password: string, stored: string | null | undefined): boolean {
  if (!stored) return false;
  if (stored.startsWith("scrypt$")) {
    const parts = stored.split("$");
    if (parts.length !== 3) return false;
    const [, salt, originalHex] = parts;
    const derived = crypto.scryptSync(password, salt, 64);
    const original = Buffer.from(originalHex, "hex");
    if (derived.length !== original.length) return false;
    return crypto.timingSafeEqual(derived, original);
  }
  // Safe constant-time comparison fallback for legacy records
  const a = crypto.createHash("sha256").update(password).digest();
  const b = crypto.createHash("sha256").update(stored).digest();
  return crypto.timingSafeEqual(a, b);
}

// Signed HttpOnly session token helpers
function createSessionToken(uid: string): string {
  const exp = Date.now() + SESSION_TTL_MS;
  const payload = `${uid}.${exp}`;
  const sig = crypto.createHmac("sha256", SESSION_SECRET).update(payload).digest("hex");
  return `${payload}.${sig}`;
}

function verifySessionToken(token: string | undefined): string | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [uid, expStr, sigHex] = parts;
  const exp = Number(expStr);
  if (!uid || !Number.isFinite(exp) || Date.now() > exp) return null;
  const payload = `${uid}.${expStr}`;
  const expected = crypto.createHmac("sha256", SESSION_SECRET).update(payload).digest();
  const provided = Buffer.from(sigHex, "hex");
  if (expected.length !== provided.length) return null;
  if (!crypto.timingSafeEqual(expected, provided)) return null;
  return uid;
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = decodeURIComponent(part.slice(idx + 1).trim());
    if (key) result[key] = val;
  }
  return result;
}

function isHttpsRequest(req: express.Request): boolean {
  return Boolean(req.secure || req.headers["x-forwarded-proto"] === "https");
}

function setSessionCookie(req: express.Request, res: express.Response, uid: string) {
  const token = createSessionToken(uid);
  const maxAge = Math.floor(SESSION_TTL_MS / 1000);
  const attrs = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    "Path=/",
    `Max-Age=${maxAge}`,
    "HttpOnly",
  ];
  if (isHttpsRequest(req)) {
    attrs.push("Secure", "SameSite=None", "Partitioned");
  } else {
    attrs.push("SameSite=Lax");
  }
  res.setHeader("Set-Cookie", attrs.join("; "));
}

function clearSessionCookie(req: express.Request, res: express.Response) {
  const attrs = [
    `${SESSION_COOKIE_NAME}=`,
    "Path=/",
    "Max-Age=0",
    "HttpOnly",
  ];
  if (isHttpsRequest(req)) {
    attrs.push("Secure", "SameSite=None", "Partitioned");
  } else {
    attrs.push("SameSite=Lax");
  }
  res.setHeader("Set-Cookie", attrs.join("; "));
}

function verifyMutationOrigin(req: express.Request): boolean {
  if (!["POST", "PUT", "PATCH", "DELETE"].includes(req.method)) return true;
  if (req.headers["x-requested-with"] === "HamSofre") return true;
  const origin = req.headers.origin;
  if (!origin) return true;
  try {
    const originHost = new URL(origin).host;
    const expectedHost = (req.headers["x-forwarded-host"] as string) || req.headers.host;
    return Boolean(expectedHost && originHost === expectedHost.split(",")[0].trim());
  } catch {
    return false;
  }
}

async function getAuthenticatedUser(req: express.Request) {
  const cookies = parseCookies(req.headers.cookie);
  const uid = verifySessionToken(cookies[SESSION_COOKIE_NAME]);
  if (!uid) return null;
  const rows = await db.select().from(usersTable).where(eq(usersTable.uid, uid)).limit(1);
  return rows.length > 0 ? rows[0] : null;
}

async function formatSafeUser(user: any) {
  const saved = await db.select().from(savedRecipesTable).where(eq(savedRecipesTable.userId, user.id));
  const savedIds = saved.map(s => s.recipeId);
  return {
    id: user.uid,
    uid: user.uid,
    name: user.name,
    email: user.email,
    role: user.role,
    dietaryPreferences: user.dietaryPreferences || "همه غذاها (بدون محدودیت)",
    savedRecipes: savedIds,
    createdAt: user.createdAt,
  };
}

async function requireAuth(req: express.Request, res: express.Response, next: express.NextFunction) {
  try {
    if (!verifyMutationOrigin(req)) {
      return res.status(403).json({ success: false, error: "درخواست نامعتبر است." });
    }
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return res.status(401).json({ success: false, error: "لطفاً ابتدا وارد حساب کاربری خود شوید." });
    }
    (req as any).authUser = user;
    next();
  } catch (err) {
    console.error("Auth middleware error:", err);
    res.status(500).json({ success: false, error: "خطا در بررسی احراز هویت." });
  }
}

async function requireAdmin(req: express.Request, res: express.Response, next: express.NextFunction) {
  const user = (req as any).authUser;
  if (!user || user.role !== "admin") {
    return res.status(403).json({ success: false, error: "دسترسی به این بخش فقط برای مدیران مجاز است." });
  }
  next();
}

function isSafeImageUrl(url: string | undefined): boolean {
  if (!url || typeof url !== "string") return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return true;
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[a-zA-Z0-9+/=]+$/i.test(trimmed)) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

function getGeminiApiKey(req?: express.Request): string | null {
  const requestKey = req?.get("X-Gemini-Api-Key");
  if (requestKey !== undefined && requestKey.trim()) {
    const cleanKey = requestKey.trim();
    return cleanKey.length >= 20 && cleanKey.length <= 2048 ? cleanKey : null;
  }
  return process.env.GEMINI_API_KEY?.trim() || null;
}

function isAiConfigured(req?: express.Request): boolean {
  return Boolean(getGeminiApiKey(req));
}

function getGemini(req?: express.Request): GoogleGenAI {
  const apiKey = getGeminiApiKey(req);
  if (!apiKey) {
    throw new Error("A valid Gemini API key is required");
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

type AiResponseLanguage = "en" | "fa";

function getAiResponseLanguage(req: express.Request): AiResponseLanguage {
  return req.body?.language === "en" ? "en" : "fa";
}

function getAiResponseLanguageInstruction(language: AiResponseLanguage): string {
  return language === "en"
    ? "IMPORTANT: The selected app language is English. This overrides any conflicting language instructions above. Write all user-facing natural-language content in English, while preserving schema-required identifiers, enums, and explicitly bilingual fields."
    : "IMPORTANT: The selected app language is Persian. This overrides any conflicting language instructions above. Write all user-facing natural-language content in fluent Persian with correct standard spacing, while preserving schema-required identifiers, enums, and explicitly bilingual fields.";
}

// Robust retry wrapper to handle 503 high demand or temporary service unavailability elegantly
async function generateContentWithRetry(ai: GoogleGenAI, params: any): Promise<any> {
  const modelsToTry = ["gemini-3.5-flash-lite", "gemini-4-hydrogen"];
  let lastError: any = null;

  for (const modelName of modelsToTry) {
    try {
      console.log(`[Gemini API] Attempting generateContent using model: ${modelName}`);
      const response = await ai.models.generateContent({
        ...params,
        model: modelName,
      });
      console.log(`[Gemini API] Successfully completed generateContent using model: ${modelName}`);
      return response;
    } catch (error: any) {
      lastError = error;
      console.warn(`[Gemini API] Model ${modelName} failed or unavailable. Error:`, error.message || error);
      // Fail fast for authentication or bad request errors
      if (error.status === 400 || error.status === 401 || error.status === 403) {
        throw error;
      }
    }
  }

  throw lastError || new Error("All tried Gemini models are currently busy or unavailable.");
}

// Helper: Check if user explicitly requests to repeat/reuse/revisit a past dish or meal
function isExplicitReuseRequest(text: string): boolean {
  if (!text) return false;
  const lower = text.toLowerCase();
  const keywords = [
    "دوباره", "تکرار", "قبلی", "مجدد", "همون", "همان", "revisit", "reuse", "again", "repeat", "redo", "past", "history"
  ];
  return keywords.some(kw => lower.includes(kw));
}

// Helper: Retrieve all previously suggested recipe and meal names for a user
async function getSuggestedDishesForUser(userId: string): Promise<string[]> {
  if (!userId) return [];
  try {
    const history = await db.select().from(generatedHistoryTable).where(eq(generatedHistoryTable.userId, userId));
    const names = new Set<string>();
    for (const entry of history) {
      const data = entry.outputData as any;
      if (entry.type === 'recipe') {
        if (data.name) names.add(data.name.trim());
        if (data.nameEn) names.add(data.nameEn.trim());
      } else if (entry.type === 'meal_plan') {
        if (Array.isArray(data)) {
          for (const meal of data) {
            if (meal.mealName) names.add(meal.mealName.trim());
            if (meal.mealNameEn) names.add(meal.mealNameEn.trim());
          }
        }
      }
    }
    return Array.from(names);
  } catch (err) {
    console.error("Error fetching suggested dishes for user:", err);
    return [];
  }
}

// Database helper: Find closest recipe in database
function findClosestRecipe(query: string, recipes: any[]): any | null {
  const q = query.toLowerCase().trim();
  if (!q) return null;

  // Tokenize query, remove common Persian stop words
  const stopWords = ["با", "و", "در", "های", "را", "از", "برای", "خورش", "پلو", "طرز", "تهیه", "پخت", "دستور"];
  const tokens = q.split(/[\s،,]+/).filter(t => t.length > 1 && !stopWords.includes(t));

  if (tokens.length === 0) return null;

  let bestMatch: any = null;
  let bestScore = 0;

  for (const r of recipes) {
    let score = 0;
    const nameLower = r.name.toLowerCase();
    const nameEnLower = r.nameEn.toLowerCase();
    const descLower = (r.description || "").toLowerCase();
    
    // Check direct name match
    if (nameLower.includes(q) || nameEnLower.includes(q)) {
      score += 120;
    }

    // Check tokens on name, description, and ingredients
    for (const token of tokens) {
      if (nameLower.includes(token)) score += 40;
      if (nameEnLower.includes(token)) score += 20;
      if (descLower.includes(token)) score += 10;
      
      const matchedIngCount = r.ingredients.filter((ing: string) => ing.toLowerCase().includes(token)).length;
      score += matchedIngCount * 25;
    }

    if (score > bestScore) {
      bestScore = score;
      bestMatch = r;
    }
  }

  // Minimum score threshold to consider a match
  if (bestScore >= 35) {
    return { 
      ...bestMatch, 
      matchPercentage: Math.min(100, Math.round(75 + (bestScore / 180) * 25)) 
    };
  }

  return null;
}

let cachedPrompts: any = null;

// Customizable AI Prompts Helper
function getPrompts() {
  if (cachedPrompts) return cachedPrompts;
  const tmpPromptsPath = "/tmp/prompts_db.json";
  const promptsPath = path.join(process.cwd(), "prompts_db.json");
  try {
    if (fs.existsSync(tmpPromptsPath)) {
      return JSON.parse(fs.readFileSync(tmpPromptsPath, "utf-8"));
    }
    if (fs.existsSync(promptsPath)) {
      return JSON.parse(fs.readFileSync(promptsPath, "utf-8"));
    }
  } catch (e) {
    console.error("Error reading prompts_db.json:", e);
  }
  return {
    mealPlanPrompt: "Create a structured weekly meal plan for the 7 days of the Iranian week (شنبه to جمعه). Recommend actual classic or creative Persian/Middle-Eastern dishes that match the user's preferences and ingredients (or choose balanced Iranian ingredients if none are specified), written in fluent Persian with clear standard spaces between all words.",
    mealPlanSystem: "You are a culinary planner. Generate a recipe and meal plan for 7 days (شنبه to جمعه). Always respond with valid JSON representing an array where each item is a customized lunch or dinner. Use Iranian week days: 'شنبه', 'یکشنبه', 'دوشنبه', 'سه شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه'. Each meal item contains: day, mealName, mealNameEn, type, description, ingredients, prepTime. Always use proper standard spaces between every Persian word and after punctuation; never merge words without spaces.",
    recipePrompt: "Suggest an authentic Persian recipe using the specified ingredients. Make sure the returned JSON perfectly aligns with the requested schema. Return a single fully detailed recipe object.",
    recipeSystem: "You are an expert Iranian Master Chef with decades of experience. You specialize in generating incredibly detailed, authentic, and mouth-watering Persian recipes. All text in Persian.",
    caloriePrompt: "Analyze this food image. Provide detailed calorie estimation, protein, carbs, fat, and a healthy chef's verdict in fluent Persian with clear standard spaces between all words. Return a valid JSON object matching the requested schema.",
    calorieSystem: "You are a nutrition expert and an elite Persian culinary chef. Analyze the food image accurately. Your response MUST be a valid JSON object containing nutritional values and description in fluent Persian. Always use proper standard spaces between every Persian word and after punctuation; never merge words without spaces.",
    fridgePrompt: "Analyze this image of a refrigerator, kitchen pantry, or ingredients. Detect all visible food ingredients, raw items, and veggies. Based on the detected items, suggest 2 or 3 traditional or modern Persian dishes that can be cooked, written in fluent Persian with clear spaces between all words.",
    fridgeSystem: "You are an AI Fridge Assistant and Persian master chef. Inspect the kitchen or refrigerator image very carefully to detect items. Your response MUST be a valid JSON object matching the specified schema. All text must be in fluent Persian with proper standard spaces between every word and after punctuation; never concatenate words together."
  };
}

function normalizePersianSpacing(text: string): string {
  if (!text || typeof text !== "string") return text;
  return text
    .replace(/\\u200[cC]/g, "\u200C")
    .replace(/\\u200[bB]|\\u[fF][eE][fF][fF]/g, " ")
    .replace(/[\u200B\uFEFF\u00A0]+/g, " ")
    .replace(/\u200C+/g, "\u200C")
    .replace(/\s*\u200C\s*/g, (m) => (m.includes(" ") ? " " : "\u200C"))
    .replace(/([،؛؟!])(?=[^\s،؛؟!.)\]»])/g, "$1 ")
    .replace(/([.!?])(?=[\u0600-\u06FF])/g, "$1 ")
    .replace(/([\u0600-\u06FF])([0-9۰-۹]+)/g, "$1 $2")
    .replace(/([0-9۰-۹]+)([\u0600-\u06FF])/g, "$1 $2")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function sanitizePersianFields<T>(value: T): T {
  if (typeof value === "string") {
    return normalizePersianSpacing(value) as unknown as T;
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizePersianFields(item)) as unknown as T;
  }
  if (value && typeof value === "object") {
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(value)) {
      out[k] = k === "nameEn" || k === "mealNameEn" || k === "id" || k === "image" ? v : sanitizePersianFields(v);
    }
    return out as T;
  }
  return value;
}

function hasCollapsedPersianSpaces(value: unknown, key?: string): boolean {
  if (key === "nameEn" || key === "mealNameEn" || key === "id" || key === "image") return false;
  if (typeof value === "string") {
    // 18+ Persian letters (or ZWNJ) without a standard space indicates concatenated words
    if (/[\u0600-\u06FF\u200C]{18,}/.test(value)) return true;
    const persianChars = (value.match(/[\u0600-\u06FF]/g) || []).length;
    const spaces = (value.match(/\s/g) || []).length;
    if (persianChars >= 30 && spaces < Math.floor(persianChars / 14)) return true;
    return false;
  }
  if (Array.isArray(value)) {
    return value.some((item) => hasCollapsedPersianSpaces(item));
  }
  if (value && typeof value === "object") {
    return Object.entries(value).some(([k, v]) => hasCollapsedPersianSpaces(v, k));
  }
  return false;
}

async function ensureCleanPersianJson<T>(ai: GoogleGenAI, value: T): Promise<T> {
  const cleaned = sanitizePersianFields(value);
  if (!hasCollapsedPersianSpaces(cleaned)) {
    return cleaned;
  }

  console.warn("[Gemini API] Detected collapsed Persian spacing in output; running fast word-spacing repair.");
  try {
    const repairRes = await ai.models.generateContent({
      model: "gemini-3.5-flash-lite",
      contents: `Insert proper standard spaces between all Persian words in every Persian string value of the following JSON. Fix any concatenated words or misplaced ZWNJ without altering any keys, numbers, English fields, or meaning. Return ONLY valid JSON:\n${JSON.stringify(cleaned)}`,
      config: { responseMimeType: "application/json" }
    });
    const repaired = JSON.parse(repairRes.text || "");
    return sanitizePersianFields(repaired) as T;
  } catch (repairErr) {
    console.warn("[Gemini API] Persian spacing repair fallback failed:", repairErr);
    return cleaned;
  }
}

// --- Authentication Endpoints ---

// 1.0 Current Session User
app.get("/api/auth/me", async (req, res) => {
  try {
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return res.json({ success: true, authenticated: false, user: null });
    }
    const safeUser = await formatSafeUser(user);
    res.json({ success: true, authenticated: true, user: safeUser });
  } catch (err) {
    console.error("Auth me exception:", err);
    res.status(500).json({ success: false, error: "خطا در بررسی وضعیت ورود." });
  }
});

// 1.1 Login
app.post("/api/auth/login", async (req, res) => {
  try {
    if (!verifyMutationOrigin(req)) {
      return res.status(403).json({ success: false, error: "درخواست نامعتبر است." });
    }
    const { email, password } = req.body;
    if (!email || !password || typeof email !== "string" || typeof password !== "string") {
      return res.status(400).json({ success: false, error: "لطفاً ایمیل و رمز عبور را وارد کنید." });
    }

    const cleanEmail = email.toLowerCase().trim();
    const result = await db.select().from(usersTable).where(eq(usersTable.email, cleanEmail)).limit(1);
    
    if (result.length === 0 || !verifyPassword(password, result[0].password)) {
      return res.status(401).json({ success: false, error: "ایمیل یا رمز عبور اشتباه است." });
    }

    const user = result[0];
    setSessionCookie(req, res, user.uid);
    const safeUser = await formatSafeUser(user);

    res.json({ success: true, user: safeUser });
  } catch (err: any) {
    console.error("Login exception:", err);
    res.status(500).json({ success: false, error: "خطا در برقراری ارتباط با پایگاه داده." });
  }
});

// 1.2 Register (New users receive the standard user role)
app.post("/api/auth/register", async (req, res) => {
  try {
    if (!verifyMutationOrigin(req)) {
      return res.status(403).json({ success: false, error: "درخواست نامعتبر است." });
    }
    const { name, email, password, dietaryPreferences } = req.body;
    if (!name || !email || !password || typeof name !== "string" || typeof email !== "string" || typeof password !== "string") {
      return res.status(400).json({ success: false, error: "پر کردن نام، ایمیل و رمز عبور الزامی است." });
    }

    if (password.length < 6) {
      return res.status(400).json({ success: false, error: "رمز عبور باید حداقل ۶ کاراکتر باشد." });
    }

    const cleanEmail = email.toLowerCase().trim();
    const existing = await db.select().from(usersTable).where(eq(usersTable.email, cleanEmail)).limit(1);
    if (existing.length > 0) {
      return res.status(400).json({ success: false, error: "این ایمیل قبلاً ثبت نام شده است." });
    }

    const customUid = "user-" + Date.now();
    const hashedPassword = hashPassword(password);
    const [newUser] = await db.insert(usersTable).values({
      uid: customUid,
      email: cleanEmail,
      password: hashedPassword,
      name: name.trim(),
      role: "user",
      dietaryPreferences: dietaryPreferences || "همه غذاها (بدون محدودیت)"
    }).returning();

    setSessionCookie(req, res, newUser.uid);
    const safeUser = await formatSafeUser(newUser);

    res.json({ success: true, user: safeUser });
  } catch (err: any) {
    console.error("Register exception:", err);
    res.status(500).json({ success: false, error: "خطا در ثبت نام کاربر جدید." });
  }
});

// 1.2b Logout
app.post("/api/auth/logout", (req, res) => {
  clearSessionCookie(req, res);
  res.json({ success: true });
});

// 1.3 Update profile
app.post("/api/user/profile", requireAuth, async (req, res) => {
  try {
    const user = (req as any).authUser;
    const { name, dietaryPreferences } = req.body;

    const updateObj: any = {};
    if (name && typeof name === "string") updateObj.name = name.trim();
    if (dietaryPreferences !== undefined && typeof dietaryPreferences === "string") {
      updateObj.dietaryPreferences = dietaryPreferences;
    }

    const [updatedUser] = await db.update(usersTable)
      .set(updateObj)
      .where(eq(usersTable.id, user.id))
      .returning();

    const safeUser = await formatSafeUser(updatedUser);
    res.json({ success: true, user: safeUser });
  } catch (err: any) {
    console.error("Profile update exception:", err);
    res.status(500).json({ success: false, error: "خطا در به‌روزرسانی اطلاعات." });
  }
});

// 1.4 Get Saved Recipes
app.get("/api/user/saved-recipes", requireAuth, async (req, res) => {
  try {
    const user = (req as any).authUser;
    
    // Join saved_recipes and recipes
    const saved = await db.select({
      recipe: recipesTable
    })
    .from(savedRecipesTable)
    .innerJoin(recipesTable, eq(savedRecipesTable.recipeId, recipesTable.id))
    .where(eq(savedRecipesTable.userId, user.id));

    const savedList = saved.map(s => s.recipe);
    res.json({ success: true, recipes: savedList });
  } catch (err: any) {
    console.error("Saved recipes fetch exception:", err);
    res.status(500).json({ success: false, error: "خطا در دریافت لیست غذاهای ذخیره شده." });
  }
});

app.get("/api/user/recipes", requireAuth, async (req, res) => {
  try {
    const user = (req as any).authUser;
    const ownedRecipes = await db.select().from(recipesTable).where(eq(recipesTable.createdByUid, user.uid));
    res.json({ success: true, recipes: ownedRecipes });
  } catch (err) {
    console.error("User recipes fetch exception:", err);
    res.status(500).json({ success: false, error: "Could not load your recipes." });
  }
});

app.post("/api/user/recipes", requireAuth, async (req, res) => {
  let uploadedImageUrl: string | null = null;
  try {
    const user = (req as any).authUser;
    const { name, nameEn, category, duration, ingredients, instructions, description, difficulty, servings, calories, image } = req.body;
    const validCategories = ["dessert", "healthy", "quick", "budget"];
    const validDifficulties = ["آسان", "متوسط", "سخت", "Easy", "Medium", "Hard"];
    if (
      typeof name !== "string" || !name.trim() || name.trim().length > 100 ||
      typeof description !== "string" || !description.trim() || description.trim().length > 2000 ||
      !validCategories.includes(category) ||
      !validDifficulties.includes(difficulty) ||
      !Number.isInteger(Number(duration)) || Number(duration) < 1 || Number(duration) > 1440 ||
      !Number.isInteger(Number(servings)) || Number(servings) < 1 || Number(servings) > 100 ||
      (calories !== undefined && (!Number.isInteger(Number(calories)) || Number(calories) < 0 || Number(calories) > 10000)) ||
      !Array.isArray(ingredients) || ingredients.length < 1 || ingredients.length > 50 ||
      !ingredients.every((item: unknown) => typeof item === "string" && item.trim().length > 0 && item.length <= 200) ||
      !Array.isArray(instructions) || instructions.length < 1 || instructions.length > 50 ||
      !instructions.every((item: unknown) => typeof item === "string" && item.trim().length > 0 && item.length <= 1000)
    ) {
      return res.status(400).json({ success: false, error: "Please provide a valid title, details, ingredients, and preparation steps." });
    }

    if (typeof image !== "string") {
      return res.status(400).json({ success: false, error: "A food image is required." });
    }
    const imageMatch = image.match(/^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/i);
    if (!imageMatch) {
      return res.status(400).json({ success: false, error: "Use a JPEG, PNG, or WebP image." });
    }
    const imageBuffer = Buffer.from(imageMatch[2], "base64");
    const contentType = `image/${imageMatch[1].toLowerCase() === "jpg" ? "jpeg" : imageMatch[1].toLowerCase()}`;
    const signatures: Record<string, boolean> = {
      jpeg: imageBuffer.length >= 3 && imageBuffer[0] === 0xff && imageBuffer[1] === 0xd8 && imageBuffer[2] === 0xff,
      png: imageBuffer.length >= 8 && imageBuffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])),
      webp: imageBuffer.length >= 12 && imageBuffer.toString("ascii", 0, 4) === "RIFF" && imageBuffer.toString("ascii", 8, 12) === "WEBP",
    };
    if (imageBuffer.length > 5 * 1024 * 1024 || !signatures[imageMatch[1].toLowerCase()]) {
      return res.status(400).json({ success: false, error: "The image must be a valid JPEG, PNG, or WebP file under 5 MB." });
    }

    const recipeId = `community-${crypto.randomUUID()}`;
    const extension = contentType.split("/")[1];
    const uploaded = await putBlob(`recipes/${user.uid}/${recipeId}.${extension}`, imageBuffer, {
      access: "public",
      contentType,
      addRandomSuffix: true,
    });
    uploadedImageUrl = uploaded.url;
    const normalizedIngredients = ingredients.map((item: string) => item.trim());
    const normalizedInstructions = instructions.map((item: string) => item.trim());
    const [recipe] = await db.insert(recipesTable).values({
      id: recipeId,
      name: name.trim(),
      nameEn: typeof nameEn === "string" ? nameEn.trim().slice(0, 100) : "",
      category,
      duration: Number(duration),
      priceTier: "medium",
      priceTierLabel: "Medium",
      ingredients: normalizedIngredients,
      instructions: normalizedInstructions,
      description: description.trim(),
      image: uploaded.url,
      difficulty,
      servings: Number(servings),
      calories: Number.isFinite(Number(calories)) ? Number(calories) : null,
      createdByUid: user.uid,
    }).returning();

    res.status(201).json({ success: true, recipe });
  } catch (err) {
    if (uploadedImageUrl) {
      try {
        await deleteBlob(uploadedImageUrl);
      } catch (cleanupError) {
        console.error("Failed to remove uploaded image after recipe creation failed:", cleanupError);
      }
    }
    console.error("User recipe creation exception:", err);
    res.status(500).json({ success: false, error: "Could not publish your recipe. Please try again." });
  }
});

app.delete("/api/user/recipes/:id", requireAuth, async (req, res) => {
  try {
    const user = (req as any).authUser;
    const [recipe] = await db.select().from(recipesTable).where(eq(recipesTable.id, req.params.id)).limit(1);
    if (!recipe || recipe.createdByUid !== user.uid) {
      return res.status(404).json({ success: false, error: "Recipe not found." });
    }
    if (recipe.image.startsWith("/api/blobs/") || recipe.image.includes(".blob.vercel-storage.com/")) {
      await deleteBlob(recipe.image);
    }
    await db.delete(recipesTable).where(eq(recipesTable.id, recipe.id));
    res.json({ success: true });
  } catch (err) {
    console.error("User recipe deletion exception:", err);
    res.status(500).json({ success: false, error: "Could not delete the recipe." });
  }
});

// 1.5 Toggle Save Recipe
app.post("/api/user/saved-recipes/toggle", requireAuth, async (req, res) => {
  try {
    const user = (req as any).authUser;
    const { recipeId } = req.body;
    if (!recipeId || typeof recipeId !== "string") {
      return res.status(400).json({ success: false, error: "شناسه غذا الزامی است." });
    }

    // Check if already saved
    const existingSave = await db.select().from(savedRecipesTable)
      .where(and(eq(savedRecipesTable.userId, user.id), eq(savedRecipesTable.recipeId, recipeId)))
      .limit(1);

    let isSaved = false;
    if (existingSave.length === 0) {
      await db.insert(savedRecipesTable).values({
        userId: user.id,
        recipeId
      });
      isSaved = true;
    } else {
      await db.delete(savedRecipesTable)
        .where(and(eq(savedRecipesTable.userId, user.id), eq(savedRecipesTable.recipeId, recipeId)));
    }

    // Get all updated saved IDs
    const saved = await db.select().from(savedRecipesTable).where(eq(savedRecipesTable.userId, user.id));
    const savedIds = saved.map(s => s.recipeId);

    res.json({ success: true, isSaved, savedIds });
  } catch (err: any) {
    console.error("Toggle save recipe exception:", err);
    res.status(500).json({ success: false, error: "خطا در تغییر وضعیت ذخیره سازی غذا." });
  }
});

// --- Admin Control Endpoints ---

// 1.6 Get Customizable Prompts
app.get("/api/admin/prompts", requireAuth, requireAdmin, (req, res) => {
  res.json({ success: true, prompts: getPrompts() });
});

// 1.7 Update Customizable Prompts
app.post("/api/admin/prompts", requireAuth, requireAdmin, (req, res) => {
  const { prompts } = req.body;
  if (!prompts) {
    return res.status(400).json({ success: false, error: "اطلاعات پرامپت‌ها نامعتبر است." });
  }

  cachedPrompts = prompts;
  const serialized = JSON.stringify(prompts, null, 2);
  const promptsPath = path.join(process.cwd(), "prompts_db.json");
  try {
    fs.writeFileSync(promptsPath, serialized, "utf-8");
    res.json({ success: true, message: "پرامپت‌های هوش مصنوعی با موفقیت به‌روزرسانی شدند." });
  } catch {
    try {
      fs.writeFileSync("/tmp/prompts_db.json", serialized, "utf-8");
      res.json({ success: true, message: "پرامپت‌های هوش مصنوعی با موفقیت به‌روزرسانی شدند." });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message || "خطا در ذخیره‌سازی پرامپت‌ها" });
    }
  }
});

// 1.8 Add or Edit Recipe (Admin Control Content)
app.post("/api/admin/recipes", requireAuth, requireAdmin, async (req, res) => {
  try {
    const { recipe } = req.body;
    if (!recipe || !recipe.name || !recipe.ingredients) {
      return res.status(400).json({ success: false, error: "اطلاعات دستور پخت ناقص است." });
    }

    if (!isSafeImageUrl(recipe.image)) {
      return res.status(400).json({ success: false, error: "آدرس یا فرمت تصویر معتبر نیست." });
    }

    const recipeId = recipe.id || "recipe-" + Date.now();
    const cleanLabel = (recipe.priceTierLabel || "").replace(/\$/g, "") || "متوسط (ریال)";

    const existing = await db.select().from(recipesTable).where(eq(recipesTable.id, recipeId)).limit(1);
    
    const recipeValues = {
      id: recipeId,
      name: recipe.name,
      nameEn: recipe.nameEn || "",
      category: recipe.category,
      duration: Number(recipe.duration) || 0,
      priceTier: recipe.priceTier,
      priceTierLabel: cleanLabel,
      ingredients: recipe.ingredients,
      instructions: recipe.instructions,
      description: recipe.description,
      image: recipe.image,
      difficulty: recipe.difficulty,
      servings: Number(recipe.servings) || 4,
      calories: Number(recipe.calories) || null,
      priceTierValue: recipe.priceTierValue || null,
    };

    if (existing.length > 0) {
      await db.update(recipesTable)
        .set(recipeValues)
        .where(eq(recipesTable.id, recipeId));
    } else {
      await db.insert(recipesTable).values(recipeValues);
    }

    res.json({ success: true, message: "دستور پخت با موفقیت ذخیره شد." });
  } catch (err: any) {
    console.error("Admin save recipe exception:", err);
    res.status(500).json({ success: false, error: err.message || "خطا در ذخیره‌سازی دستور پخت" });
  }
});

// 1.9 Delete Recipe (Admin Control Content)
app.delete("/api/admin/recipes/:id", requireAuth, requireAdmin, async (req, res) => {
  try {
    const recipeId = req.params.id;
    console.log(`[Admin DB] Received request to delete recipe with ID: ${recipeId}`);
    if (!recipeId) {
      return res.status(400).json({ success: false, error: "شناسه دستور پخت معتبر نیست." });
    }

    await db.delete(recipesTable).where(eq(recipesTable.id, recipeId));
    
    // Fetch remaining recipes to return
    const remainingRecipes = await db.select().from(recipesTable);

    res.json({ success: true, message: "دستور پخت با موفقیت حذف شد.", recipes: remainingRecipes });
  } catch (err: any) {
    console.error("Admin delete recipe exception:", err);
    res.status(500).json({ success: false, error: err.message || "خطا در حذف دستور پخت" });
  }
});

// 1. API: Health Check
app.get("/api/health", (req, res) => {
  res.json({ status: "ok", aiConfigured: isAiConfigured(), time: new Date().toISOString() });
});

// 1.4 AI Readiness Status Check (Never exposes keys, only readiness boolean)
app.get("/api/ai/status", async (req, res) => {
  try {
    const authUser = await getAuthenticatedUser(req);
    const aiConfigured = isAiConfigured();
    res.json({
      success: true,
      aiConfigured,
      authenticated: Boolean(authUser),
      canUseAi: Boolean(authUser) && aiConfigured,
    });
  } catch (err) {
    res.status(500).json({ success: false, aiConfigured: false, authenticated: false, canUseAi: false });
  }
});

// 1.5 API: Welcome Message (Called on homepage initial mount to verify backend is active)
app.get("/api/welcome", (req, res) => {
  const aiConfigured = isAiConfigured();
  res.json({ 
    success: true, 
    aiConfigured,
    message: aiConfigured
      ? "اتصال موفق به سرور همسفره! سرویس هوشمند هوش‌مصنوعی آماده به کار است."
      : "اتصال موفق به سرور همسفره! برای استفاده از هوش مصنوعی، کلید Gemini را در تنظیمات حساب خود وارد کنید.",
    timestamp: new Date().toISOString() 
  });
});

// 1.8 API: Get All Recipes (Fetch dynamically from the persistent database)
app.get("/api/recipes", async (req, res) => {
  try {
    const allRecipes = await db.select().from(recipesTable);
    res.json({ success: true, recipes: allRecipes.map(({ createdByUid: _createdByUid, ...recipe }) => recipe) });
  } catch (err: any) {
    console.error("Fetch all recipes exception:", err);
    res.status(500).json({ success: false, error: "خطا در دریافت لیست غذاها از پایگاه داده." });
  }
});

// 2. API: Assistant Chat (Cook companions)
app.post("/api/gemini/chat", requireAuth, async (req, res) => {
  try {
    if (!isAiConfigured(req)) {
      return res.status(503).json({ success: false, code: "AI_NOT_CONFIGURED", error: "برای استفاده از هوش مصنوعی، کلید Gemini را در تنظیمات حساب خود وارد کنید." });
    }
    const { message, history } = req.body;
    const language = getAiResponseLanguage(req);
    const ai = getGemini(req);

    const formattedHistory = (history || []).map((msg: any) => ({
      role: msg.role === "user" ? "user" : "model",
      parts: [{ text: msg.text }],
    }));

    // Generate rich conversational response
    const response = await generateContentWithRetry(ai, {
      contents: [
        ...formattedHistory,
        { role: "user", parts: [{ text: message }] }
      ],
      config: {
        systemInstruction: `You are "سرآشپز هم‌سفره" (HamSofre AI Chef), a warm, supportive, and knowledgeable master chef specializing in Persian culinary tradition.
Your task is to help users cook amazing food using the ingredients they have at home.
1. ALWAYS communicate primarily in a friendly, enthusiastic ${language === "en" ? "English" : "Persian"} language (with occasional English titles or culinary names where helpful).
2. Give clear, polite, and practical cooking advice, suggesting cooking techniques, spices (turmeric, saffron, sumac), and chef tips.
3. Be supportive of dietary requests (e.g., vegetarian versions of traditional Persian dishes).
4. Recommend exact proportions and alternative ingredient replacements if they are missing any item.
${getAiResponseLanguageInstruction(language)}`,
      },
    });

    const rawReply = response.text || (language === "en" ? "Sorry, something went wrong. Please try again." : "ببخشید، خطایی در پاسخ‌دهی پیش آمد. لطفاً دوباره تلاش کنید.");
    const replyObj = await ensureCleanPersianJson(ai, { reply: rawReply });
    res.json({ reply: replyObj.reply });
  } catch (error: any) {
    console.error("Gemini Chat Error:", error);
    res.status(500).json({ error: error.message || "Failed to process chat request" });
  }
});

// 3. API: Weekly Meal Planner
app.post("/api/gemini/meal-plan", requireAuth, async (req, res) => {
  try {
    if (!isAiConfigured(req)) {
      return res.status(503).json({ success: false, code: "AI_NOT_CONFIGURED", error: "برای استفاده از هوش مصنوعی، کلید Gemini را در تنظیمات حساب خود وارد کنید." });
    }
    const authUser = (req as any).authUser;
    const userId = authUser.uid;
    const { ingredients, preferences, servings } = req.body;
    const language = getAiResponseLanguage(req);
    const ai = getGemini(req);
    const configPrompts = getPrompts();

    const ingredientsText = typeof ingredients === "string" && ingredients.trim()
      ? ingredients.trim()
      : "None specified — choose varied, balanced Iranian household staples";
    const preferencesText = typeof preferences === "string" && preferences.trim()
      ? preferences.trim()
      : "traditional Persian";

    let additionalHistoryDirective = "";
    const isReuse = isExplicitReuseRequest(ingredients) || isExplicitReuseRequest(preferences);
    if (userId && !isReuse) {
      const suggestedDishes = await getSuggestedDishesForUser(userId);
      if (suggestedDishes.length > 0) {
        additionalHistoryDirective = `\n- IMPORTANT: The user has already been suggested the following dishes: [${suggestedDishes.join(", ")}]. You MUST NOT suggest any of these dishes in this new weekly meal plan. Offer fresh, non-duplicate options that are different from this list.`;
      }
    }

    const prompt = `${configPrompts.mealPlanPrompt}
- Ingredients available in the house: "${ingredientsText}"
- Dietary preferences or notes: "${preferencesText}"
- Target serving size: "${servings || '4 نفر'}"${additionalHistoryDirective}
- Output must strictly be a valid JSON array of daily meals. ${getAiResponseLanguageInstruction(language)}`;

    const response = await generateContentWithRetry(ai, {
      contents: prompt,
      config: {
        systemInstruction: `${configPrompts.mealPlanSystem}\n\n${getAiResponseLanguageInstruction(language)}`,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              day: {
                type: Type.STRING,
                description: language === "en" ? "Day of the week in English" : "Day of the week in Persian (شنبه, یکشنبه, دوشنبه, سه شنبه, چهارشنبه, پنجشنبه, جمعه)"
              },
              mealName: {
                type: Type.STRING,
                description: language === "en" ? "Authentic or suggested dish name in English" : "Authentic or suggested dish name in Persian (e.g., زرشک پلو با مرغ)"
              },
              mealNameEn: {
                type: Type.STRING,
                description: "English name of the dish (e.g., Zereshk Polo with Chicken)"
              },
              type: {
                type: Type.STRING,
                description: language === "en" ? "Meal type: Lunch or Dinner" : "Meal type: 'نهار' or 'شام'"
              },
              description: {
                type: Type.STRING,
                description: language === "en" ? "English description, cooking details, and helpful tips" : "Persian description, details and helpful tip on matching user ingredients"
              },
              ingredients: {
                type: Type.ARRAY,
                items: {
                  type: Type.STRING
                },
                description: language === "en" ? "Ingredients list in English" : "Mandatory ingredients list for making this meal"
              },
              prepTime: {
                type: Type.STRING,
                description: language === "en" ? "Prep and cook time in English (e.g. '45 min')" : "Prep & Cook time in Persian (e.g. '۴۵ دقیقه')"
              }
            },
            required: ["day", "mealName", "mealNameEn", "type", "description", "ingredients", "prepTime"]
          }
        },
      },
    });

    const rawPlan = JSON.parse(response.text || "[]");
    const parsedPlan = Array.isArray(rawPlan) ? await ensureCleanPersianJson(ai, rawPlan) : [];

    // Save newly generated meal plan to user history
    if (userId && Array.isArray(parsedPlan) && parsedPlan.length > 0) {
      try {
        await db.insert(generatedHistoryTable).values({
          userId: userId,
          type: 'meal_plan',
          inputQuery: `ingredients: ${ingredientsText}, preferences: ${preferencesText}`,
          outputData: parsedPlan
        });
        console.log(`Saved newly generated meal plan to user history for user: ${userId}`);
      } catch (saveErr) {
        console.error("Error saving meal plan to generated history:", saveErr);
      }
    }

    res.json({ success: true, plan: parsedPlan });
  } catch (error: any) {
    console.error("Gemini Meal Planner Error:", error);
    res.status(500).json({ error: error.message || "خطا در تولید برنامه غذایی هفتگی با هوش مصنوعی." });
  }
});

// 3.1 API: Swap Single Day Meal with AI
app.post("/api/gemini/swap-meal", requireAuth, async (req, res) => {
  try {
    if (!isAiConfigured(req)) {
      return res.status(503).json({ success: false, code: "AI_NOT_CONFIGURED", error: "برای استفاده از هوش مصنوعی، کلید Gemini را در تنظیمات حساب خود وارد کنید." });
    }
    const authUser = (req as any).authUser;
    const userId = authUser.uid;
    const { day, mealType, ingredients, preferences, servings, currentPlanMeals } = req.body;
    const language = getAiResponseLanguage(req);

    if (!day || typeof day !== "string") {
      return res.status(400).json({ success: false, error: "روز هفته مشخص نشده است." });
    }

    const ai = getGemini(req);
    const configPrompts = getPrompts();

    const suggestedDishes = await getSuggestedDishesForUser(userId);
    const excludeSet = new Set<string>(suggestedDishes);
    if (Array.isArray(currentPlanMeals)) {
      for (const m of currentPlanMeals) {
        if (typeof m === "string" && m.trim()) excludeSet.add(m.trim());
      }
    }
    const excludeDirective = excludeSet.size > 0
      ? `\n- Do NOT suggest any of these dishes: [${Array.from(excludeSet).join(", ")}].`
      : "";

    const ingredientsText = typeof ingredients === "string" && ingredients.trim()
      ? ingredients.trim()
      : "Iranian pantry staples";
    const preferencesText = typeof preferences === "string" && preferences.trim()
      ? preferences.trim()
      : "traditional Persian";

    const prompt = `Suggest a single fresh, delicious Persian or Middle-Eastern dish for "${day}" (${mealType || (language === "en" ? "Lunch" : "نهار")}) as a replacement meal in a weekly plan.
- Ingredients available: "${ingredientsText}"
- Dietary preferences: "${preferencesText}"
- Serving size: "${servings || "4 نفر"}"${excludeDirective}
- ${getAiResponseLanguageInstruction(language)}`;

    const response = await generateContentWithRetry(ai, {
      contents: prompt,
      config: {
        systemInstruction: `${configPrompts.mealPlanSystem}\n\n${getAiResponseLanguageInstruction(language)}`,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            day: { type: Type.STRING, description: language === "en" ? "Day name in English" : "Day name in Persian" },
            mealName: { type: Type.STRING, description: language === "en" ? "Dish name in English" : "Dish name in Persian" },
            mealNameEn: { type: Type.STRING, description: "English name of the dish" },
            type: { type: Type.STRING, description: language === "en" ? "Meal type: Lunch or Dinner" : "Meal type: 'نهار' or 'شام'" },
            description: { type: Type.STRING, description: language === "en" ? "Short description and cooking tip in English" : "Short Persian description and cooking tip" },
            ingredients: { type: Type.ARRAY, items: { type: Type.STRING }, description: language === "en" ? "Ingredients list in English" : "Ingredients list in Persian" },
            prepTime: { type: Type.STRING, description: language === "en" ? "Prep time in English (e.g. '45 min')" : "Prep time in Persian (e.g. '۴۵ دقیقه')" }
          },
          required: ["day", "mealName", "mealNameEn", "type", "description", "ingredients", "prepTime"]
        }
      }
    });

    const parsedMeal = await ensureCleanPersianJson(ai, JSON.parse(response.text || "{}"));
    parsedMeal.day = day;
    if (!parsedMeal.type) parsedMeal.type = mealType || "نهار";

    try {
      await db.insert(generatedHistoryTable).values({
        userId,
        type: "meal_plan",
        inputQuery: `swap day=${day}, ingredients=${ingredientsText}, preferences=${preferencesText}`,
        outputData: [parsedMeal]
      });
    } catch (saveErr) {
      console.error("Error saving swapped meal to history:", saveErr);
    }

    res.json({ success: true, meal: parsedMeal });
  } catch (error: any) {
    console.error("Gemini Swap Meal Error:", error);
    res.status(500).json({ success: false, error: error.message || "خطا در جایگزینی غذا با هوش مصنوعی." });
  }
});

// 3.5 API: AI Recipe Generation (Searches database first, falls back to AI, and saves newly generated ones)
app.post("/api/gemini/generate-recipe", requireAuth, async (req, res) => {
  try {
    if (!isAiConfigured(req)) {
      return res.status(503).json({ success: false, code: "AI_NOT_CONFIGURED", error: "برای استفاده از هوش مصنوعی، کلید Gemini را در تنظیمات حساب خود وارد کنید." });
    }
    const authUser = (req as any).authUser;
    const userId = authUser.uid;
    const { query } = req.body;
    const language = getAiResponseLanguage(req);
    if (!query || typeof query !== "string") {
      return res.status(400).json({ error: "Query is required" });
    }

    const isReuse = isExplicitReuseRequest(query);
    let suggestedDishes: string[] = [];
    if (userId && !isReuse) {
      suggestedDishes = await getSuggestedDishesForUser(userId);
    }

    const databaseRecipes = await db.select().from(recipesTable);

    // Filter out recipes already suggested to this user
    const filteredRecipes = databaseRecipes.filter(r => {
      if (suggestedDishes.length === 0) return true;
      const nameMatch = suggestedDishes.some(sd => sd.toLowerCase() === r.name.toLowerCase().trim() || sd.toLowerCase() === (r.nameEn || "").toLowerCase().trim());
      return !nameMatch;
    });

    // Look database first
    const databaseMatch = findClosestRecipe(query, filteredRecipes);
    if (databaseMatch) {
      console.log(`Database Hit! Found matching fresh recipe: ${databaseMatch.name}`);
      
      // Save this hit to history so we track that we suggested it again
      if (userId) {
        try {
          await db.insert(generatedHistoryTable).values({
            userId,
            type: 'recipe',
            inputQuery: query,
            outputData: databaseMatch
          });
        } catch (saveErr) {
          console.error("Error saving database match to history:", saveErr);
        }
      }

      return res.json({ 
        success: true, 
        recipe: databaseMatch, 
        source: "database" 
      });
    }

    // Recipe not in database, generate a new one with Gemini
    console.log(`Database Miss! Generating recipe with Gemini for: "${query}"`);
    const ai = getGemini(req);
    const configPrompts = getPrompts();

    let additionalHistoryDirective = "";
    if (suggestedDishes.length > 0) {
      additionalHistoryDirective = `\n- IMPORTANT: The user has already been suggested the following dishes: [${suggestedDishes.join(", ")}]. You MUST NOT suggest any of these dishes. Suggest a completely fresh, different, and non-duplicate Persian recipe.`;
    }

    const prompt = `${configPrompts.recipePrompt}
    User Request: "${query}".${additionalHistoryDirective}
    Provide a single authentic, delicious, and highly structured Persian dish recipe that perfectly matches or suggests a recipe using the ingredients provided.
    ${getAiResponseLanguageInstruction(language)}`;

    const response = await generateContentWithRetry(ai, {
      contents: prompt,
      config: {
        systemInstruction: `${configPrompts.recipeSystem}\n\n${getAiResponseLanguageInstruction(language)}`,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            id: {
              type: Type.STRING,
              description: "Kebab-cased unique English safe string id (e.g., 'saffron-tahchin')"
            },
            name: {
              type: Type.STRING,
              description: language === "en" ? "Name of the dish in English" : "Name of the dish in Persian (e.g., ته چین مرغ زعفرانی)"
            },
            nameEn: {
              type: Type.STRING,
              description: "English transliteration of the dish name (e.g., Chicken Saffron Tahchin)"
            },
            imageKeyword: {
              type: Type.STRING,
              description: "General category word for images: 'stew', 'rice', 'kebab', 'dessert', 'soup', 'salad', 'bread'"
            },
            category: {
              type: Type.STRING,
              description: "Must be one of: 'dessert', 'healthy', 'quick', 'budget'"
            },
            duration: {
              type: Type.INTEGER,
              description: "Preparation + cooking time in minutes (e.g., 50)"
            },
            priceTier: {
              type: Type.STRING,
              description: "Must be one of: 'cheap', 'medium', 'premium'"
            },
            priceTierLabel: {
              type: Type.STRING,
              description: language === "en" ? "Price label in English (e.g., 'Budget', 'Moderate', 'Premium')" : "Persian price label (e.g., 'ارزان (ریال)', 'متوسط (ریال)', 'مجلسی (ریال)')"
            },
            ingredients: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: language === "en" ? "Standard culinary ingredients in English with measurements" : "Standard culinary ingredients in Persian with measurements (e.g. '۳ عدد بادمجان')"
            },
            instructions: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: language === "en" ? "Detailed step-by-step cooking guide in English" : "Exceedingly detailed step-by-step cooking guide in Persian"
            },
            description: {
              type: Type.STRING,
              description: language === "en" ? "Appetizing description of this dish in English (about 2 sentences)" : "A highly appetizing, dramatic, and historic culinary description of this dish in Persian (about 2 sentences)"
            },
            difficulty: {
              type: Type.STRING,
              description: "Must be one of: 'آسان', 'متوسط', 'سخت'"
            },
            servings: {
              type: Type.INTEGER,
              description: "Number of standard servings"
            },
            calories: {
              type: Type.INTEGER,
              description: "Aggressive calorie value estimated for this serving size"
            },
            matchPercentage: {
              type: Type.INTEGER,
              description: "Closeness rating of search match (e.g. 75 to 100)"
            }
          },
          required: [
            "id",
            "name",
            "nameEn",
            "imageKeyword",
            "category",
            "duration",
            "priceTier",
            "priceTierLabel",
            "ingredients",
            "instructions",
            "description",
            "difficulty",
            "servings",
            "calories",
            "matchPercentage"
          ]
        },
      }
    });

    const parsedRecipe = await ensureCleanPersianJson(ai, JSON.parse(response.text || "{}"));
    
    // Map beautiful Unsplash images based on the returned imageKeyword
    let matchedImage = "https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&q=80&w=600"; // default gourmet cooked
    const kw = (parsedRecipe.imageKeyword || "").toLowerCase();
    
    if (kw.includes("rice") || kw.includes("tah") || kw.includes("polo")) {
      matchedImage = "https://images.unsplash.com/photo-1590080875515-8a3a8dc5735e?auto=format&fit=crop&q=80&w=600"; // Saffron rice/Sholezard look
    } else if (kw.includes("kebab") || kw.includes("chicken") || kw.includes("gush") || kw.includes("meat")) {
      matchedImage = "https://images.unsplash.com/photo-1626700051175-6518c4793f06?auto=format&fit=crop&q=80&w=600"; // meat/chicken stew/kebabs
    } else if (kw.includes("soup") || kw.includes("ash") || kw.includes("abgoosht")) {
      matchedImage = "https://images.unsplash.com/photo-1541518763669-27fef04b14ea?auto=format&fit=crop&q=80&w=600"; // Kashk bademjan / bowl
    } else if (kw.includes("salad") || kw.includes("healthy") || kw.includes("vegetable")) {
      matchedImage = "https://images.unsplash.com/photo-1540420773420-3366772f4999?auto=format&fit=crop&q=80&w=600"; // salad
    } else if (kw.includes("dessert") || kw.includes("sweet") || kw.includes("shirini")) {
      matchedImage = "https://images.unsplash.com/photo-1590080875515-8a3a8dc5735e?auto=format&fit=crop&q=80&w=600"; // Sholezard
    }

    const completeRecipe = {
      ...parsedRecipe,
      image: matchedImage
    };

    // Shared recipe records remain Persian so an English request cannot change what Persian users see.
    if (language === "fa") {
      try {
        const cleanLabel = (completeRecipe.priceTierLabel || "").replace(/\$/g, "") || "متوسط (ریال)";
        await db.insert(recipesTable).values({
          id: completeRecipe.id,
          name: completeRecipe.name,
          nameEn: completeRecipe.nameEn || '',
          category: completeRecipe.category || 'healthy',
          duration: Number(completeRecipe.duration) || 30,
          priceTier: completeRecipe.priceTier || 'medium',
          priceTierLabel: cleanLabel,
          ingredients: completeRecipe.ingredients || [],
          instructions: completeRecipe.instructions || [],
          description: completeRecipe.description || '',
          image: completeRecipe.image,
          difficulty: completeRecipe.difficulty || 'متوسط',
          servings: Number(completeRecipe.servings) || 4,
          calories: Number(completeRecipe.calories) || null,
          priceTierValue: completeRecipe.priceTierValue || null,
        }).onConflictDoNothing();
        console.log(`Saved newly generated recipe to database: ${completeRecipe.name}`);
      } catch (saveErr) {
        console.error("Failed to save generated recipe to database:", saveErr);
      }
    }

    // Save to user generated history as well
    if (userId) {
      try {
        await db.insert(generatedHistoryTable).values({
          userId: userId,
          type: 'recipe',
          inputQuery: query,
          outputData: completeRecipe
        });
        console.log(`Saved newly generated recipe to user history: ${completeRecipe.name} for user ${userId}`);
      } catch (historySaveErr) {
        console.error("Failed to save recipe to user history:", historySaveErr);
      }
    }

    res.json({ success: true, recipe: completeRecipe, source: "generated" });
  } catch (error: any) {
    console.error("Gemini Generate Recipe Error:", error);
    res.status(500).json({ error: error.message || "Failed to generate dynamic recipe" });
  }
});

// 3.6 API: Calorie Analysis of Food Image
app.post("/api/gemini/analyze-calorie", requireAuth, async (req, res) => {
  try {
    if (!isAiConfigured(req)) {
      return res.status(503).json({ success: false, code: "AI_NOT_CONFIGURED", error: "برای استفاده از هوش مصنوعی، کلید Gemini را در تنظیمات حساب خود وارد کنید." });
    }
    const { image } = req.body; // base64 representation of image
    const language = getAiResponseLanguage(req);
    if (!image) {
      return res.status(400).json({ error: "Image data is required" });
    }

    // Extract mime type and actual base64 content
    const match = image.match(/^data:([^;]+);base64,(.+)$/);
    if (!match) {
      return res.status(400).json({ error: "Invalid image format. Must be Base64 data URL." });
    }

    const mimeType = match[1];
    const base64Data = match[2];

    const ai = getGemini(req);
    const configPrompts = getPrompts();

    const prompt = `${configPrompts.caloriePrompt}\n\n${getAiResponseLanguageInstruction(language)}`;

    const response = await generateContentWithRetry(ai, {
      contents: [
        {
          inlineData: {
            data: base64Data,
            mimeType: mimeType
          }
        },
        prompt
      ],
      config: {
        systemInstruction: `${configPrompts.calorieSystem}\n\n${getAiResponseLanguageInstruction(language)}`,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            foodName: {
              type: Type.STRING,
              description: language === "en" ? "Name of the dish or food in English" : "Name of the dish or food in Persian (e.g., زرشک پلو با مرغ)"
            },
            description: {
              type: Type.STRING,
              description: language === "en" ? "A friendly, healthy description of what is seen in the image in English (about 1-2 sentences)" : "A friendly, healthy description of what is seen in the image in Persian (about 1-2 sentences)"
            },
            calories: {
              type: Type.INTEGER,
              description: "Estimated calorie count for the entire plate/serving shown"
            },
            protein: {
              type: Type.STRING,
              description: language === "en" ? "Estimated protein in grams (e.g. '28 g')" : "Estimated protein in grams (e.g. '۲۸ گرم')"
            },
            carbs: {
              type: Type.STRING,
              description: language === "en" ? "Estimated carbohydrates in grams (e.g. '42 g')" : "Estimated carbohydrates in grams (e.g. '۴۲ گرم')"
            },
            fat: {
              type: Type.STRING,
              description: language === "en" ? "Estimated fats in grams (e.g. '14 g')" : "Estimated fats in grams (e.g. '۱۴ گرم')"
            },
            healthVerdict: {
              type: Type.STRING,
              description: language === "en" ? "Nutritional review, chef's healthy cooking tips, or alternatives in English" : "Nutritional review, chef's healthy cooking tips, or alternatives in Persian"
            }
          },
          required: ["foodName", "description", "calories", "protein", "carbs", "fat", "healthVerdict"]
        }
      }
    });

    const parsedResult = await ensureCleanPersianJson(ai, JSON.parse(response.text || "{}"));
    res.json({ success: true, analysis: parsedResult });
  } catch (error: any) {
    console.error("Gemini Calorie Analysis Error:", error);
    res.status(500).json({ error: error.message || "Failed to analyze food calorie" });
  }
});

// 3.7 API: Smart Refrigerator / Ingredient Image Analysis
app.post("/api/gemini/analyze-fridge", requireAuth, async (req, res) => {
  try {
    if (!isAiConfigured(req)) {
      return res.status(503).json({ success: false, code: "AI_NOT_CONFIGURED", error: "برای استفاده از هوش مصنوعی، کلید Gemini را در تنظیمات حساب خود وارد کنید." });
    }
    const { image } = req.body;
    const language = getAiResponseLanguage(req);
    if (!image) {
      return res.status(400).json({ error: "Image data is required" });
    }

    const match = image.match(/^data:([^;]+);base64,(.+)$/);
    if (!match) {
      return res.status(400).json({ error: "Invalid image format. Must be Base64 data URL." });
    }

    const mimeType = match[1];
    const base64Data = match[2];

    const ai = getGemini(req);
    const configPrompts = getPrompts();

    const prompt = `${configPrompts.fridgePrompt}\n\n${getAiResponseLanguageInstruction(language)}`;

    const response = await generateContentWithRetry(ai, {
      contents: [
        {
          inlineData: {
            data: base64Data,
            mimeType: mimeType
          }
        },
        prompt
      ],
      config: {
        systemInstruction: `${configPrompts.fridgeSystem}\n\n${getAiResponseLanguageInstruction(language)}`,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            detectedIngredients: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: language === "en" ? "List of all ingredients detected in the image in English" : "List of all ingredients detected in the image in Persian (e.g., 'گوجه فرنگی', 'تخم مرغ', 'کره')"
            },
            suggestedDishes: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  name: {
                    type: Type.STRING,
                    description: language === "en" ? "English name of the suggested dish" : "Persian name of the suggested dish"
                  },
                  nameEn: {
                    type: Type.STRING,
                    description: "English name of the suggested dish"
                  },
                  description: {
                    type: Type.STRING,
                    description: language === "en" ? "Details on how to prepare this with detected items in English" : "Details on how to prepare this with detected items in Persian"
                  },
                  calories: {
                    type: Type.INTEGER,
                    description: "Estimated calorie count"
                  },
                  matchingIngredients: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                    description: "Ingredients for this dish that are ALREADY present/detected in the image"
                  },
                  missingIngredients: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                    description: "Missing items/shopping order list needed to cook this dish"
                  },
                  prepTime: {
                    type: Type.STRING,
                    description: language === "en" ? "Cooking time (e.g. '30 min')" : "Cooking time (e.g. '۳۰ دقیقه')"
                  }
                },
                required: ["name", "nameEn", "description", "calories", "matchingIngredients", "missingIngredients", "prepTime"]
              }
            }
          },
          required: ["detectedIngredients", "suggestedDishes"]
        }
      }
    });

    const parsedResult = await ensureCleanPersianJson(ai, JSON.parse(response.text || "{}"));
    res.json({ success: true, analysis: parsedResult });
  } catch (error: any) {
    console.error("Gemini Fridge Analysis Error:", error);
    res.status(500).json({ error: error.message || "Failed to analyze refrigerator ingredients" });
  }
});

// 4. Vite Dev Middleware & Static Client Build serving
async function startServer() {
  // Seed the PostgreSQL database with default recipes if empty
  await ensureSeeded();

  if (process.env.NODE_ENV !== "production") {
    const vitePkg = "vite";
    const { createServer: createViteServer } = await import(vitePkg);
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

if (process.env.VERCEL !== "1") {
  startServer();
}

export default app;
