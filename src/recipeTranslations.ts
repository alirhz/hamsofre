import { Language } from "./i18n";
import { Recipe } from "./types";

interface EnglishRecipe {
  name: string;
  description: string;
  ingredients: string[];
  instructions: string[];
}

const englishRecipes: Record<string, EnglishRecipe> = {
  "ghormeh-sabzi": {
    name: "Ghormeh Sabzi",
    description: "Iran's beloved herb stew, fragrant with fried herbs and dried lime.",
    ingredients: ["Ghormeh herbs", "Lamb", "Kidney beans", "Dried lime", "Onion", "Turmeric", "Salt", "Black pepper", "Oil"],
    instructions: [
      "Finely chop the onion and sauté it in oil until golden.",
      "Add the chopped lamb and cook until browned. Season with turmeric and pepper.",
      "Fry the herbs separately until dark, then add them to the lamb.",
      "Add the soaked kidney beans and boiling water. Simmer over low heat until tender.",
      "In the last hour, add pierced, soaked dried limes and salt. Simmer until the stew is rich and tender.",
    ],
  },
  "zereshk-polo": {
    name: "Zereshk Polo with Chicken",
    description: "A festive Persian rice dish with tender chicken, tart barberries, and fragrant saffron.",
    ingredients: ["Rice", "Chicken", "Barberries", "Saffron", "Butter", "Onion", "Tomato paste", "Lemon juice", "Salt", "Turmeric"],
    instructions: [
      "Cook the chicken with chopped onion, turmeric, salt, and a little water until partly cooked. Add sautéed tomato paste.",
      "Parboil and drain the rice, then steam it. Drizzle brewed saffron over the rice near the end.",
      "Sauté the barberries with a little butter and sugar, taking care not to burn them.",
      "Pan-fry the cooked chicken until golden.",
      "Plate the saffron rice and serve it garnished with barberries and chicken.",
    ],
  },
  "kuku-sabzi": {
    name: "Kuku Sabzi (Persian Herb Frittata)",
    description: "A quick, aromatic herb frittata that pairs beautifully with fresh bread and tomatoes.",
    ingredients: ["Kuku herbs", "Eggs", "Walnuts", "Barberries", "Salt", "Black pepper", "Turmeric", "Oil"],
    instructions: [
      "Finely chop the herbs and let them dry thoroughly.",
      "Beat the eggs with salt, pepper, and turmeric until frothy.",
      "Fold in the herbs, walnuts, and barberries.",
      "Heat oil in a pan, then spread the mixture evenly in the pan.",
      "Cover and cook over low heat until set. Cut into portions, flip, and brown the other side.",
    ],
  },
  "kashk-bademjan": {
    name: "Kashk-e Bademjan (Eggplant and Whey Dip)",
    description: "A comforting Persian eggplant dish with tangy kashk, fragrant garlic, and mint.",
    ingredients: ["Eggplant", "Kashk (whey)", "Onion", "Garlic", "Dried mint", "Walnuts", "Salt", "Turmeric", "Oil"],
    instructions: [
      "Peel and salt the eggplants to draw out bitterness, then fry or boil them until tender.",
      "Chop and fry the onions. Add crushed garlic and sauté briefly.",
      "Mash the cooked eggplants and stir them together with the fried onion and garlic.",
      "Add the kashk and simmer over low heat for about 10 minutes, until thickened.",
      "Serve topped with fried mint, chopped walnuts, and fried onion.",
    ],
  },
  tahdig: {
    name: "Saffron Tahdig (Crispy Persian Rice)",
    description: "Golden, crisp saffron rice with a buttery crust - a favorite centerpiece of Persian meals.",
    ingredients: ["Persian rice", "Brewed saffron", "Full-fat yogurt", "Egg yolk", "Neutral oil", "Butter", "Salt"],
    instructions: [
      "Parboil and drain the rice while the grains are still slightly firm so the tahdig turns crisp.",
      "In a large bowl, thoroughly mix the egg yolk, yogurt, brewed saffron, and oil.",
      "Fold some of the drained rice into the mixture until evenly coated and golden.",
      "Grease a nonstick pot and warm it over low heat. Spread the saffron rice mixture in the bottom and press it down evenly.",
      "Add the remaining rice, cover, and steam over very low heat for about 45 minutes, until the crust is golden and crisp.",
    ],
  },
  fesenjan: {
    name: "Fesenjan (Pomegranate Walnut Stew)",
    description: "A rich Persian stew of walnuts and pomegranate molasses, traditionally served with chicken or meatballs.",
    ingredients: ["Walnuts", "Pomegranate molasses", "Chicken", "Ground meat", "Onion", "Sugar", "Turmeric", "Salt"],
    instructions: [
      "Grind the walnuts and simmer them gently with enough cold water to release their oil.",
      "Grate the onion and sauté it with chicken or meatballs.",
      "After the walnuts have cooked for two hours, stir in the pomegranate molasses, salt, and turmeric.",
      "Add the chicken or meatballs and simmer for another one to two hours, until the stew is thick and tender.",
      "For a sweeter or sweet-and-sour flavor, add a little sugar near the end.",
    ],
  },
  sholezard: {
    name: "Sholezard (Persian Saffron Rice Pudding)",
    description: "A golden Persian rice pudding scented with saffron, rosewater, and cardamom.",
    ingredients: ["Broken rice", "Sugar", "Rosewater", "Saffron", "Butter", "Slivered almonds", "Cinnamon", "Cardamom"],
    instructions: [
      "Soak the rice, then cook it in water until very soft and creamy.",
      "Stir in the sugar and keep stirring so it does not stick to the bottom.",
      "Add strong brewed saffron and the rosewater-soaked slivered almonds.",
      "Stir in the butter and cardamom water, then let it steam for 10 minutes.",
      "Spoon into bowls. Once cool, garnish with cinnamon, pistachio, and slivered almonds.",
    ],
  },
  "mirza-ghasemi": {
    name: "Mirza Ghasemi (Smoky Eggplant with Eggs)",
    description: "A smoky northern Persian specialty made with grilled eggplant, tomatoes, garlic, and eggs.",
    ingredients: ["Eggplant", "Tomatoes", "Garlic", "Eggs", "Tomato paste", "Salt", "Black pepper"],
    instructions: [
      "Grill the eggplants over charcoal or a gas flame until the skins are charred and the flesh is tender. Peel and chop them.",
      "Sauté plenty of grated garlic in oil until fragrant, then add turmeric.",
      "Add the peeled, grated tomatoes and cook until their liquid evaporates and the oil separates.",
      "Stir in the chopped eggplant, season with salt and pepper, and sauté with the garlic.",
      "Make a space in the center of the pan, add the eggs, and stir until cooked through.",
    ],
  },
  "gheymeh-polo": {
    name: "Gheymeh Stew with Crispy Potatoes",
    description: "A classic Persian split-pea stew flavored with dried lime, saffron, cinnamon, and rosewater.",
    ingredients: ["Lamb", "Yellow split peas", "Dried lime", "Potatoes", "Tomato paste", "Onion", "Saffron", "Rosewater", "Cinnamon"],
    instructions: [
      "Sauté the onion, then add the lamb with turmeric and pepper and brown it well.",
      "Add the soaked split peas and sauté briefly, then add water and cook until tender.",
      "Fry the tomato paste and add it with the dried lime midway through cooking.",
      "Near the end, add brewed saffron, a little cardamom, cinnamon, and rosewater.",
      "Cut the potatoes into thin strips, fry until crisp, and place them on top of the stew to serve.",
    ],
  },
  "kabab-koobideh": {
    name: "Kabab Koobideh (Persian Ground Meat Kebabs)",
    description: "A beloved Persian grilled kebab made with seasoned ground lamb and thoroughly drained onion.",
    ingredients: ["Ground lamb", "White onion", "Salt", "Black pepper", "Brewed saffron", "Tomatoes"],
    instructions: [
      "Grate the onions and squeeze out all the liquid, leaving the pulp as dry as possible.",
      "Mix the ground lamb with the onion pulp, salt, black pepper, and saffron. Knead well for at least 10 minutes until sticky.",
      "Refrigerate the meat mixture for one hour to chill.",
      "Shape the meat onto skewers and grill over hot charcoal, turning often so it stays on the skewers.",
      "Skewer and grill the tomatoes. Serve with saffron rice or flatbread and sumac.",
    ],
  },
};

const priceLabels: Record<Recipe["priceTier"], string> = {
  cheap: "Budget",
  medium: "Moderate",
  premium: "Premium",
};

const difficultyLabels: Record<string, Recipe["difficulty"]> = {
  "آسان": "Easy",
  "متوسط": "Medium",
  "سخت": "Hard",
};

export function localizeRecipe(recipe: Recipe, language: Language): Recipe {
  if (language === "fa") return recipe;

  const translation = englishRecipes[recipe.id];
  return {
    ...recipe,
    name: translation?.name ?? (recipe.nameEn || recipe.name),
    description: translation?.description ?? recipe.description,
    ingredients: translation?.ingredients ?? recipe.ingredients,
    instructions: translation?.instructions ?? recipe.instructions,
    priceTierLabel: priceLabels[recipe.priceTier],
    difficulty: difficultyLabels[recipe.difficulty] ?? recipe.difficulty,
  };
}
