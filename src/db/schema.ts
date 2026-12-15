import { relations } from 'drizzle-orm';
import { integer, pgTable, serial, text, timestamp, jsonb } from 'drizzle-orm/pg-core';

// Define the 'users' table
export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(), // Firebase Auth UID or Custom User ID
  email: text('email').notNull(),
  password: text('password'), // Plain text or hashed password
  dietaryPreferences: text('dietary_preferences'), // Dietary preferences
  name: text('name'),
  role: text('role').default('user').notNull(), // 'admin' (manager) or 'user'
  createdAt: timestamp('created_at').defaultNow(),
});

// Define the 'recipes' table
export const recipes = pgTable('recipes', {
  id: text('id').primaryKey(), // unique slug identifier
  name: text('name').notNull(),
  nameEn: text('name_en').notNull(),
  category: text('category').notNull(), // 'dessert' | 'healthy' | 'quick' | 'budget'
  duration: integer('duration').notNull(),
  priceTier: text('price_tier').notNull(), // 'cheap' | 'medium' | 'premium'
  priceTierLabel: text('price_tier_label').notNull(),
  ingredients: jsonb('ingredients').$type<string[]>().notNull(),
  instructions: jsonb('instructions').$type<string[]>().notNull(),
  description: text('description').notNull(),
  image: text('image').notNull(),
  difficulty: text('difficulty').notNull(), // 'آسان' | 'متوسط' | 'سخت'
  servings: integer('servings').notNull(),
  calories: integer('calories'),
  priceTierValue: integer('price_tier_value'),
  createdByUid: text('created_by_uid'),
  createdAt: timestamp('created_at').defaultNow(),
});

// Define the 'saved_recipes' junction table
export const savedRecipes = pgTable('saved_recipes', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  recipeId: text('recipe_id')
    .references(() => recipes.id, { onDelete: 'cascade' })
    .notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

// Define the 'generated_history' table to keep track of AI generated recipes and weekly meal plans
export const generatedHistory = pgTable('generated_history', {
  id: serial('id').primaryKey(),
  userId: text('user_id').notNull(), // User's uid
  type: text('type').notNull(), // 'recipe' | 'meal_plan'
  inputQuery: text('input_query'), // Input ingredients or query used
  outputData: jsonb('output_data').notNull(), // JSON structure of the generated item
  createdAt: timestamp('created_at').defaultNow(),
});

// Define relations for 'users' table
export const usersRelations = relations(users, ({ many }) => ({
  savedRecipes: many(savedRecipes),
}));

// Define relations for 'recipes' table
export const recipesRelations = relations(recipes, ({ many }) => ({
  savedBy: many(savedRecipes),
}));

// Define relations for 'saved_recipes' table
export const savedRecipesRelations = relations(savedRecipes, ({ one }) => ({
  user: one(users, {
    fields: [savedRecipes.userId],
    references: [users.id],
  }),
  recipe: one(recipes, {
    fields: [savedRecipes.recipeId],
    references: [recipes.id],
  }),
}));
