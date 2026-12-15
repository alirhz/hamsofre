export interface Recipe {
  id: string;
  name: string;
  nameEn: string;
  image: string;
  category: "dessert" | "healthy" | "quick" | "budget";
  duration: number; // in minutes
  priceTier: "cheap" | "medium" | "premium";
  priceTierLabel: string; // e.g. "ارزان (ریال)", "متوسط (ریال)", "مجلسی (ریال)"
  ingredients: string[]; // e.g. ["سبزی قورمه", "لوبیا قرمز", "لیمو عمانی", "گوشت گوسفندی"]
  instructions: string[]; // step-by-step in Persian
  description: string;
  difficulty: "آسان" | "متوسط" | "سخت" | "Easy" | "Medium" | "Hard";
  servings: number;
  calories?: number;
  matchPercentage?: number;
  createdByUid?: string;
}

export interface ChatItem {
  id: string;
  role: "user" | "chef";
  text: string;
  timestamp: string;
}

export interface MealPlanDay {
  day: string;
  mealName: string;
  mealNameEn: string;
  type: string; // "نهار" or "شام"
  description: string;
  ingredients: string[];
  prepTime: string;
}
