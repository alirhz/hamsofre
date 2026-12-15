import { useState, useRef, useEffect, useCallback, FormEvent } from "react";
import { Search, Heart, Leaf, Clock, ArrowLeftRight, ArrowRight, Star, HelpCircle, Sparkles, BookOpen, Utensils, UtensilsCrossed, Calendar, ChevronLeft, ChevronRight, Camera } from "lucide-react";
import Header from "./components/Header";
import RecipeModal from "./components/RecipeModal";
import WeeklyMealPlanner from "./components/WeeklyMealPlanner";
import RecipesPage from "./components/RecipesPage";
import AIVisionScanner from "./components/AIVisionScanner";
import AccountView from "./components/AccountView";
import AdminPanel from "./components/AdminPanel";
import NotificationCenter, { NotificationItem, NotificationType } from "./components/NotificationCenter";
import { RECIPES_DATA } from "./data";
import { Recipe } from "./types";
import { getGeminiApiKey, getGeminiApiKeyHeaders, GEMINI_API_KEY_CHANGE_EVENT } from "./geminiApiKey";
import { useLanguage } from "./i18n";
import { localizeRecipe } from "./recipeTranslations";

export default function App() {
  const { language, t } = useLanguage();
  const [activeTab, setActiveTab] = useState<"home" | "recipes" | "planner" | "vision" | "account" | "admin">("home");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<"dessert" | "healthy" | "quick" | "budget" | null>(null);
  const [selectedRecipe, setSelectedRecipe] = useState<Recipe | null>(null);
  const [searchIngredientsList, setSearchIngredientsList] = useState<string[]>([]);
  const [tempIngredientText, setTempIngredientText] = useState("");

  const [currentUser, setCurrentUser] = useState<any>(null);
  const [aiConfigured, setAiConfigured] = useState<boolean>(true);

  // Unified recipe database loaded from the persistent backend
  const [allRecipes, setAllRecipes] = useState<Recipe[]>(RECIPES_DATA);
  const [unavailableRecipeImageIds, setUnavailableRecipeImageIds] = useState<Set<string>>(() => new Set());
  const [isGeneratingRecipe, setIsGeneratingRecipe] = useState(false);
  const [generationError, setGenerationError] = useState<string | null>(null);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const recipesSectionRef = useRef<HTMLDivElement>(null);

  // Backend verification state
  const [backendMessage, setBackendMessage] = useState<string | null>(null);
  const [backendStatus, setBackendStatus] = useState<"connecting" | "connected" | "error">("connecting");

  // Global notifications state
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  const dismissNotification = useCallback((id: string) => {
    setNotifications((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const notify = useCallback((message: string, type: NotificationType = "error", title?: string) => {
    if (!message) return;
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setNotifications((prev) => {
      const deduped = prev.filter((item) => item.message !== message);
      return [...deduped.slice(-3), { id, type, title, message }];
    });
    const timeoutMs = type === "error" || type === "warning" ? 7000 : 4500;
    setTimeout(() => {
      setNotifications((prev) => prev.filter((item) => item.id !== id));
    }, timeoutMs);
  }, []);

  const handleRecipeImageError = useCallback((recipeId: string) => {
    setUnavailableRecipeImageIds((previous) => new Set(previous).add(recipeId));
    setSelectedRecipe((previous) => previous?.id === recipeId ? null : previous);
  }, []);

  const handleToggleRecipeSave = useCallback(async (recipeId: string) => {
    try {
      const response = await fetch("/api/user/saved-recipes/toggle", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Requested-With": "HamSofre" },
        credentials: "same-origin",
        body: JSON.stringify({ recipeId }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.error || t("ذخیره دستور غذا ناموفق بود.", "Could not update saved recipes."));
      }
      setCurrentUser((previous) => previous ? { ...previous, savedRecipes: data.savedIds } : previous);
      notify(
        data.isSaved ? t("دستور به فهرست ذخیره‌شده اضافه شد.", "Recipe added to your saved list.") : t("دستور از فهرست ذخیره‌شده حذف شد.", "Recipe removed from your saved list."),
        "success",
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : t("ذخیره دستور غذا ناموفق بود.", "Could not update saved recipes.");
      notify(message, "error");
    }
  }, [notify, t]);

  const fetchAllRecipes = async () => {
    try {
      const response = await fetch("/api/recipes");
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || t("خطا در دریافت لیست دستورهای پخت.", "Failed to fetch the recipe list."));
      }
      if (data.success && Array.isArray(data.recipes)) {
        // Deduplicate recipes by id to ensure absolute safety against React duplicate key warnings
        const uniqueRecipes = data.recipes.filter(
          (recipe: Recipe, index: number, self: Recipe[]) => self.findIndex((r) => r.id === recipe.id) === index
        );
        setAllRecipes(uniqueRecipes);
        setUnavailableRecipeImageIds(new Set());
      }
    } catch (err: any) {
      console.error("Failed to fetch recipes database, fallback to built-in recipes:", err);
      notify(err?.message || t("خطا در بارگذاری دستورهای پخت از سرور؛ نسخه پیش‌فرض نمایش داده می‌شود.", "Could not load recipes from the server; showing the built-in collection."), "warning", t("هشدار ارتباط", "Connection warning"));
    }
  };

  // Fetch current session user, AI status, and recipes from server on initial mount
  useEffect(() => {
    localStorage.removeItem("hamsofre_user");
    fetchAllRecipes();
    const fetchSessionAndAi = async () => {
      try {
        const [meRes, aiRes] = await Promise.all([
          fetch("/api/auth/me", { credentials: "same-origin" }),
          fetch("/api/ai/status", { credentials: "same-origin" }),
        ]);
        const meData = await meRes.json();
        if (meData.success && meData.user) {
          setCurrentUser(meData.user);
        }
        const aiData = await aiRes.json();
        if (aiData.success) {
          setAiConfigured(Boolean(aiData.aiConfigured || getGeminiApiKey()));
        }
      } catch (err) {
        console.error("Failed to verify session or AI status:", err);
      }
    };
    fetchSessionAndAi();
  }, []);

  useEffect(() => {
    const refreshAiStatus = async () => {
      try {
        const response = await fetch("/api/ai/status", {
          credentials: "same-origin",
        });
        const data = await response.json();
        if (data.success) {
          setAiConfigured(Boolean(data.aiConfigured || getGeminiApiKey()));
        }
      } catch (err) {
        console.error("Failed to refresh AI status:", err);
      }
    };

    window.addEventListener(GEMINI_API_KEY_CHANGE_EVENT, refreshAiStatus);
    return () => window.removeEventListener(GEMINI_API_KEY_CHANGE_EVENT, refreshAiStatus);
  }, []);

  useEffect(() => {
    const fetchWelcome = async () => {
      try {
        const response = await fetch("/api/welcome");
        const data = await response.json();
        if (data.success) {
          setAiConfigured(Boolean(data.aiConfigured || getGeminiApiKey()));
          setBackendMessage(
            getGeminiApiKey()
              ? t("اتصال موفق به سرور همسفره! سرویس هوش‌مصنوعی آماده به کار است.", "Connected to HamSofre. AI services are ready.")
              : data.message
          );
          setBackendStatus("connected");
          // Hide toast after 6 seconds
          setTimeout(() => {
            setBackendMessage(null);
          }, 6000);
        } else {
          setBackendStatus("error");
        }
      } catch (err) {
        console.error("Backend offline:", err);
        setBackendStatus("error");
        notify(t("برقراری ارتباط با سرور هم‌سفره با خطا مواجه شد.", "Could not connect to the HamSofre server."), "error", t("خطای اتصال", "Connection error"));
      }
    };
    fetchWelcome();
  }, [notify]);

  // Scroll to recipes section helper
  const scrollToRecipes = () => {
    recipesSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handleGenerateRecipe = async () => {
    const trimmed = searchQuery.trim();
    if (!trimmed) return;

    if (!currentUser) {
      const msg = t("برای استفاده از سرآشپز هوشمند هوش‌مصنوعی هم‌سفره، ابتدا باید وارد حساب کاربری خود شوید.", "Sign in to use the HamSofre AI chef.");
      setGenerationError(msg);
      notify(msg, "warning", t("نیاز به ورود", "Sign-in required"));
      return;
    }

    if (!aiConfigured) {
      const msg = t("برای استفاده از هوش مصنوعی، کلید Gemini را در تنظیمات حساب کاربری وارد کنید.", "Add your Gemini API key in account settings to use AI.");
      setGenerationError(msg);
      notify(msg, "error", t("خطای هوش مصنوعی", "AI error"));
      return;
    }

    setIsGeneratingRecipe(true);
    setGenerationError(null);

    try {
      const response = await fetch("/api/gemini/generate-recipe", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Requested-With": "HamSofre",
          ...getGeminiApiKeyHeaders(),
        },
        credentials: "same-origin",
        body: JSON.stringify({ query: trimmed, language }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || t("خطایی در دریافت دستور پخت هوشمند به وجود آمد.", "Failed to generate the recipe."));
      }

      if (data.success && data.recipe) {
        const newRecipe = data.recipe;
        // Prepend so it is showcased at the top of the list dynamically, and filter out any existing to avoid duplicate key issues
        setAllRecipes((prev) => [newRecipe, ...prev.filter((r) => r.id !== newRecipe.id)]);
        setSelectedRecipe(newRecipe);
      } else {
        throw new Error(data.error || t("خطای ناشناخته در زمان دریافت دستور پخت.", "An unknown error occurred while generating the recipe."));
      }
    } catch (err: any) {
      console.error(err);
      const msg = err.message || t("پوزش می‌طلبیم، سرآشپز همسفره در حال حاضر پرمشغله است. لطفا لحظاتی دیگر تلاش فرمایید!", "Sorry, the HamSofre chef is busy right now. Please try again in a moment.");
      setGenerationError(msg);
      notify(msg, "error", t("خطا در ساخت دستور پخت", "Recipe generation error"));
    } finally {
      setIsGeneratingRecipe(false);
    }
  };

  const handleAddIngredient = (e: FormEvent) => {
    e.preventDefault();
    const val = tempIngredientText.trim();
    if (val && !searchIngredientsList.includes(val)) {
      setSearchIngredientsList((prev) => [...prev, val]);
      setTempIngredientText("");
    }
  };

  const handleRemoveIngredient = (ing: string) => {
    setSearchIngredientsList((prev) => prev.filter((i) => i !== ing));
  };

  // Dynamic filtering of recipes based on both:
  // 1. Text input search
  // 2. Clickable search categories
  // 3. Ingredient list tags
  const filteredRecipes = allRecipes.filter((recipe) => {
    if (!recipe.image?.trim() || unavailableRecipeImageIds.has(recipe.id)) {
      return false;
    }

    // Category match
    if (selectedCategory && recipe.category !== selectedCategory) {
      return false;
    }

    // Text search (checks both Persian and English name)
    const matchesQuery = searchQuery
      ? recipe.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        recipe.nameEn.toLowerCase().includes(searchQuery.toLowerCase()) ||
        recipe.ingredients.some((i) => i.toLowerCase().includes(searchQuery.toLowerCase()))
      : true;

    if (!matchesQuery) return false;

    // Ingredient list matches (checks if recipe contains any/all specified ingredients)
    if (searchIngredientsList.length > 0) {
      const matchAny = searchIngredientsList.some((searchIng) =>
        recipe.ingredients.some((recipeIng) =>
          recipeIng.toLowerCase().includes(searchIng.toLowerCase())
        )
      );
      if (!matchAny) return false;
    }

    return true;
  });

  const clearAllFilters = () => {
    setSearchQuery("");
    setSelectedCategory(null);
    setSearchIngredientsList([]);
    setTempIngredientText("");
  };

  const renderAILoginGate = (title: string, description: string) => {
    return (
      <div className="px-4 my-16 sm:my-20">
        <div className="max-w-md mx-auto p-6 sm:p-8 bg-white rounded-3xl border border-gray-100 shadow-xl text-center space-y-6 animate-fade-in text-right overflow-hidden">
          <div className="w-16 h-16 bg-[#f25b1d]/10 text-[#f25b1d] rounded-2xl flex items-center justify-center font-bold text-3xl mx-auto shadow-inner animate-bounce">
            🔐
          </div>
          <div className="space-y-2 text-center">
            <h3 className="text-xl font-black text-[#0c3732] persian-prose">{title}</h3>
            <p className="text-xs sm:text-sm text-gray-500 leading-7 font-semibold persian-prose">
              {description}
            </p>
          </div>
          <button
            onClick={() => setActiveTab("account")}
            className="w-full py-3.5 bg-[#0c3732] hover:bg-[#154c46] text-white text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer shadow-md active:scale-95"
          >
            <span>{t("ورود یا ثبت‌نام در هم‌سفره", "Sign in or create a HamSofre account")}</span>
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-[#fafafa] flex flex-col font-sans selection:bg-[#faf9f6]">
      
      {/* Global Error / Alert Notification Toasts */}
      <NotificationCenter notifications={notifications} onDismiss={dismissNotification} />

      {/* 1. Header Component */}
      <Header activeTab={activeTab} setActiveTab={setActiveTab} currentUser={currentUser} />

      {/* Backend connection states feedback banners */}
      {backendMessage && (
        <div className="bg-emerald-50 border-b border-emerald-100 py-3 px-4 text-center animate-fade-in select-none transition-all">
          <div className="max-w-4xl mx-auto flex items-center justify-center space-x-2 space-x-reverse text-emerald-800 text-xs font-bold">
            <span className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse shrink-0"></span>
            <span>{backendMessage}</span>
          </div>
        </div>
      )}

      {backendStatus === "error" && (
        <div className="bg-amber-50 border-b border-amber-100 py-3 px-4 text-center animate-fade-in selection:bg-amber-100 select-none transition-all">
          <div className="max-w-4xl mx-auto flex flex-col sm:flex-row items-center justify-center gap-2 sm:gap-4 text-amber-900 text-xs font-bold">
            <div className="flex items-center space-x-2 space-x-reverse">
              <span className="w-2 h-2 bg-amber-500 rounded-full animate-ping shrink-0"></span>
              <span>{t("عدم دسترسی به سرور هوش‌مصنوعی همسفره!", "HamSofre AI server is unavailable.")}</span>
            </div>
            <p className="text-[10px] text-amber-700 font-medium">
              {t("برای فعال‌سازی هوش مصنوعی، کلید Gemini را در تنظیمات حساب کاربری وارد کنید.", "Add your Gemini API key in account settings to enable AI features.")}
            </p>
          </div>
        </div>
      )}

      {/* Main Tab switching container */}
      <main className="flex-1">
        {activeTab === "home" ? (
          <>
            {/* 2. Hero Section - Deep Teal Emerald matching visual design exactly */}
            <section className="bg-[#0c3732] text-white py-16 px-4 sm:px-6 lg:px-8 relative overflow-hidden transition-all duration-300">
              
              {/* Abstract decorative ambient background meshes */}
              <div className="absolute top-0 right-1/4 w-[600px] h-[600px] bg-emerald-950/20 rounded-full blur-[80px] -z-10 pointer-events-none"></div>
              <div className="absolute bottom-0 left-1/3 w-[400px] h-[400px] bg-teal-900/30 rounded-full blur-[60px] -z-10 pointer-events-none"></div>

              <div className="max-w-4xl mx-auto text-center space-y-8 select-none">
                
                {/* Logo badge */}
                <div className="flex justify-center">
                  <div className="inline-flex items-center space-x-2 space-x-reverse px-4 py-1.5 bg-white/5 border border-white/10 rounded-full backdrop-blur-md">
                    <span className="w-2 h-2 bg-[#f25b1d] rounded-full animate-ping"></span>
                    <span className="text-xs font-bold text-emerald-200">{t("کدبانوی باهوش خونه‌تون", "Your smart kitchen companion")}</span>
                  </div>
                </div>

                {/* Hero Headings matched exactly as requested */}
                <div className="space-y-3">
                  <h2 className="text-4xl md:text-5xl font-black tracking-tight leading-tight">
                    {t("با مواد خونه‌تون", "Cook with")}
                  </h2>
                  <h2 className="text-4xl md:text-5xl font-black tracking-tight text-[#f25b1d] leading-tight-accent">
                    {t("غذای خوشمزه درست کنید", "what you have at home")}
                  </h2>
                  <p className="text-xs sm:text-sm text-emerald-100/70 font-medium tracking-wide mt-2">
                    {t("با مواد موجود در خانه، غذای خوشمزه درست کنید", "Cook delicious meals with what you already have at home")}
                  </p>
                </div>

                {/* Search Bar matching mockup style */}
                <div className="max-w-2xl mx-auto bg-white text-gray-800 rounded-3xl p-2.5 shadow-2xl flex flex-col md:flex-row items-center border border-white/10 gap-2">
                  
                  {/* Left part: Input field */}
                  <div className="flex items-center space-x-3 space-x-reverse px-3 py-1 flex-1 w-full">
                    <Search className="w-5 h-5 text-gray-400 shrink-0" />
                    <input
                      ref={searchInputRef}
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          handleGenerateRecipe();
                        }
                      }}
                      disabled={isGeneratingRecipe}
                      placeholder={t("مواد خونه‌تون رو بنویسید... مثلاً: تخم مرغ، سیب‌زمینی، گوجه", "Enter your ingredients... e.g. eggs, potatoes, tomatoes")}
                      className="w-full bg-transparent border-0 text-xs focus:outline-hidden text-gray-800 font-medium placeholder:text-gray-400 disabled:opacity-60"
                    />
                  </div>

                  {/* Right part: Orange button matching design */}
                  <button
                    onClick={handleGenerateRecipe}
                    disabled={isGeneratingRecipe || !searchQuery.trim()}
                    className="w-full md:w-auto px-6 py-3.5 bg-[#f25b1d] hover:bg-[#d64711] text-white text-xs font-bold rounded-2xl transition-all duration-300 flex items-center justify-center space-x-2 space-x-reverse shadow-md cursor-pointer active:scale-95 shrink-0 select-none disabled:opacity-55 disabled:cursor-not-allowed"
                  >
                    {isGeneratingRecipe ? (
                      <span className="flex items-center space-x-2 space-x-reverse">
                        <span className="w-2 h-2 bg-white rounded-full animate-ping"></span>
                        <span>{t("در حال ساخت دستور...", "Creating your recipe...")}</span>
                      </span>
                    ) : (
                      <>
                        <span>{t("پیدا کنید", "Find recipes")}</span>
                        <ArrowRight className="w-4 h-4 scale-x-[-1]" />
                      </>
                    )}
                  </button>

                </div>

                {/* AI Loading State Overlay in home */}
                {isGeneratingRecipe && (
                  <div className="max-w-md mx-auto bg-[#0a2f2b]/95 border border-emerald-500/25 rounded-2xl p-4 text-white flex items-center justify-between shadow-xl animate-pulse space-x-4 space-x-reverse text-right">
                    <div className="flex items-center space-x-3 space-x-reverse">
                      <div className="p-2.5 bg-[#f25b1d] rounded-xl text-white">
                        <Sparkles className="w-5 h-5 animate-spin text-white" />
                      </div>
                      <div>
                        <h4 className="font-extrabold text-xs text-[#f25b1d]">{t("سرآشپز هوشمند در حال فوت و فن...", "Your AI chef is working its magic...")}</h4>
                        <p className="text-[10px] text-emerald-200/90 mt-0.5">{t("در حال خلق برترین دستور پخت سنتی و خوشمزه از روی مواد شما!", "Creating a delicious recipe with your ingredients!")}</p>
                      </div>
                    </div>
                    {/* Animated bars */}
                    <div className="flex items-center space-x-1 shrink-0">
                      <span className="w-1 h-4 bg-amber-400 rounded-full animate-bounce [animation-delay:0.1s]"></span>
                      <span className="w-1 h-6 bg-[#f25b1d] rounded-full animate-bounce [animation-delay:0.3s]"></span>
                      <span className="w-1 h-3 bg-teal-400 rounded-full animate-bounce [animation-delay:0.5s]"></span>
                    </div>
                  </div>
                )}

                {/* AI Error feedback */}
                {generationError && (
                  <div className="max-w-md mx-auto bg-red-500/10 border border-red-500/30 rounded-2xl p-4 text-red-100 flex items-center justify-between text-right animate-fade-in">
                    <p className="text-[11px] font-bold leading-normal">{generationError}</p>
                    <button onClick={() => setGenerationError(null)} className="text-[10px] opacity-75 hover:opacity-100 underline shrink-0 mr-4">{t("متوجه شدم", "Got it")}</button>
                  </div>
                )}

                {/* Categories filtering selection row */}
                <div className="space-y-3.5">
                  <p className="text-xs text-emerald-200/60 font-semibold">{t("یا یک دسته انتخاب کنید", "Or choose a category")}</p>
                  
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3 max-w-3xl mx-auto">
                    
                    {/* Category: مقرون به صرفه (Budget / Cheap) */}
                    <button
                      onClick={() => {
                        setSelectedCategory(selectedCategory === "budget" ? null : "budget");
                        scrollToRecipes();
                      }}
                      className={`flex flex-col items-center justify-center p-4 rounded-2xl border transition-all duration-300 cursor-pointer ${
                        selectedCategory === "budget"
                          ? "bg-[#f25b1d] border-[#f25b1d] text-white shadow-md scale-105"
                          : "bg-[#103e39] border-white/10 text-white hover:border-emerald-400 hover:bg-[#154c46]"
                      }`}
                    >
                      <span className="text-xs font-bold">{t("مقرون‌به‌صرفه", "Budget-friendly")}</span>
                      <span className="text-[9px] opacity-60 font-medium mt-0.5">Budget Saving</span>
                    </button>

                    {/* Category: سریع (Quick) */}
                    <button
                      onClick={() => {
                        setSelectedCategory(selectedCategory === "quick" ? null : "quick");
                        scrollToRecipes();
                      }}
                      className={`flex flex-col items-center justify-center p-4 rounded-2xl border transition-all duration-300 cursor-pointer ${
                        selectedCategory === "quick"
                          ? "bg-[#f25b1d] border-[#f25b1d] text-white shadow-md scale-105"
                          : "bg-[#103e39] border-white/10 text-white hover:border-emerald-400 hover:bg-[#154c46]"
                      }`}
                    >
                      <Clock className="w-5 h-5 mb-1.5 text-amber-300" />
                      <span className="text-xs font-bold">{t("سریع", "Quick")}</span>
                      <span className="text-[9px] opacity-60 font-medium mt-0.5">Under 30m</span>
                    </button>

                    {/* Category: سالم (Healthy) */}
                    <button
                      onClick={() => {
                        setSelectedCategory(selectedCategory === "healthy" ? null : "healthy");
                        scrollToRecipes();
                      }}
                      className={`flex flex-col items-center justify-center p-4 rounded-2xl border transition-all duration-300 cursor-pointer ${
                        selectedCategory === "healthy"
                          ? "bg-[#f25b1d] border-[#f25b1d] text-white shadow-md scale-105"
                          : "bg-[#103e39] border-white/10 text-white hover:border-emerald-400 hover:bg-[#154c46]"
                      }`}
                    >
                      <Leaf className="w-5 h-5 mb-1.5 text-amber-300" />
                      <span className="text-xs font-bold">{t("سالم", "Healthy")}</span>
                      <span className="text-[9px] opacity-60 font-medium mt-0.5">Healthy Green</span>
                    </button>

                    {/* Category: دسر (Dessert) */}
                    <button
                      onClick={() => {
                        setSelectedCategory(selectedCategory === "dessert" ? null : "dessert");
                        scrollToRecipes();
                      }}
                      className={`flex flex-col items-center justify-center p-4 rounded-2xl border transition-all duration-300 cursor-pointer ${
                        selectedCategory === "dessert"
                          ? "bg-[#f25b1d] border-[#f25b1d] text-white shadow-md scale-105"
                          : "bg-[#103e39] border-white/10 text-white hover:border-emerald-400 hover:bg-[#154c46]"
                      }`}
                    >
                      <Heart className="w-5 h-5 mb-1.5 text-amber-300" />
                      <span className="text-xs font-bold">{t("دسر", "Dessert")}</span>
                      <span className="text-[9px] opacity-60 font-medium mt-0.5">Sweet Treats</span>
                    </button>

                  </div>

                </div>

                {/* Sub Pill Buttons match mockup */}
                <div className="flex flex-col sm:flex-row items-center justify-center gap-3.5 pt-4">
                  
                  {/* Create Weekly plan pill-link */}
                  <button
                    onClick={() => setActiveTab("planner")}
                    className="w-full sm:w-auto px-6 py-3 bg-[#789c44] hover:bg-[#8bb54f] text-white text-xs font-bold rounded-full transition-all duration-300 flex items-center justify-center space-x-2 space-x-reverse cursor-pointer shadow-md"
                  >
                    <span>{t("برنامه غذایی هفتگی بسازید 🗓️", "Create a weekly meal plan 🗓️")}</span>
                  </button>

                  {/* All recipes pill-link */}
                  <button
                    onClick={() => {
                      clearAllFilters();
                      scrollToRecipes();
                    }}
                    className="w-full sm:w-auto px-6 py-3 border border-white/30 hover:border-white/80 hover:bg-white/5 text-white text-xs font-bold rounded-full transition-all duration-300 flex items-center justify-center space-x-2 space-x-reverse cursor-pointer"
                  >
                    <span>{t("همه دستورها 📜", "All recipes 📜")}</span>
                  </button>

                </div>

              </div>

            </section>

            {/* 3. Sub-Hero Banner Header matching mockup */}
            <div className="bg-white border-b border-gray-100 py-10 px-4 text-center space-y-2 shadow-xs transition-colors">
              <h3 className="text-xl md:text-2xl font-black text-[#0c3732] tracking-tight">
                {t("دستورهای آسان، بر اساس مواد خونه‌تون", "Easy recipes based on what you have at home")}
              </h3>
              <p className="text-xs text-gray-500 font-medium tracking-wide">
                {t("بدون دورریز • صرفه‌جویی • غذای سالم‌تر", "No waste • Save money • Eat better")}
              </p>
            </div>

            {/* 4. AI Features Smart Suite Showcase - Highlighting the AI-focused nature of the project */}
            <section className="py-16 px-4 bg-[#fafafa] border-b border-gray-100">
              <div className="max-w-6xl mx-auto space-y-12">
                
                <div className="text-center space-y-2">
                  <div className="inline-flex items-center space-x-1 space-x-reverse px-3 py-1 bg-emerald-50 text-[#0c3732] text-[10px] font-black rounded-full mb-2">
                    <span>{t("✦ فناوری اختصاصی هم‌سفره", "✦ HamSofre technology")}</span>
                  </div>
                  <h3 className="text-3xl font-black text-[#0c3732]">{t("ویژگی‌های هوشمند هوش‌مصنوعی هم‌سفره", "Smart AI features from HamSofre")}</h3>
                  <p className="text-xs text-gray-400 font-medium">Discover our powerful suite of smart, AI-driven culinary tools</p>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                  
                  {/* Card 1: Vision Scanner */}
                  <div className="bg-white rounded-3xl p-6 border border-gray-100 hover:border-emerald-200 hover:shadow-lg transition-all duration-300 flex flex-col justify-between space-y-6 relative overflow-hidden group">
                    <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-50 rounded-bl-[100px] -z-10 opacity-40 group-hover:scale-110 transition-transform duration-300"></div>
                    
                    <div className="space-y-4">
                      <div className="w-12 h-12 bg-emerald-50 text-[#0c3732] rounded-2xl flex items-center justify-center font-bold text-lg shadow-inner group-hover:scale-105 transition-transform">
                        📸
                      </div>
                      <div className="space-y-2">
                        <span className="bg-[#f25b1d]/10 text-[#f25b1d] text-[9px] font-black px-2 py-0.5 rounded-md uppercase">
                          {t("بروزرسانی جدید ✦", "NEW ✦")}
                        </span>
                        <h4 className="text-base font-black text-gray-800">{t("اسکنر تصویری یخچال و آنالیز کالری", "Visual fridge scanner and calorie analysis")}</h4>
                        <p className="text-xs text-gray-500 leading-relaxed font-semibold">
                          {t("دیگر نیازی به ثبت دستی کالری‌ها ندارید! با گرفتن یک عکس ساده از غذا، هوش مصنوعی هم‌سفره کالری دقیق، درشت مغذی‌ها و مواد مغذی آن را آنالیز می‌کند. یا درب یخچال را اسکن کرده تا مواد اولیه را بشناسد!", "Skip manual calorie tracking. Take a photo of your meal to estimate its calories and nutrients, or scan your fridge to identify ingredients.")}
                        </p>
                      </div>
                    </div>

                    <div className="space-y-4 pt-4 border-t border-gray-50">
                      <ul className="text-[11px] text-gray-400 space-y-2 font-bold">
                        <li className="flex items-center gap-1.5 text-emerald-800">
                          <span>✔</span> {t("آنالیز هوشمند عکس بشقاب غذا", "Analyze a meal photo")}
                        </li>
                        <li className="flex items-center gap-1.5 text-emerald-800">
                          <span>✔</span> {t("تخمین سریع درشت مغذی‌ها و پروتئین", "Estimate macros and protein")}
                        </li>
                        <li className="flex items-center gap-1.5 text-emerald-800">
                          <span>✔</span> {t("اسکن درب یخچال برای تشخیص مواد اولیه", "Scan your fridge to identify ingredients")}
                        </li>
                      </ul>

                      <button
                        onClick={() => setActiveTab("vision")}
                        className="w-full py-3 bg-[#0c3732] hover:bg-[#154c46] text-white text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer shadow-xs"
                      >
                        <Camera className="w-4 h-4" />
                        <span>{t("بخش اسکنر تصویری هوشمند", "Open the visual scanner")}</span>
                      </button>
                    </div>
                  </div>

                  {/* Card 2: AI Weekly Meal Planner */}
                  <div className="bg-white rounded-3xl p-6 border border-gray-100 hover:border-emerald-200 hover:shadow-lg transition-all duration-300 flex flex-col justify-between space-y-6 relative overflow-hidden group">
                    <div className="absolute top-0 right-0 w-32 h-32 bg-[#789c44]/10 rounded-bl-[100px] -z-10 opacity-40 group-hover:scale-110 transition-transform duration-300"></div>

                    <div className="space-y-4">
                      <div className="w-12 h-12 bg-[#789c44]/10 text-[#789c44] rounded-2xl flex items-center justify-center font-bold text-lg shadow-inner group-hover:scale-105 transition-transform">
                        🗓️
                      </div>
                      <div className="space-y-2">
                        <span className="bg-[#789c44]/10 text-[#789c44] text-[9px] font-black px-2 py-0.5 rounded-md uppercase">
                          {t("ویژه رژیم شما ✦", "MADE FOR YOUR DIET ✦")}
                        </span>
                        <h4 className="text-base font-black text-gray-800">{t("برنامه‌ریز هفتگی هوشمند غذایی", "Smart weekly meal planner")}</h4>
                        <p className="text-xs text-gray-500 leading-relaxed font-semibold">
                          {t("برنامه غذایی منحصر‌به‌فرد خود را برای تمام طول هفته بسازید! هم‌سفره بر اساس رژیم انتخابی و مواد موجود در منزل شما، برنامه‌ای ایده‌آل طراحی کرده و مواد مورد نیاز را لیست می‌کند.", "Build a personalized weekly meal plan. HamSofre uses your dietary preferences and ingredients to create a plan and shopping list.")}
                        </p>
                      </div>
                    </div>

                    <div className="space-y-4 pt-4 border-t border-gray-50">
                      <ul className="text-[11px] text-gray-400 space-y-2 font-bold">
                        <li className="flex items-center gap-1.5 text-emerald-800">
                          <span>✔</span> {t("هماهنگ با اهداف کالری‌شمار و تناسب اندام", "Supports calorie and fitness goals")}
                        </li>
                        <li className="flex items-center gap-1.5 text-[#789c44]">
                          <span>✔</span> {t("ساخت خودکار لیست خرید متمرکز هفتگی", "Creates a consolidated weekly shopping list")}
                        </li>
                        <li className="flex items-center gap-1.5 text-[#789c44]">
                          <span>✔</span> {t("هماهنگی با رژیم‌های کتوژنیک و گیاه‌خواری", "Works with keto and vegetarian diets")}
                        </li>
                      </ul>

                      <button
                        onClick={() => setActiveTab("planner")}
                        className="w-full py-3 bg-[#789c44] hover:bg-[#517522] text-white text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer shadow-xs"
                      >
                        <Calendar className="w-4 h-4" />
                        <span>{t("طراحی برنامه غذایی هفتگی", "Plan your week")}</span>
                      </button>
                    </div>
                  </div>

                  {/* Card 3: AI Persian Master Chef */}
                  <div className="bg-white rounded-3xl p-6 border border-gray-100 hover:border-emerald-200 hover:shadow-lg transition-all duration-300 flex flex-col justify-between space-y-6 relative overflow-hidden group">
                    <div className="absolute top-0 right-0 w-32 h-32 bg-[#f25b1d]/10 rounded-bl-[100px] -z-10 opacity-40 group-hover:scale-110 transition-transform duration-300"></div>

                    <div className="space-y-4">
                      <div className="w-12 h-12 bg-[#f25b1d]/10 text-[#f25b1d] rounded-2xl flex items-center justify-center font-bold text-lg shadow-inner group-hover:scale-105 transition-transform">
                        🍳
                      </div>
                      <div className="space-y-2">
                        <span className="bg-[#f25b1d]/10 text-[#f25b1d] text-[9px] font-black px-2 py-0.5 rounded-md uppercase">
                          {t("فوق خلاقانه ✦", "CREATIVE ✦")}
                        </span>
                        <h4 className="text-base font-black text-gray-800">{t("سرآشپز اختصاصی هوش مصنوعی", "Your personal AI chef")}</h4>
                        <p className="text-xs text-gray-500 leading-relaxed font-semibold">
                          {t("تنها نام چند ماده اولیه موجود در یخچال یا کمد آشپزخانه را وارد کنید تا سرآشپز هوش مصنوعی هم‌سفره در چشم به هم زدنی یک دستور پخت کامل، حرفه‌ای و گام‌به‌گام با فوت و فن‌های اصیل طبخ ایرانی برای شما خلق کند.", "Enter a few ingredients you have on hand and HamSofre's AI chef will create a complete, step-by-step recipe inspired by Persian cooking.")}
                        </p>
                      </div>
                    </div>

                    <div className="space-y-4 pt-4 border-t border-gray-50">
                      <ul className="text-[11px] text-gray-400 space-y-2 font-bold">
                        <li className="flex items-center gap-1.5 text-emerald-800">
                          <span>✔</span> {t("جلوگیری ۱۰۰٪ از هدررفت مواد غذایی", "Reduce food waste")}
                        </li>
                        <li className="flex items-center gap-1.5 text-[#f25b1d]">
                          <span>✔</span> {t("دستور پخت مصور همراه با مدت زمان دقیق", "Recipes with clear cooking times")}
                        </li>
                        <li className="flex items-center gap-1.5 text-emerald-800">
                          <span>✔</span> {t("ذخیره‌سازی خودکار در بخش علاقه‌مندی‌ها", "Save recipes to your favorites")}
                        </li>
                      </ul>

                      <button
                        onClick={() => {
                          window.scrollTo({ top: 0, behavior: "smooth" });
                          searchInputRef.current?.focus();
                        }}
                        className="w-full py-3 bg-[#f25b1d] hover:bg-[#d64711] text-white text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer shadow-xs"
                      >
                        <Sparkles className="w-4 h-4 animate-pulse" />
                        <span>{t("ساخت هوشمند غذا با سرآشپز", "Create a recipe with AI")}</span>
                      </button>
                    </div>
                  </div>

                </div>

              </div>
            </section>

            {/* 5. " غداهای محبوب" Recipe Grid catalog matching mock setup */}
            <section ref={recipesSectionRef} className="py-16 px-4 bg-white scroll-mt-20">
              <div className="max-w-6xl mx-auto space-y-10">
                
                {/* Header indicators */}
                <div className="flex flex-col sm:flex-row items-center justify-between gap-4 border-b border-gray-50 pb-5">
                  <div className="space-y-1">
                    <h3 className={`text-xl font-black text-[#0c3732] ${language === "fa" ? "text-right" : "text-left"}`}>{t("غذاهای محبوب", "Popular recipes")}</h3>
                    <p className="text-[10px] text-gray-400 font-medium">{t("دستورهای پرطرفدار", "Popular recipes")}</p>
                  </div>

                  {/* Active filters indicators */}
                  {(searchQuery || selectedCategory || searchIngredientsList.length > 0) && (
                    <div className="flex items-center space-x-2 space-x-reverse">
                      <button
                        onClick={clearAllFilters}
                        className="text-[10px] px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-600 rounded-lg font-bold transition-all cursor-pointer"
                      >
                        {t("پاک کردن فیلترها (نمایش همه)", "Clear filters (show all)")}
                      </button>
                    </div>
                  )}
                </div>

                {/* Grid */}
                {filteredRecipes.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                    {filteredRecipes.map((recipe) => {
                      const displayRecipe = localizeRecipe(recipe, language);
                      return (
                      <div
                        key={recipe.id}
                        onClick={() => setSelectedRecipe(recipe)}
                        className="bg-white rounded-3xl overflow-hidden border border-gray-100 shadow-xs hover:shadow-md hover:border-emerald-100 transition-all duration-300 flex flex-col h-full cursor-pointer group"
                      >
                        {/* Image aspect wrap */}
                        <div className="h-52 relative bg-slate-50 overflow-hidden shrink-0">
                          <img
                            src={recipe.image}
                            alt={displayRecipe.name}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                            referrerPolicy="no-referrer"
                            onError={() => handleRecipeImageError(recipe.id)}
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent"></div>
                          {/* Time badge inside pic */}
                          <div className="absolute top-3 right-3 bg-white/90 text-[#0c3732] px-2.5 py-1 rounded-md text-[10px] font-bold backdrop-blur-xs flex items-center space-x-1 space-x-reverse border border-white/5">
                            <Clock className="w-3.5 h-3.5 text-brand-orange" />
                            <span>{recipe.duration} {t("دقیقه", "min")}</span>
                          </div>
                        </div>

                        {/* Text card content */}
                        <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                          
                          <div className="space-y-2">
                            <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-wider text-brand-orange">
                              <span>{displayRecipe.difficulty}</span>
                              <span className="bg-emerald-50 text-[#0c3732] px-2 py-0.5 rounded-md text-[9px] font-extrabold uppercase">
                                {recipe.category}
                              </span>
                            </div>

                            <div className="space-y-0.5">
                              <h4 className="text-base font-black text-gray-800 group-hover:text-[#0c3732] transition-colors">
                                {displayRecipe.name}
                              </h4>
                              {language === "fa" && <p className="text-xs text-gray-400 font-mono tracking-wide">{recipe.nameEn}</p>}
                            </div>

                            <p className="text-xs text-gray-500 line-clamp-2 leading-relaxed">
                              {displayRecipe.description}
                            </p>
                          </div>

                          {/* Card bottom footer stats */}
                          <div className="border-t border-gray-50 pt-3 flex items-center justify-between text-xs text-gray-500">
                            <span className="flex items-center space-x-1 space-x-reverse font-bold text-slate-700">
                              <span>{displayRecipe.priceTierLabel}</span>
                            </span>
                            <span className="text-[10px] text-gray-400 font-medium">{t(`سفره ${recipe.servings} نفره`, `Serves ${recipe.servings}`)}</span>
                          </div>

                        </div>

                      </div>
                      );
                    })}
                  </div>
                ) : (
                  /* Empty state display */
                  <div className="bg-slate-50 rounded-2xl p-8 text-center flex flex-col items-center justify-center min-h-[300px] border border-dashed border-gray-200">
                    <HelpCircle className="w-12 h-12 text-gray-400 mb-2 animate-bounce" />
                    <h5 className="font-extrabold text-[#0c3732] text-sm">{t("دستور پخت منطبقی پیدا نشد!", "No matching recipes found.")}</h5>
                    <p className="text-xs text-gray-500 mt-1 max-w-sm leading-relaxed">
                      {t("نگران نباشید دوست عزیز! با زدن دکمه زیر تمام دستورها را آشکار کنید، یا در بات سرآشپز (گوشه پایین) در میان بگذارید تا راهنماییتان کنم.", "Try clearing your filters to see all recipes, or ask the chef assistant for help.")}
                    </p>
                    <button
                      onClick={clearAllFilters}
                      className="mt-4 px-4 py-2 bg-[#0c3732] hover:bg-[#184c46] text-white text-xs font-bold rounded-xl transition-all cursor-pointer"
                    >
                      {t("نمایش تمامی دستورهای پلو و خورش‌ها", "Show all recipes")}
                    </button>
                  </div>
                )}

                {/* Clean View all command button below cards matches mockup footer */}
                <div className="flex justify-center pt-4">
                  <button
                    onClick={() => {
                      clearAllFilters();
                      scrollToRecipes();
                    }}
                    className="px-6 py-3.5 bg-[#001D1A] hover:bg-[#002f2a] text-white text-xs font-extrabold rounded-xl transition-all duration-300 flex items-center space-x-2.5 space-x-reverse shadow-md cursor-pointer select-none active:scale-95"
                  >
                    <span>{t("مشاهده همه دستورها", "View all recipes")}</span>
                    <span className="text-amber-300">←</span>
                  </button>
                </div>

              </div>
            </section>

            {/* 6. "همین الان شروع کنید" CTA banner block matching mockup layout */}
            <section className="bg-[#0c3732] text-white py-16 px-4 text-center space-y-6 relative overflow-hidden shrink-0">
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[400px] h-[400px] bg-emerald-900/40 rounded-full blur-[70px] pointer-events-none"></div>
              
              <div className="max-w-2xl mx-auto space-y-6 select-none relative z-10">
                <div className="space-y-1">
                  <h3 className="text-2xl md:text-3xl font-black tracking-tight">{t("همین الان شروع کنید", "Get started today")}</h3>
                  <p className="text-xs text-emerald-200/60 font-medium">Start cooking delicious meals today</p>
                </div>
                
                {/* Scroll to top-search input trigger */}
                <button
                  onClick={() => {
                    window.scrollTo({ top: 0, behavior: "smooth" });
                    searchInputRef.current?.focus();
                  }}
                  className="px-8 py-4 bg-[#f25b1d] hover:bg-[#d64711] text-white text-sm font-black rounded-2xl transition-all duration-300 shadow-lg cursor-pointer transform hover:scale-105"
                >
                  {t("یک دستور پخت پیدا کنید", "Find a recipe")}
                </button>
              </div>
            </section>
          </>
        ) : activeTab === "recipes" ? (
          <RecipesPage
            recipes={allRecipes.filter((recipe) => recipe.image?.trim() && !unavailableRecipeImageIds.has(recipe.id))}
            currentUser={currentUser}
            unavailableRecipeImageIds={unavailableRecipeImageIds}
            onSelectRecipe={setSelectedRecipe}
            onImageError={handleRecipeImageError}
            onRefreshRecipes={fetchAllRecipes}
            onGoToAccount={() => setActiveTab("account")}
            onNotify={notify}
          />
        ) : activeTab === "planner" ? (
          /* Weekly meal planner tab view container with login gate protection */
          currentUser ? (
            <WeeklyMealPlanner userId={currentUser?.uid} aiConfigured={aiConfigured} onNotify={notify} />
          ) : (
            renderAILoginGate(
              t("برنامه‌ریز هفتگی هوشمند غذایی", "Smart weekly meal planner"),
              t("برای طراحی برنامه غذایی اختصاصی هفتگی هماهنگ با رژیم و مواد اولیه شما توسط هوش مصنوعی هم‌سفره، لطفاً ابتدا وارد حساب کاربری خود شوید.", "Sign in to create a personalized weekly meal plan with HamSofre AI.")
            )
          )
        ) : activeTab === "vision" ? (
          /* AI Vision Scanner view container with login gate protection */
          currentUser ? (
            <AIVisionScanner aiConfigured={aiConfigured} onNotify={notify} />
          ) : (
            renderAILoginGate(
              t("اسکنر تصویری یخچال و آنالیز کالری", "Visual fridge scanner and calorie analysis"),
              t("برای اسکن هوشمند مواد اولیه یخچال یا بشقاب غذا و محاسبه درشت مغذی‌ها با هوش مصنوعی هم‌سفره، لطفاً ابتدا وارد حساب کاربری خود شوید.", "Sign in to scan fridge ingredients or meal photos and estimate nutrition with HamSofre AI.")
            )
          )
        ) : activeTab === "account" ? (
          <AccountView
            currentUser={currentUser}
            setCurrentUser={setCurrentUser}
            onSelectRecipe={setSelectedRecipe}
            unavailableRecipeImageIds={unavailableRecipeImageIds}
            onImageError={handleRecipeImageError}
            onOpenManager={() => setActiveTab("admin")}
            onNotify={notify}
          />
        ) : (
          <AdminPanel
            currentUser={currentUser}
            onRefreshRecipes={fetchAllRecipes}
            allRecipes={allRecipes}
            onGoToAccount={() => setActiveTab("account")}
            onNotify={notify}
          />
        )}
      </main>

      {/* Footer copyright */}
      <footer className="bg-slate-900 text-slate-500 py-6 text-center text-[10px] font-medium border-t border-slate-800 select-none font-sans">
        <p>{t("هم‌سفره © ۱۳۹۹-۱۴۰۵ - همراه همیشگی طعم خاطره‌انگیز غذاهای خانه شما", "HamSofre © 2020–2026 - Your companion for memorable home cooking")}</p>
      </footer>

      {/* 8. Recipe Modal Overlay */}
      <RecipeModal
        recipe={selectedRecipe}
        currentUser={currentUser}
        onClose={() => setSelectedRecipe(null)}
        onImageError={handleRecipeImageError}
        onToggleSave={handleToggleRecipeSave}
        onSignIn={() => {
          setSelectedRecipe(null);
          setActiveTab("account");
        }}
      />

    </div>
  );
}
