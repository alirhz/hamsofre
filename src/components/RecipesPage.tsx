import { useState, useMemo, useEffect, FormEvent, ChangeEvent } from "react";
import { Search, SlidersHorizontal, Clock, Zap, HelpCircle, Sparkles, Plus, Upload, Trash2 } from "lucide-react";
import { Recipe } from "../types";
import { useLanguage } from "../i18n";
import { localizeRecipe } from "../recipeTranslations";
import { NotifyFn } from "./NotificationCenter";

interface RecipesPageProps {
  recipes: Recipe[];
  currentUser: { uid: string } | null;
  unavailableRecipeImageIds: Set<string>;
  onSelectRecipe: (recipe: Recipe) => void;
  onImageError: (recipeId: string) => void;
  onRefreshRecipes: () => void;
  onGoToAccount: () => void;
  onNotify: NotifyFn;
}

export default function RecipesPage({ recipes, currentUser, unavailableRecipeImageIds, onSelectRecipe, onImageError, onRefreshRecipes, onGoToAccount, onNotify }: RecipesPageProps) {
  const { language, t } = useLanguage();
  const [searchQuery, setSearchQuery] = useState("");
  const [showFilters, setShowFilters] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [selectedDifficulty, setSelectedDifficulty] = useState<string | null>(null);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [ownedRecipes, setOwnedRecipes] = useState<Recipe[]>([]);
  const [imageData, setImageData] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [recipeForm, setRecipeForm] = useState({
    name: "",
    nameEn: "",
    category: "healthy",
    duration: 30,
    servings: 2,
    calories: 400,
    difficulty: "Easy",
    description: "",
    ingredients: "",
    instructions: "",
  });

  useEffect(() => {
    if (!currentUser) {
      setOwnedRecipes([]);
      return;
    }

    fetch("/api/user/recipes", { credentials: "same-origin" })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok || !data.success) throw new Error(data.error || "Could not load your recipes.");
        setOwnedRecipes(data.recipes);
      })
      .catch((error) => {
        console.error("Could not load user's recipes:", error);
        onNotify(t("دستورهای شما بارگذاری نشدند.", "Could not load your recipes."), "error");
      });
  }, [currentUser, onNotify, t]);

  const handleImageChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024) {
      event.target.value = "";
      setImageData("");
      onNotify(t("تصویر باید JPEG، PNG یا WebP و حداکثر ۵ مگابایت باشد.", "Choose a JPEG, PNG, or WebP image under 5 MB."), "error");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => setImageData(typeof reader.result === "string" ? reader.result : "");
    reader.onerror = () => onNotify(t("خواندن تصویر ناموفق بود.", "Could not read the selected image."), "error");
    reader.readAsDataURL(file);
  };

  const handleCreateRecipe = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!imageData) {
      onNotify(t("برای انتشار، تصویر غذا را انتخاب کنید.", "Select a food photo before publishing."), "error");
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch("/api/user/recipes", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Requested-With": "HamSofre" },
        credentials: "same-origin",
        body: JSON.stringify({
          ...recipeForm,
          ingredients: recipeForm.ingredients.split("\n").map((item) => item.trim()).filter(Boolean),
          instructions: recipeForm.instructions.split("\n").map((item) => item.trim()).filter(Boolean),
          image: imageData,
        }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.error || "Could not publish the recipe.");

      setOwnedRecipes((previous) => [data.recipe, ...previous]);
      setRecipeForm({ name: "", nameEn: "", category: "healthy", duration: 30, servings: 2, calories: 400, difficulty: "Easy", description: "", ingredients: "", instructions: "" });
      setImageData("");
      setShowCreateForm(false);
      onRefreshRecipes();
      onNotify(t("دستور شما منتشر شد.", "Your recipe has been published."), "success");
    } catch (error) {
      const message = error instanceof Error ? error.message : t("انتشار دستور غذا ناموفق بود.", "Could not publish the recipe.");
      onNotify(message, "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteRecipe = async (recipeId: string) => {
    if (!window.confirm(t("این دستور از مجموعه عمومی حذف شود؟", "Delete this recipe from the public collection?"))) return;
    try {
      const response = await fetch(`/api/user/recipes/${encodeURIComponent(recipeId)}`, {
        method: "DELETE",
        headers: { "X-Requested-With": "HamSofre" },
        credentials: "same-origin",
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.error || "Could not delete the recipe.");
      setOwnedRecipes((previous) => previous.filter((recipe) => recipe.id !== recipeId));
      onRefreshRecipes();
      onNotify(t("دستور حذف شد.", "Recipe deleted."), "success");
    } catch (error) {
      const message = error instanceof Error ? error.message : t("حذف دستور ناموفق بود.", "Could not delete the recipe.");
      onNotify(message, "error");
    }
  };

  // Filter recipes dynamically
  const filteredRecipes = useMemo(() => {
    return recipes.filter((recipe) => {
      // generally if there is no image don't show the recipe
      if (!recipe.image || recipe.image.trim() === "") {
        return false;
      }

      // 1. Text Query Search (Persian Name, English Name, and ingredients)
      const matchesText = searchQuery
        ? recipe.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          recipe.nameEn.toLowerCase().includes(searchQuery.toLowerCase()) ||
          recipe.ingredients.some((ing) => ing.toLowerCase().includes(searchQuery.toLowerCase()))
        : true;

      if (!matchesText) return false;

      // 2. Category selection
      if (selectedCategory && recipe.category !== selectedCategory) {
        return false;
      }

      // 3. Difficulty selection
      if (selectedDifficulty && recipe.difficulty !== selectedDifficulty) {
        return false;
      }

      return true;
    });
  }, [recipes, searchQuery, selectedCategory, selectedDifficulty]);

  const clearAllFilters = () => {
    setSearchQuery("");
    setSelectedCategory(null);
    setSelectedDifficulty(null);
  };

  return (
    <div id="recipes-page-wrapper" className={`max-w-7xl mx-auto py-10 px-4 sm:px-6 lg:px-8 space-y-8 animate-fade-in ${language === "fa" ? "text-right" : "text-left"}`} dir={language === "fa" ? "rtl" : "ltr"}>
      <section className="max-w-4xl mx-auto w-full bg-white border border-gray-100 rounded-3xl shadow-sm p-5 sm:p-7 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold text-[#0c3732]">{t("دستور غذای خود را به اشتراک بگذارید", "Share your own recipe")}</h2>
            <p className="text-xs text-gray-500 mt-1">{t("یک عکس و جزئیات غذا اضافه کنید تا همه بتوانند آن را ببینند.", "Add a food photo and details so everyone can discover it.")}</p>
          </div>
          <button
            type="button"
            onClick={() => currentUser ? setShowCreateForm((open) => !open) : onGoToAccount()}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 bg-[#f25b1d] hover:bg-[#d64711] text-white text-xs font-bold rounded-xl transition-colors"
          >
            <Plus className="w-4 h-4" />
            {currentUser ? t("افزودن دستور", "Add a recipe") : t("ورود یا ثبت‌نام", "Sign in or register")}
          </button>
        </div>

        {showCreateForm && currentUser && (
          <form onSubmit={handleCreateRecipe} className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-t border-gray-100 pt-5">
            <label className="text-xs font-bold text-gray-700 space-y-1.5">
              <span>{t("نام غذا *", "Recipe name *")}</span>
              <input required maxLength={100} value={recipeForm.name} onChange={(event) => setRecipeForm({ ...recipeForm, name: event.target.value })} className="w-full rounded-xl border border-gray-200 px-3 py-2.5 font-normal" />
            </label>
            <label className="text-xs font-bold text-gray-700 space-y-1.5">
              <span>{t("نام انگلیسی (اختیاری)", "English name (optional)")}</span>
              <input maxLength={100} value={recipeForm.nameEn} onChange={(event) => setRecipeForm({ ...recipeForm, nameEn: event.target.value })} className="w-full rounded-xl border border-gray-200 px-3 py-2.5 font-normal" dir="auto" />
            </label>
            <label className="text-xs font-bold text-gray-700 space-y-1.5">
              <span>{t("دسته‌بندی", "Category")}</span>
              <select value={recipeForm.category} onChange={(event) => setRecipeForm({ ...recipeForm, category: event.target.value })} className="w-full rounded-xl border border-gray-200 px-3 py-2.5 font-normal">
                <option value="healthy">{t("سالم", "Healthy")}</option>
                <option value="quick">{t("سریع", "Quick")}</option>
                <option value="budget">{t("اقتصادی", "Budget")}</option>
                <option value="dessert">{t("دسر", "Dessert")}</option>
              </select>
            </label>
            <label className="text-xs font-bold text-gray-700 space-y-1.5">
              <span>{t("سطح دشواری", "Difficulty")}</span>
              <select value={recipeForm.difficulty} onChange={(event) => setRecipeForm({ ...recipeForm, difficulty: event.target.value })} className="w-full rounded-xl border border-gray-200 px-3 py-2.5 font-normal">
                <option value="Easy">{t("آسان", "Easy")}</option>
                <option value="Medium">{t("متوسط", "Medium")}</option>
                <option value="Hard">{t("سخت", "Hard")}</option>
              </select>
            </label>
            <label className="text-xs font-bold text-gray-700 space-y-1.5">
              <span>{t("زمان آماده‌سازی (دقیقه)", "Preparation time (minutes)")}</span>
              <input required type="number" min={1} max={1440} value={recipeForm.duration} onChange={(event) => setRecipeForm({ ...recipeForm, duration: Number(event.target.value) })} className="w-full rounded-xl border border-gray-200 px-3 py-2.5 font-normal" />
            </label>
            <label className="text-xs font-bold text-gray-700 space-y-1.5">
              <span>{t("تعداد نفرات", "Servings")}</span>
              <input required type="number" min={1} max={100} value={recipeForm.servings} onChange={(event) => setRecipeForm({ ...recipeForm, servings: Number(event.target.value) })} className="w-full rounded-xl border border-gray-200 px-3 py-2.5 font-normal" />
            </label>
            <label className="text-xs font-bold text-gray-700 space-y-1.5">
              <span>{t("کالری هر وعده (اختیاری)", "Calories per serving (optional)")}</span>
              <input type="number" min={0} max={10000} value={recipeForm.calories} onChange={(event) => setRecipeForm({ ...recipeForm, calories: Number(event.target.value) })} className="w-full rounded-xl border border-gray-200 px-3 py-2.5 font-normal" />
            </label>
            <label className="text-xs font-bold text-gray-700 space-y-1.5">
              <span>{t("تصویر غذا (JPEG، PNG یا WebP، حداکثر ۵ مگابایت) *", "Food photo (JPEG, PNG, or WebP, max 5 MB) *")}</span>
              <input required type="file" accept="image/jpeg,image/png,image/webp" onChange={handleImageChange} className="w-full rounded-xl border border-gray-200 px-3 py-2 text-[11px] font-normal" />
            </label>
            {imageData && <img src={imageData} alt={t("پیش‌نمایش غذا", "Recipe preview")} className="sm:col-span-2 w-full max-h-56 rounded-2xl object-cover" />}
            <label className="sm:col-span-2 text-xs font-bold text-gray-700 space-y-1.5">
              <span>{t("توضیحات غذا *", "Recipe details *")}</span>
              <textarea required maxLength={2000} rows={3} value={recipeForm.description} onChange={(event) => setRecipeForm({ ...recipeForm, description: event.target.value })} className="w-full rounded-xl border border-gray-200 px-3 py-2.5 font-normal" />
            </label>
            <label className="text-xs font-bold text-gray-700 space-y-1.5">
              <span>{t("مواد لازم، هر مورد در یک خط *", "Ingredients, one per line *")}</span>
              <textarea required rows={5} value={recipeForm.ingredients} onChange={(event) => setRecipeForm({ ...recipeForm, ingredients: event.target.value })} className="w-full rounded-xl border border-gray-200 px-3 py-2.5 font-normal" />
            </label>
            <label className="text-xs font-bold text-gray-700 space-y-1.5">
              <span>{t("مراحل آماده‌سازی، هر مرحله در یک خط *", "Preparation steps, one per line *")}</span>
              <textarea required rows={5} value={recipeForm.instructions} onChange={(event) => setRecipeForm({ ...recipeForm, instructions: event.target.value })} className="w-full rounded-xl border border-gray-200 px-3 py-2.5 font-normal" />
            </label>
            <div className="sm:col-span-2 flex justify-end">
              <button disabled={submitting} type="submit" className="inline-flex items-center gap-2 px-6 py-3 bg-[#0c3732] hover:bg-[#184c46] disabled:opacity-50 text-white text-xs font-bold rounded-xl">
                <Upload className="w-4 h-4" />
                {submitting ? t("در حال انتشار...", "Publishing...") : t("انتشار دستور غذا", "Publish recipe")}
              </button>
            </div>
          </form>
        )}

        {currentUser && ownedRecipes.length > 0 && (
          <div className="border-t border-gray-100 pt-5 space-y-3">
            <h3 className="text-sm font-extrabold text-[#0c3732]">{t("دستورهای منتشرشده شما", "Your published recipes")}</h3>
            <div className="space-y-2">
              {ownedRecipes.filter((recipe) => recipe.image && !unavailableRecipeImageIds.has(recipe.id)).map((recipe) => (
                <div key={recipe.id} className="flex items-center gap-3 rounded-xl bg-slate-50 p-2.5">
                  <img src={recipe.image} alt={recipe.name} onError={() => onImageError(recipe.id)} className="h-12 w-12 rounded-lg object-cover" />
                  <span className="flex-1 text-xs font-bold text-gray-700">{recipe.name}</span>
                  <button type="button" onClick={() => handleDeleteRecipe(recipe.id)} className="inline-flex items-center gap-1 rounded-lg px-2.5 py-2 text-[11px] font-bold text-red-600 hover:bg-red-50">
                    <Trash2 className="h-3.5 w-3.5" />{t("حذف", "Delete")}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* 1. Elegant Interactive Search & Filter Bar Section */}
      <div className="flex flex-col md:flex-row items-center gap-3.5 max-w-4xl mx-auto w-full select-none">
        
        {/* Search input container */}
        <div className="relative flex-1 w-full bg-white border border-gray-200 rounded-2xl md:rounded-3xl shadow-sm px-4 py-3 flex items-center space-x-3 space-x-reverse focus-within:border-[#0c3732] focus-within:ring-2 focus-within:ring-teal-500/10 transition-all duration-300">
          <Search className="w-5 h-5 text-gray-400 shrink-0" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t("تخم مرغ، سیب‌زمینی، گوجه...", "Eggs, potatoes, tomatoes...")}
            className="w-full bg-transparent border-none text-xs focus:outline-hidden text-gray-800 font-medium placeholder:text-gray-400"
          />
        </div>

        {/* Orange Search trigger button */}
        <button
          onClick={() => {}}
          className="w-full md:w-auto px-10 py-3.5 bg-[#f25b1d] hover:bg-[#d64711] text-white text-xs font-bold rounded-2xl md:rounded-3xl transition-all duration-300 shadow-md cursor-pointer flex items-center justify-center space-x-2 space-x-reverse active:scale-95 text-center"
        >
          <span>{t("جستجو", "Search")}</span>
        </button>

        {/* Filter toggle button (Dark Teal) */}
        <button
          onClick={() => setShowFilters(!showFilters)}
          className={`w-full md:w-auto px-6 py-3.5 rounded-2xl md:rounded-3xl font-bold text-xs transition-all duration-300 shadow-sm cursor-pointer flex items-center justify-center space-x-2 space-x-reverse active:scale-95 ${
            showFilters || selectedCategory || selectedDifficulty
              ? "bg-[#0c3732] text-white border border-[#0c3732]"
              : "bg-[#002f2a] text-white hover:bg-teal-950 border border-transparent"
          }`}
        >
          <SlidersHorizontal className="w-4 h-4 shrink-0" />
          <span>{t("فیلتر", "Filters")}</span>
        </button>

      </div>

      {/* 2. Slide out / Dropdown parameters bar */}
      {showFilters && (
        <div className="p-6 bg-white border border-gray-100 rounded-3xl shadow-lg max-w-4xl mx-auto space-y-5 animate-fade-in">
          
          {/* Category choices */}
          <div className={`space-y-2.5 ${language === "fa" ? "text-right" : "text-left"}`}>
            <span className="block text-xs font-black text-gray-800">{t("دسته‌بندی غذا:", "Category:")}</span>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => setSelectedCategory(null)}
                className={`px-4 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                  selectedCategory === null
                    ? "bg-[#f25b1d] border-[#f25b1d] text-white"
                    : "bg-gray-50 border-gray-200 text-gray-600 hover:bg-gray-100"
                }`}
              >
                {t("همه دسته‌ها", "All categories")}
              </button>
              {[
                { id: "budget", label: t("مقرون‌به‌صرفه", "Budget-friendly") },
                { id: "quick", label: t("سریع", "Quick") },
                { id: "healthy", label: t("سالم", "Healthy") },
                { id: "dessert", label: t("دسر", "Dessert") },
              ].map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`px-4 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                    selectedCategory === cat.id
                      ? "bg-[#f25b1d] border-[#f25b1d] text-white shadow-xs"
                      : "bg-gray-50 border-gray-200 text-gray-600 hover:bg-gray-100"
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          </div>

          {/* Difficulty options */}
          <div className={`space-y-2.5 ${language === "fa" ? "text-right" : "text-left"}`}>
            <span className="block text-xs font-black text-gray-800">{t("سطح دشواری پخت:", "Difficulty:")}</span>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => setSelectedDifficulty(null)}
                className={`px-4 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                  selectedDifficulty === null
                    ? "bg-[#0c3732] border-[#0c3732] text-white"
                    : "bg-gray-50 border-gray-200 text-gray-600 hover:bg-gray-100"
                }`}
              >
                {t("همه سطوح", "All levels")}
              </button>
              {["آسان", "متوسط", "سخت"].map((diff) => (
                <button
                  key={diff}
                  onClick={() => setSelectedDifficulty(diff)}
                  className={`px-4 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                    selectedDifficulty === diff
                      ? "bg-[#0c3732] border-[#0c3732] text-white shadow-xs"
                      : "bg-gray-50 border-gray-200 text-gray-600 hover:bg-gray-100"
                  }`}
                >
                  {language === "fa" ? diff : ({ "آسان": "Easy", "متوسط": "Medium", "سخت": "Hard" }[diff] || diff)}
                </button>
              ))}
            </div>
          </div>

          {/* Clear Actions */}
          {(searchQuery || selectedCategory || selectedDifficulty) && (
            <div className="pt-2 text-left">
              <button
                onClick={clearAllFilters}
                className="text-xs font-semibold text-red-500 hover:text-red-700 underline"
              >
                {t("پاک کردن تمامی فیلترها", "Clear all filters")}
              </button>
            </div>
          )}

        </div>
      )}

      {/* 3. Title Page Information Label matches mockup perfectly */}
      <div className={`border-b border-gray-100 pb-5 max-w-6xl mx-auto w-full ${language === "fa" ? "text-right" : "text-left"} flex flex-col space-y-1`}>
        <h2 className="text-3xl font-extrabold text-slate-800">
          {t(`${filteredRecipes.length} دستور پخت پیدا شد`, `${filteredRecipes.length} recipes found`)}
        </h2>
        <p className="text-xs text-gray-400 font-medium">
          {t("مناسب‌ترین‌ها اول • بر اساس مواد اولیه شما", "Best matches first • Based on your ingredients")}
        </p>
      </div>

      {/* 4. Elegant 3-Column Recipe Grid */}
      <div className="max-w-6xl mx-auto w-full">
        {filteredRecipes.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
            {filteredRecipes.map((recipe) => {
              const displayRecipe = localizeRecipe(recipe, language);
              return (
              <div
                key={recipe.id}
                onClick={() => onSelectRecipe(recipe)}
                className="bg-white rounded-3xl overflow-hidden border border-gray-100/80 shadow-xs hover:shadow-xl hover:border-emerald-100/50 transition-all duration-300 flex flex-col h-full cursor-pointer group"
              >
                {/* Image layout wrap */}
                <div className="h-56 relative bg-slate-150 overflow-hidden shrink-0">
                  <img
                    src={recipe.image}
                    alt={displayRecipe.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    referrerPolicy="no-referrer"
                    onError={() => onImageError(recipe.id)}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/25 via-transparent to-transparent"></div>
                  
                  {/* Saffron highlighted match percentage badge (Matches Orange badge "مناسب %95") */}
                  <div className={`absolute top-4 ${language === "fa" ? "right-4" : "left-4"} bg-[#f25b1d] text-white px-3.5 py-1.5 rounded-xl text-[10px] sm:text-xs font-black shadow-lg flex items-center space-x-1.5 space-x-reverse uppercase select-none tracking-wide`}>
                    <Sparkles className="w-3.5 h-3.5 text-amber-200 fill-amber-200" />
                    <span>{t(`مناسب ${recipe.matchPercentage || 92}%`, `${recipe.matchPercentage || 92}% match`)}</span>
                  </div>
                </div>

                {/* Body details */}
                <div className="p-6 flex-1 flex flex-col justify-between space-y-5">
                  <div className={`space-y-3 ${language === "fa" ? "text-right" : "text-left"}`}>
                    
                    {/* Persian title & En label description wrapper */}
                    <div className="space-y-1">
                      <h3 className="text-lg font-black text-slate-800 group-hover:text-[#0c3732] transition-colors leading-snug">
                        {displayRecipe.name}
                      </h3>
                      {language === "fa" && <p className="text-xs text-gray-400 font-mono tracking-wide">
                        {recipe.nameEn}
                      </p>}
                    </div>

                    {/* Meta stats block matched exact parameters in photographed format */}
                    <div className="flex flex-wrap items-center justify-start gap-x-4 gap-y-2 pt-2 text-[11px] text-gray-500 font-medium">
                      
                      {/* 1. Duration */}
                      <div className="flex items-center space-x-1.5 space-x-reverse bg-gray-50 px-2.5 py-1.5 rounded-lg border border-gray-100">
                        <Clock className="w-3.5 h-3.5 text-[#0c3732]" />
                        <span>{recipe.duration} {t("دقیقه", "min")}</span>
                      </div>

                      {/* 2. Price tier */}
                      <div className="flex items-center space-x-1.5 space-x-reverse bg-gray-50 px-2.5 py-1.5 rounded-lg border border-gray-100">
                        <span className="font-bold text-gray-750">{displayRecipe.priceTierLabel}</span>
                      </div>

                      {/* 3. Calories (with lightning/zap indicator) */}
                      <div className="flex items-center space-x-1.5 space-x-reverse bg-orange-50/40 px-2.5 py-1.5 rounded-lg border border-orange-100/50">
                        <Zap className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                        <span className="text-gray-700 font-extrabold">{t(`کالری ${recipe.calories || 320}`, `${recipe.calories || 320} cal`)}</span>
                      </div>

                    </div>

                  </div>

                  {/* Dark-teal custom button matching photo design */}
                  <div className="pt-2">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectRecipe(recipe);
                      }}
                      className="w-full py-3 bg-[#0a2f2b] hover:bg-[#12443e] text-white text-xs font-extrabold rounded-2xl transition-all duration-300 text-center flex items-center justify-center space-x-2 space-x-reverse cursor-pointer shadow-xs shadow-teal-900/5 hover:-translate-y-0.5 select-none"
                    >
                      <span className="tracking-wide">{t("مشاهده دستور پخت", "View recipe")}</span>
                    </button>
                  </div>

                </div>

              </div>
              );
            })}
          </div>
        ) : (
          /* Empty filters page */
          <div className="bg-white rounded-3xl p-12 text-center flex flex-col items-center justify-center min-h-[350px] border border-gray-150 shadow-xs max-w-3xl mx-auto">
            <HelpCircle className="w-16 h-16 text-gray-300 mb-2 animate-bounce" />
            <h5 className="font-extrabold text-[#0c3732] text-sm">{t("هیچ دستور پختی منطبق بر فیلترهای شما یافت نشد!", "No recipes match your filters.")}</h5>
            <p className="text-xs text-gray-400 mt-2 max-w-sm leading-relaxed">
              {t("نگران نباشید! با فشردن دکمه زیر، تمامی فیلترها را حذف کرده و لیست کامل غذاها را ببینید.", "Clear your filters to browse all available recipes.")}
            </p>
            <button
              onClick={clearAllFilters}
              className="mt-6 px-6 py-2.5 bg-[#0c3732] hover:bg-[#184c46] text-white text-xs font-bold rounded-xl transition-all cursor-pointer"
            >
              {t("مشاهده مجدد تمام دسرها و غذاها", "Show all recipes")}
            </button>
          </div>
        )}
      </div>

    </div>
  );
}
