import { db, pool } from './index.js';
import { recipes } from './schema.js';
import fs from 'fs';
import path from 'path';

export async function ensureDatabaseSchema() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      uid TEXT NOT NULL UNIQUE,
      email TEXT NOT NULL,
      password TEXT,
      dietary_preferences TEXT,
      name TEXT,
      role TEXT NOT NULL DEFAULT 'user',
      created_at TIMESTAMP DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS recipes (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      name_en TEXT NOT NULL,
      category TEXT NOT NULL,
      duration INTEGER NOT NULL,
      price_tier TEXT NOT NULL,
      price_tier_label TEXT NOT NULL,
      ingredients JSONB NOT NULL,
      instructions JSONB NOT NULL,
      description TEXT NOT NULL,
      image TEXT NOT NULL,
      difficulty TEXT NOT NULL,
      servings INTEGER NOT NULL,
      calories INTEGER,
      price_tier_value INTEGER,
      created_by_uid TEXT,
      created_at TIMESTAMP DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS saved_recipes (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      recipe_id TEXT NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
      created_at TIMESTAMP DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS generated_history (
      id SERIAL PRIMARY KEY,
      user_id TEXT NOT NULL,
      type TEXT NOT NULL,
      input_query TEXT,
      output_data JSONB NOT NULL,
      created_at TIMESTAMP DEFAULT NOW()
    );
  `);
  await pool.query(`ALTER TABLE recipes ADD COLUMN IF NOT EXISTS calories INTEGER;`);
  await pool.query(`ALTER TABLE recipes ADD COLUMN IF NOT EXISTS created_by_uid TEXT;`);
  await pool.query(`
    UPDATE recipes SET image = CASE id
      WHEN 'ghormeh-sabzi' THEN '/images/ghormeh-sabzi.jpg'
      WHEN 'zereshk-polo' THEN '/images/zereshk-polo.jpg'
      WHEN 'kuku-sabzi' THEN '/images/kuku-sabzi.jpg'
      WHEN 'tahdig' THEN '/images/tahdig.jpg'
      ELSE ''
    END
    WHERE created_by_uid IS NULL
      AND id IN ('ghormeh-sabzi', 'zereshk-polo', 'kuku-sabzi', 'kashk-bademjan', 'fesenjan',
                 'sholezard', 'mirza-ghasemi', 'gheymeh-polo', 'kabab-koobideh')
      AND image LIKE '%images.unsplash.com%';
  `);
  await pool.query(`ALTER TABLE users ALTER COLUMN role SET DEFAULT 'user';`);
  await pool.query(`ALTER TABLE users DROP COLUMN IF EXISTS gemini_api_key_encrypted;`);
}

export async function seedDatabase() {
  try {
    await ensureDatabaseSchema();
    const existing = await db.select().from(recipes).limit(1);
    if (existing.length === 0) {
      console.log("[Seeder] Recipes table is empty. Seeding from recipes_db.json...");
    } else {
      console.log("[Seeder] Recipes table is already seeded.");
    }

    const dbPath = path.join(process.cwd(), "recipes_db.json");
    if (!fs.existsSync(dbPath)) {
      console.warn("[Seeder] recipes_db.json not found, skipping seed.");
      return;
    }

    const parsedRecipes = JSON.parse(fs.readFileSync(dbPath, "utf-8"));
    const seedValues = parsedRecipes.map((recipe: any) => ({
      id: recipe.id,
      name: recipe.name,
      nameEn: recipe.nameEn || "",
      category: recipe.category,
      duration: Number(recipe.duration) || 0,
      priceTier: recipe.priceTier,
      priceTierLabel: (recipe.priceTierLabel || "").replace(/\$/g, "") || "متوسط (ریال)",
      ingredients: recipe.ingredients,
      instructions: recipe.instructions,
      description: recipe.description,
      image: recipe.image,
      difficulty: recipe.difficulty,
      servings: Number(recipe.servings) || 4,
      calories: Number(recipe.calories) || null,
      priceTierValue: recipe.priceTierValue || null,
    }));
    await db.insert(recipes).values(seedValues).onConflictDoNothing();
    if (existing.length === 0) {
      console.log("[Seeder] Seeding completed successfully!");
    }
  } catch (err) {
    console.error("[Seeder] Error during database seeding:", err);
  }
}
