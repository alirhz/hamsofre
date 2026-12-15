import { useState, useEffect, FormEvent, ChangeEvent } from "react";
import { Settings, Sparkles, BookOpen, Trash2, Edit3, Plus, Save, RefreshCw, Check, AlertTriangle, Upload, ShieldCheck, CheckCircle2 } from "lucide-react";
import { Recipe } from "../types";
import { NotifyFn } from "./NotificationCenter";
import { getGeminiApiKey } from "../geminiApiKey";
import { useLanguage } from "../i18n";
import { localizeRecipe } from "../recipeTranslations";

interface AdminPanelProps {
  currentUser: any;
  onRefreshRecipes: () => void;
  allRecipes: Recipe[];
  onGoToAccount?: () => void;
  onNotify?: NotifyFn;
}

export default function AdminPanel({ currentUser, onRefreshRecipes, allRecipes, onGoToAccount, onNotify }: AdminPanelProps) {
  const { language, t } = useLanguage();
  const [prompts, setPrompts] = useState({
    mealPlanPrompt: "",
    mealPlanSystem: "",
    recipePrompt: "",
    recipeSystem: "",
    caloriePrompt: "",
    calorieSystem: "",
    fridgePrompt: "",
    fridgeSystem: ""
  });

  const [recipeForm, setRecipeForm] = useState({
    id: "",
    name: "",
    nameEn: "",
    category: "healthy",
    duration: 45,
    priceTier: "medium",
    priceTierLabel: "متوسط (ریال)",
    ingredients: "",
    instructions: "",
    description: "",
    difficulty: "متوسط",
    servings: 4,
    calories: 450,
    image: "https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&q=80&w=600"
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [editingRecipeId, setEditingRecipeId] = useState<string | null>(null);
  const [aiStatus, setAiStatus] = useState<{ aiConfigured: boolean; authenticated: boolean; canUseAi: boolean } | null>(null);
  const [checkingAi, setCheckingAi] = useState(false);

  useEffect(() => {
    fetchAiStatus();
    if (currentUser?.role === "admin") {
      fetchPrompts();
    }
  }, [currentUser]);

  const fetchAiStatus = async () => {
    setCheckingAi(true);
    try {
      const res = await fetch("/api/ai/status", { credentials: "same-origin" });
      const data = await res.json();
      if (data.success) {
        const hasGeminiKey = Boolean(getGeminiApiKey());
        setAiStatus({
          aiConfigured: Boolean(data.aiConfigured || hasGeminiKey),
          authenticated: Boolean(data.authenticated),
          canUseAi: Boolean(data.canUseAi || (data.authenticated && hasGeminiKey)),
        });
      }
    } catch (err) {
      console.error("Failed to check AI readiness:", err);
      onNotify?.("بررسی وضعیت هوش مصنوعی با خطا مواجه شد.", "error", "خطا در پنل مدیریت");
    } finally {
      setCheckingAi(false);
    }
  };

  const fetchPrompts = async () => {
    try {
      const res = await fetch("/api/admin/prompts", { credentials: "same-origin" });
      const data = await res.json();
      if (data.success && data.prompts) {
        setPrompts(data.prompts);
      }
    } catch (err) {
      console.error("Failed to load customizable AI prompts:", err);
      onNotify?.("خطا در دریافت پرامپت‌های هوش مصنوعی.", "error", "خطا در پنل مدیریت");
    }
  };

  const handleSavePrompts = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setLoading(true);

    try {
      const res = await fetch("/api/admin/prompts", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Requested-With": "HamSofre" },
        credentials: "same-origin",
        body: JSON.stringify({ prompts })
      });
      const data = await res.json();
      if (data.success) {
        setSuccess("پرامپت‌های سفارشی هوش مصنوعی هم‌سفره با موفقیت ثبت و ذخیره شدند.");
      } else {
        const msg = data.error || "خطا در ثبت اطلاعات در سرور.";
        setError(msg);
        onNotify?.(msg, "error", "خطا در ذخیره پرامپت");
      }
    } catch (err) {
      const msg = "خطا در ارسال درخواست.";
      setError(msg);
      onNotify?.(msg, "error", "خطای ارتباط");
    } finally {
      setLoading(false);
    }
  };

  const handlePromptChange = (key: string, value: string) => {
    setPrompts((prev) => ({ ...prev, [key]: value }));
  };

  const handleSaveRecipe = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setLoading(true);

    const parsedIngredients = recipeForm.ingredients
      .split("\n")
      .map((i) => i.trim())
      .filter((i) => i.length > 0);
      
    const parsedInstructions = recipeForm.instructions
      .split("\n")
      .map((i) => i.trim())
      .filter((i) => i.length > 0);

    const formattedRecipe = {
      ...recipeForm,
      id: recipeForm.id || "recipe-" + Date.now(),
      ingredients: parsedIngredients,
      instructions: parsedInstructions,
    };

    try {
      const response = await fetch("/api/admin/recipes", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Requested-With": "HamSofre" },
        credentials: "same-origin",
        body: JSON.stringify({ recipe: formattedRecipe })
      });
      const data = await response.json();
      if (data.success) {
        setSuccess(editingRecipeId ? "دستور پخت با موفقیت ویرایش شد!" : "دستور پخت جدید با موفقیت اضافه شد!");
        onRefreshRecipes();
        resetRecipeForm();
      } else {
        const msg = data.error || "خطا در ثبت دستور پخت جدید.";
        setError(msg);
        onNotify?.(msg, "error", "خطا در ثبت دستور پخت");
      }
    } catch (err) {
      const msg = "خطا در ارسال دستور پخت.";
      setError(msg);
      onNotify?.(msg, "error", "خطای ارتباط");
    } finally {
      setLoading(false);
    }
  };

  const handleEditRecipe = (recipe: Recipe) => {
    setEditingRecipeId(recipe.id);
    setRecipeForm({
      id: recipe.id,
      name: recipe.name,
      nameEn: recipe.nameEn,
      category: recipe.category,
      duration: recipe.duration,
      priceTier: recipe.priceTier,
      priceTierLabel: recipe.priceTierLabel,
      ingredients: (recipe.ingredients || []).join("\n"),
      instructions: (recipe.instructions || []).join("\n"),
      description: recipe.description || "",
      difficulty: recipe.difficulty || "متوسط",
      servings: recipe.servings || 4,
      calories: recipe.calories || 450,
      image: recipe.image || ""
    });
    // Scroll recipe form into view
    document.getElementById("recipe-editor-form")?.scrollIntoView({ behavior: "smooth" });
  };

  const handleDeleteRecipe = async (recipeId: string) => {
    if (!confirm("آیا از حذف این دستور پخت معتبر اطمینان دارید؟")) return;

    setError(null);
    setSuccess(null);
    setLoading(true);

    try {
      const response = await fetch(`/api/admin/recipes/${recipeId}`, {
        method: "DELETE",
        headers: { "X-Requested-With": "HamSofre" },
        credentials: "same-origin"
      });
      const data = await response.json();
      if (data.success) {
        setSuccess("دستور پخت با موفقیت از پایگاه داده حذف گردید.");
        if (editingRecipeId === recipeId) {
          resetRecipeForm();
        }
        onRefreshRecipes();
      } else {
        const msg = data.error || "خطا در حذف دستور پخت.";
        setError(msg);
        onNotify?.(msg, "error", "خطا در حذف دستور پخت");
      }
    } catch (err) {
      const msg = "خطا در برقراری ارتباط با سرور جهت حذف.";
      setError(msg);
      onNotify?.(msg, "error", "خطای ارتباط");
    } finally {
      setLoading(false);
    }
  };

  const resetRecipeForm = () => {
    setEditingRecipeId(null);
    setRecipeForm({
      id: "",
      name: "",
      nameEn: "",
      category: "healthy",
      duration: 45,
      priceTier: "medium",
      priceTierLabel: "متوسط (ریال)",
      ingredients: "",
      instructions: "",
      description: "",
      difficulty: "متوسط",
      servings: 4,
      calories: 450,
      image: "https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&q=80&w=600"
    });
  };

  if (currentUser?.role !== "admin") {
    return (
      <div className="max-w-md mx-auto py-20 px-4 text-center space-y-5">
        <div className="w-16 h-16 bg-red-50 text-red-500 rounded-full flex items-center justify-center mx-auto">
          <AlertTriangle className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-black text-red-800">{t("ورود به پنل مدیریت هم‌سفره", "Sign in to HamSofre Admin")}</h2>
        <p className="text-xs text-gray-500 leading-relaxed">
          {t("برای دسترسی به پنل مدیریت، کنترل وضعیت هوش مصنوعی و ویرایش دستورها، ابتدا وارد حساب کاربری خود شوید یا ثبت‌نام کنید (کاربران جدید به صورت پیش‌فرض دسترسی مدیریت دارند).", "Sign in or register to manage recipes and AI settings.")}
        </p>
        {onGoToAccount && (
          <button
            onClick={onGoToAccount}
            className="px-6 py-3 bg-[#0c3732] hover:bg-[#154c46] text-white text-xs font-bold rounded-xl transition-all cursor-pointer shadow-md"
          >
            {t("ورود یا ثبت‌نام در هم‌سفره", "Sign in or register")}
          </button>
        )}
      </div>
    );
  }

  return (
    <div className={`max-w-7xl mx-auto py-12 px-4 sm:px-6 lg:px-8 select-none ${language === "fa" ? "text-right" : "text-left"}`} dir={language === "fa" ? "rtl" : "ltr"}>
      
      <div className="border-b border-gray-100 pb-6 mb-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-black text-[#0c3732] flex items-center gap-2">
            <Settings className="w-6 h-6 text-[#f25b1d]" />
            <span>{t("پنل مدیریت هم‌سفره", "HamSofre Admin")}</span>
          </h2>
          <p className="text-xs text-gray-400 mt-1">{t("کنترل بر محتوای سایت، بررسی وضعیت هوش مصنوعی و بهینه‌سازی پرامپت‌ها", "Manage site content, AI status, and prompts")}</p>
        </div>

        <button
          onClick={() => {
            fetchPrompts();
            fetchAiStatus();
          }}
          className="px-4 py-2 bg-emerald-50 hover:bg-emerald-100 text-[#0c3732] text-xs font-bold rounded-xl transition-all flex items-center gap-2 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${checkingAi ? "animate-spin" : ""}`} />
          <span>{t("بروزرسانی داده‌ها", "Refresh data")}</span>
        </button>
      </div>

      {/* AI Readiness Status Card */}
      <div className={`mb-8 p-5 rounded-3xl border shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 ${
        aiStatus?.aiConfigured
          ? "bg-emerald-50/60 border-emerald-200"
          : "bg-amber-50/70 border-amber-200"
      }`}>
        <div className="flex items-start gap-3.5">
          <div className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
            aiStatus?.aiConfigured ? "bg-emerald-600 text-white" : "bg-amber-500 text-white"
          }`}>
            {aiStatus?.aiConfigured ? <CheckCircle2 className="w-6 h-6" /> : <ShieldCheck className="w-6 h-6" />}
          </div>
          <div className="space-y-1">
            <h3 className="text-sm font-black text-[#0c3732]">
              {t("وضعیت اتصال هوش مصنوعی:", "AI status:")} {aiStatus?.aiConfigured ? t("فعال و آماده به کار", "Ready") : t("در انتظار وارد کردن کلید Gemini", "Gemini key required")}
            </h3>
            <p className="text-xs text-gray-600 leading-relaxed">
              {aiStatus?.aiConfigured
                ? t("کلید Gemini تنظیم شده است و ابزارهای هوشمند (دستور پخت، برنامه‌ریز هفتگی و اسکنر تصویری) قابل استفاده هستند.", "Gemini is configured. AI recipes, weekly planning, and image scanning are available.")
                : t("برای فعال‌سازی هوش مصنوعی، کلید Gemini را در تنظیمات حساب کاربری وارد کنید.", "Add your Gemini API key in account settings to enable AI.")}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={fetchAiStatus}
          disabled={checkingAi}
          className="px-4 py-2.5 bg-white hover:bg-gray-50 border border-gray-200 text-[#0c3732] text-xs font-bold rounded-xl transition-all flex items-center gap-2 shrink-0 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${checkingAi ? "animate-spin" : ""}`} />
          <span>{checkingAi ? t("در حال بررسی...", "Checking...") : t("بررسی مجدد وضعیت AI", "Check AI status")}</span>
        </button>
      </div>

      {/* Messages */}
      {error && (
        <div className="mb-6 p-4 bg-red-50 border-r-4 border-red-500 rounded-xl flex items-center gap-3 text-red-800 text-xs font-bold">
          <AlertTriangle className="w-5 h-5 shrink-0 text-red-500" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="mb-6 p-4 bg-emerald-50 border-r-4 border-emerald-500 rounded-xl flex items-center gap-3 text-emerald-800 text-xs font-bold">
          <Check className="w-5 h-5 shrink-0 text-emerald-500" />
          <span>{success}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Left column: AI Prompt Customization */}
        <div className="lg:col-span-2 space-y-8">
          <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-lg space-y-6">
            <h3 className="font-extrabold text-base text-[#0c3732] border-b border-gray-50 pb-3 flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-amber-500" />
              <span>{t("پیکربندی هوش مصنوعی (پرامپت‌های اختصاصی)", "AI configuration (custom prompts)")}</span>
            </h3>

            <form onSubmit={handleSavePrompts} className="space-y-6">
              
              {/* Category: Meal Planner */}
              <div className="space-y-3 p-4 bg-slate-50 rounded-2xl border border-slate-100">
                <h4 className="font-bold text-xs text-slate-800">{t("۱. دستیار برنامه‌ریزی هفتگی هوشمند (Meal Planner)", "1. Weekly meal planner")}</h4>
                <div className="grid grid-cols-1 gap-3">
                  <div>
                    <label className="block text-[10px] text-gray-500 font-bold mb-1">{t("دستورالعمل سیستم (System Instruction)", "System instruction")}</label>
                    <textarea
                      value={prompts.mealPlanSystem}
                      onChange={(e) => handlePromptChange("mealPlanSystem", e.target.value)}
                      rows={3}
                      className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-xs font-medium focus:ring-2 focus:ring-emerald-500 text-right"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-gray-500 font-bold mb-1">{t("پرامپت کاربر (Prompt Format)", "User prompt format")}</label>
                    <textarea
                      value={prompts.mealPlanPrompt}
                      onChange={(e) => handlePromptChange("mealPlanPrompt", e.target.value)}
                      rows={2}
                      className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-xs font-medium focus:ring-2 focus:ring-emerald-500 text-right"
                    />
                  </div>
                </div>
              </div>

              {/* Category: Recipe Generator */}
              <div className="space-y-3 p-4 bg-slate-50 rounded-2xl border border-slate-100">
                <h4 className="font-bold text-xs text-slate-800">{t("۲. سرآشپز هوشمند دستیار (Recipe Generator)", "2. AI recipe generator")}</h4>
                <div className="grid grid-cols-1 gap-3">
                  <div>
                    <label className="block text-[10px] text-gray-500 font-bold mb-1">{t("دستورالعمل سیستم (System Instruction)", "System instruction")}</label>
                    <textarea
                      value={prompts.recipeSystem}
                      onChange={(e) => handlePromptChange("recipeSystem", e.target.value)}
                      rows={3}
                      className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-xs font-medium focus:ring-2 focus:ring-emerald-500 text-right"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-gray-500 font-bold mb-1">{t("پرامپت کاربر (Prompt Format)", "User prompt format")}</label>
                    <textarea
                      value={prompts.recipePrompt}
                      onChange={(e) => handlePromptChange("recipePrompt", e.target.value)}
                      rows={2}
                      className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-xs font-medium focus:ring-2 focus:ring-emerald-500 text-right"
                    />
                  </div>
                </div>
              </div>

              {/* Category: Calorie Scanner */}
              <div className="space-y-3 p-4 bg-slate-50 rounded-2xl border border-slate-100">
                <h4 className="font-bold text-xs text-slate-800">{t("۳. اسکنر هوشمند کالری‌شمار و آنالیزور تصاویر (Calorie Scanner)", "3. Calorie and image analyzer")}</h4>
                <div className="grid grid-cols-1 gap-3">
                  <div>
                    <label className="block text-[10px] text-gray-500 font-bold mb-1">{t("دستورالعمل سیستم (System Instruction)", "System instruction")}</label>
                    <textarea
                      value={prompts.calorieSystem}
                      onChange={(e) => handlePromptChange("calorieSystem", e.target.value)}
                      rows={3}
                      className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-xs font-medium focus:ring-2 focus:ring-emerald-500 text-right"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-gray-500 font-bold mb-1">{t("پرامپت کاربر (Prompt Format)", "User prompt format")}</label>
                    <textarea
                      value={prompts.caloriePrompt}
                      onChange={(e) => handlePromptChange("caloriePrompt", e.target.value)}
                      rows={2}
                      className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-xs font-medium focus:ring-2 focus:ring-emerald-500 text-right"
                    />
                  </div>
                </div>
              </div>

              {/* Category: Fridge Ingredients */}
              <div className="space-y-3 p-4 bg-slate-50 rounded-2xl border border-slate-100">
                <h4 className="font-bold text-xs text-slate-800">{t("۴. اسکنر درب یخچال و شناسایی مواد اولیه (Smart Fridge)", "4. Smart fridge scanner")}</h4>
                <div className="grid grid-cols-1 gap-3">
                  <div>
                    <label className="block text-[10px] text-gray-500 font-bold mb-1">{t("دستورالعمل سیستم (System Instruction)", "System instruction")}</label>
                    <textarea
                      value={prompts.fridgeSystem}
                      onChange={(e) => handlePromptChange("fridgeSystem", e.target.value)}
                      rows={3}
                      className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-xs font-medium focus:ring-2 focus:ring-emerald-500 text-right"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-gray-500 font-bold mb-1">{t("پرامپت کاربر (Prompt Format)", "User prompt format")}</label>
                    <textarea
                      value={prompts.fridgePrompt}
                      onChange={(e) => handlePromptChange("fridgePrompt", e.target.value)}
                      rows={2}
                      className="w-full px-3 py-2 bg-white border border-gray-200 rounded-xl text-xs font-medium focus:ring-2 focus:ring-emerald-500 text-right"
                    />
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-4 bg-[#f25b1d] hover:bg-[#d64711] text-white text-xs font-bold rounded-2xl transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>{loading ? t("در حال ثبت اطلاعات...", "Saving...") : t("ذخیره‌سازی و به‌روزرسانی پرامپت‌ها", "Save and update prompts")}</span>
              </button>

            </form>
          </div>

          {/* Recipes Catalog Table */}
          <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-lg space-y-6">
            <h3 className="font-extrabold text-base text-[#0c3732] border-b border-gray-50 pb-3 flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-[#789c44]" />
              <span>{t("مخزن محتوا (کنترل غذاها و پایگاه داده)", "Recipe catalog and database")}</span>
            </h3>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-right border-collapse">
                <thead>
                  <tr className="bg-slate-50 text-slate-700 font-bold border-b border-slate-100">
                    <th className="p-3">{t("تصویر", "Image")}</th>
                    <th className="p-3">{t("نام غذا", "Recipe")}</th>
                    <th className="p-3">{t("دسته‌بندی", "Category")}</th>
                    <th className="p-3">{t("هزینه", "Cost")}</th>
                    <th className="p-3 text-center">{t("عملیات", "Actions")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {allRecipes.map((recipe) => {
                    const displayRecipe = localizeRecipe(recipe, language);
                    return (
                    <tr key={recipe.id} className="hover:bg-slate-50/50 transition-colors">
                      <td className="p-3 shrink-0">
                        <img src={recipe.image} alt={displayRecipe.name} className="w-10 h-10 object-cover rounded-lg bg-slate-100" />
                      </td>
                      <td className="p-3 font-extrabold">
                        <div>{displayRecipe.name}</div>
                        {language === "fa" && <div className="text-[10px] text-gray-400 font-mono mt-0.5">{recipe.nameEn}</div>}
                      </td>
                      <td className="p-3 font-semibold text-emerald-800 bg-emerald-50/30 rounded-md py-1 mt-2 inline-block">
                        {recipe.category}
                      </td>
                      <td className="p-3 text-slate-600 font-bold">{displayRecipe.priceTierLabel}</td>
                      <td className="p-3">
                        <div className="flex items-center justify-center gap-2">
                          <button
                            onClick={() => handleEditRecipe(recipe)}
                            className="p-2 text-emerald-600 hover:bg-emerald-50 rounded-xl transition-all"
                            title={t("ویرایش دستور", "Edit recipe")}
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDeleteRecipe(recipe.id)}
                            className="p-2 text-red-600 hover:bg-red-50 rounded-xl transition-all"
                            title={t("حذف دستور", "Delete recipe")}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

        </div>

        {/* Right column: Create or Edit Recipe Form */}
        <div className="space-y-6">
          <div id="recipe-editor-form" className="bg-white rounded-3xl p-6 border border-gray-100 shadow-lg space-y-6 self-start">
            <h3 className="font-extrabold text-base text-[#0c3732] border-b border-gray-50 pb-3 flex items-center justify-between">
              <span className="flex items-center gap-2">
                <Plus className="w-5 h-5 text-[#f25b1d]" />
                <span>{editingRecipeId ? t("ویرایش دستور پخت", "Edit recipe") : t("افزودن دستور پخت جدید", "Add a new recipe")}</span>
              </span>
              {editingRecipeId && (
                <button
                  onClick={resetRecipeForm}
                  className="text-[10px] text-gray-400 hover:text-gray-600 underline font-semibold"
                >
                  {t("انصراف", "Cancel")}
                </button>
              )}
            </h3>

            <form onSubmit={handleSaveRecipe} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">{t("نام غذا (فارسی)", "Recipe name (Persian)")}</label>
                <input
                  type="text"
                  required
                  value={recipeForm.name}
                  onChange={(e) => setRecipeForm({ ...recipeForm, name: e.target.value })}
                  placeholder={t("مثال: میرزا قاسمی سنتی", "e.g. Traditional Mirza Ghasemi")}
                  className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold focus:ring-2 focus:ring-emerald-500 transition-all text-right"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">{t("شناسه یکتا (id به انگلیسی)", "Unique ID (English)")}</label>
                <input
                  type="text"
                  required
                  disabled={!!editingRecipeId}
                  value={recipeForm.id}
                  onChange={(e) => setRecipeForm({ ...recipeForm, id: e.target.value })}
                  placeholder="e.g. mirza-ghasemi"
                  className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold focus:ring-2 focus:ring-emerald-500 transition-all text-left placeholder:text-right"
                  dir="ltr"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">{t("نام انگلیسی غذا", "English recipe name")}</label>
                <input
                  type="text"
                  required
                  value={recipeForm.nameEn}
                  onChange={(e) => setRecipeForm({ ...recipeForm, nameEn: e.target.value })}
                  placeholder="e.g. Mirza Ghasemi"
                  className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold focus:ring-2 focus:ring-emerald-500 transition-all text-left placeholder:text-right"
                  dir="ltr"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">{t("دسته‌بندی غذا", "Category")}</label>
                  <select
                    value={recipeForm.category}
                    onChange={(e) => setRecipeForm({ ...recipeForm, category: e.target.value })}
                    className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold focus:ring-2 focus:ring-emerald-500 transition-all text-right"
                  >
                    <option value="healthy">{t("سالم", "Healthy")}</option>
                    <option value="quick">{t("فوری", "Quick")}</option>
                    <option value="budget">{t("اقتصادی", "Budget")}</option>
                    <option value="dessert">{t("دسر", "Dessert")}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">{t("درجه سختی", "Difficulty")}</label>
                  <select
                    value={recipeForm.difficulty}
                    onChange={(e) => setRecipeForm({ ...recipeForm, difficulty: e.target.value })}
                    className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold focus:ring-2 focus:ring-emerald-500 transition-all text-right"
                  >
                    <option value="آسان">{t("آسان", "Easy")}</option>
                    <option value="متوسط">{t("متوسط", "Medium")}</option>
                    <option value="سخت">{t("سخت", "Hard")}</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">{t("مدت طبخ (دقیقه)", "Cook time (minutes)")}</label>
                  <input
                    type="number"
                    required
                    value={recipeForm.duration}
                    onChange={(e) => setRecipeForm({ ...recipeForm, duration: parseInt(e.target.value) })}
                    className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold text-center focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">{t("کالری (کالری)", "Calories")}</label>
                  <input
                    type="number"
                    required
                    value={recipeForm.calories}
                    onChange={(e) => setRecipeForm({ ...recipeForm, calories: parseInt(e.target.value) })}
                    className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold text-center focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">{t("تعداد خدمت", "Servings")}</label>
                  <input
                    type="number"
                    required
                    value={recipeForm.servings}
                    onChange={(e) => setRecipeForm({ ...recipeForm, servings: parseInt(e.target.value) })}
                    className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold text-center focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">{t("سطح قیمت (کد)", "Price tier")}</label>
                  <select
                    value={recipeForm.priceTier}
                    onChange={(e) => setRecipeForm({ ...recipeForm, priceTier: e.target.value })}
                    className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold focus:ring-2 focus:ring-emerald-500"
                  >
                    <option value="cheap">{t("ارزان", "Budget")}</option>
                    <option value="medium">{t("متوسط", "Moderate")}</option>
                    <option value="premium">{t("گران", "Premium")}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">{t("برچسب قیمت (فارسی)", "Price label (Persian)")}</label>
                  <input
                    type="text"
                    required
                    value={recipeForm.priceTierLabel}
                    onChange={(e) => setRecipeForm({ ...recipeForm, priceTierLabel: e.target.value })}
                    placeholder={t("مثال: ارزان (ریال)", "e.g. Budget")}
                    className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              <div className="space-y-3">
                <label className="block text-xs font-bold text-gray-700">{t("تصویر غذا (آپلود مستقیم یا درج آدرس)", "Recipe image (upload or URL)")}</label>
                
                {/* Local Upload Area */}
                <div className="border-2 border-dashed border-gray-200 hover:border-[#789c44] rounded-2xl p-4 bg-gray-50/50 flex flex-col items-center justify-center text-center transition-all relative group">
                  {recipeForm.image ? (
                    <div className="space-y-3 w-full">
                      <img 
                        src={recipeForm.image} 
                        alt={t("پیش‌نمایش تصویر", "Image preview")}
                        className="max-h-36 mx-auto object-cover rounded-xl shadow-md border border-gray-100" 
                      />
                      <div className="flex items-center justify-center gap-2">
                        <button
                          type="button"
                          onClick={() => setRecipeForm({ ...recipeForm, image: "" })}
                          className="px-3 py-1.5 bg-red-50 hover:bg-red-100 text-red-600 rounded-lg text-[10px] font-bold transition-all cursor-pointer"
                        >
                          {t("حذف تصویر", "Remove image")}
                        </button>
                        <span className="text-[10px] text-gray-400 font-bold">{t("پیش‌نمایش تصویر فعلی", "Current image preview")}</span>
                      </div>
                    </div>
                  ) : (
                    <label className="cursor-pointer space-y-2 w-full py-4 flex flex-col items-center justify-center">
                      <div className="w-10 h-10 rounded-full bg-emerald-50 text-[#789c44] flex items-center justify-center group-hover:scale-110 transition-transform">
                        <Upload className="w-5 h-5" />
                      </div>
                      <div className="space-y-1">
                        <p className="text-xs font-extrabold text-slate-800">{t("انتخاب تصویر از کامپیوتر یا موبایل", "Choose an image from your device")}</p>
                        <p className="text-[10px] text-gray-400 font-bold">{t("برای آپلود مستقیم تصویر کلیک کنید", "Click to upload an image")}</p>
                      </div>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e: ChangeEvent<HTMLInputElement>) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            const reader = new FileReader();
                            reader.onloadend = () => {
                              const imageData = reader.result;
                              if (typeof imageData === "string") {
                                setRecipeForm(prev => ({ ...prev, image: imageData }));
                              }
                            };
                            reader.readAsDataURL(file);
                          }
                        }}
                      />
                    </label>
                  )}
                </div>

                {/* Optional URL input */}
                <div>
                  <span className="block text-[10px] text-gray-400 font-extrabold text-center my-1">{t("— یا درج آدرس اینترنتی تصویر (URL) —", "— or enter an image URL —")}</span>
                  <input
                    type="text"
                    required
                    value={recipeForm.image}
                    onChange={(e) => setRecipeForm({ ...recipeForm, image: e.target.value })}
                    placeholder="https://example.com/image.jpg"
                    className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-[10px] font-mono focus:ring-2 focus:ring-emerald-500 text-left"
                    dir="ltr"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">{t("توضیح غذا (خلاصه جذاب)", "Recipe description")}</label>
                <textarea
                  value={recipeForm.description}
                  onChange={(e) => setRecipeForm({ ...recipeForm, description: e.target.value })}
                  rows={2}
                  className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold focus:ring-2 focus:ring-emerald-500 text-right"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">{t("مواد اولیه (هر کدام در یک خط)", "Ingredients (one per line)")}</label>
                <textarea
                  value={recipeForm.ingredients}
                  onChange={(e) => setRecipeForm({ ...recipeForm, ingredients: e.target.value })}
                  rows={4}
                  placeholder={t("۳ عدد بادمجان&#10;۱ پیمانه کشک&#10;۲ عدد پیاز", "3 eggplants&#10;1 cup kashk&#10;2 onions")}
                  className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold focus:ring-2 focus:ring-emerald-500 text-right"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">{t("طرز تهیه (هر مرحله در یک خط)", "Instructions (one step per line)")}</label>
                <textarea
                  value={recipeForm.instructions}
                  onChange={(e) => setRecipeForm({ ...recipeForm, instructions: e.target.value })}
                  rows={4}
                  placeholder={t("مرحله اول: بادمجان‌ها را پوست بگیرید...&#10;مرحله دوم: پیازها را خرد کنید...", "Step 1: Peel the eggplants...&#10;Step 2: Chop the onions...")}
                  className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold focus:ring-2 focus:ring-emerald-500 text-right"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 bg-[#789c44] hover:bg-[#517522] text-white text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>{loading ? t("در حال ثبت...", "Saving...") : editingRecipeId ? t("ذخیره‌سازی ویرایش‌ها", "Save changes") : t("ثبت غذا در پایگاه داده", "Add recipe to database")}</span>
              </button>
            </form>
          </div>
        </div>

      </div>

    </div>
  );
}
