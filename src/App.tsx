import { useState, useRef, useEffect, FormEvent } from "react";
import { Search, Heart, Leaf, Clock, DollarSign, ArrowLeftRight, ArrowRight, Star, HelpCircle, Sparkles, BookOpen, Utensils, UtensilsCrossed, Calendar, ChevronLeft, ChevronRight } from "lucide-react";
import Header from "./components/Header";
import RecipeModal from "./components/RecipeModal";
import ChatAssistant from "./components/ChatAssistant";
import WeeklyMealPlanner from "./components/WeeklyMealPlanner";
import RecipesPage from "./components/RecipesPage";
import AIAssistantPage from "./components/AIAssistantPage";
import { RECIPES_DATA } from "./data";
import { Recipe, ActiveTab } from "./types";

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>("home");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<"dessert" | "healthy" | "quick" | "budget" | null>(null);
  const [selectedRecipe, setSelectedRecipe] = useState<Recipe | null>(null);
  const [searchIngredientsList, setSearchIngredientsList] = useState<string[]>([]);
  const [tempIngredientText, setTempIngredientText] = useState("");

  // AI recipe states
  const [customRecipes, setCustomRecipes] = useState<Recipe[]>([]);
  const [isGeneratingRecipe, setIsGeneratingRecipe] = useState(false);
  const [generationError, setGenerationError] = useState<string | null>(null);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const recipesSectionRef = useRef<HTMLDivElement>(null);

  // Backend verification state
  const [backendMessage, setBackendMessage] = useState<string | null>(null);
  const [backendStatus, setBackendStatus] = useState<"connecting" | "connected" | "error">("connecting");

  useEffect(() => {
    const fetchWelcome = async () => {
      try {
        const response = await fetch("/api/welcome");
        const data = await response.json();
        if (data.success) {
          console.log(data);
          setBackendMessage(data.message);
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
      }
    };
    fetchWelcome();
  }, []);

  // Combine generated local model recipes & built-in recipes
  const allRecipes = [...customRecipes, ...RECIPES_DATA];

  // Scroll to recipes section helper
  const scrollToRecipes = () => {
    recipesSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handleGenerateRecipe = async () => {
    const trimmed = searchQuery.trim();
    if (!trimmed) return;

    setIsGeneratingRecipe(true);
    setGenerationError(null);

    try {
      const response = await fetch("/api/gemini/generate-recipe", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ query: trimmed }),
      });

      if (!response.ok) {
        throw new Error("خطایی در دریافت دستور پخت هوشمند به وجود آمد.");
      }

      const data = await response.json();
      if (data.success && data.recipe) {
        const newRecipe = data.recipe;
        // Prepend so it is showcased at the top
        setCustomRecipes((prev) => [newRecipe, ...prev]);
        setSelectedRecipe(newRecipe);
      } else {
        throw new Error(data.error || "خطای ناشناخته در زمان دریافت دستور پخت.");
      }
    } catch (err: any) {
      console.error(err);
      setGenerationError(
        err.message || "پوزش می‌طلبیم، سرآشپز همسفره در حال حاضر پرمشغله است. لطفا لحظاتی دیگر تلاش فرمایید!"
      );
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

  return (
    <div className="min-h-screen bg-[#fafafa] flex flex-col font-sans selection:bg-[#faf9f6]">
      
      {/* 1. Header Component */}
      <Header activeTab={activeTab} setActiveTab={setActiveTab} />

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
              <span>عدم دسترسی به سرور هوش‌مصنوعی همسفره!</span>
            </div>
            <p className="text-[10px] text-amber-700 font-medium">
              لطفاً از تنظیم بودن متغیر <code className="bg-amber-200/50 px-1.5 py-0.5 rounded font-mono text-[9px] text-amber-950">GEMINI_API_KEY</code> در پنل تنظیمات اطمینان حاصل فرمایید.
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
                    <span className="text-xs font-bold text-emerald-200">کدبانوی باهوش خونه‌تون</span>
                  </div>
                </div>

                {/* Hero Headings matched exactly as requested */}
                <div className="space-y-3">
                  <h2 className="text-4xl md:text-5xl font-black tracking-tight leading-tight">
                    با مواد خونه‌تون
                  </h2>
                  <h2 className="text-4xl md:text-5xl font-black tracking-tight text-[#f25b1d] leading-tight-accent">
                    غذای خوشمزه درست کنید
                  </h2>
                  <p className="text-xs sm:text-sm text-emerald-100/70 font-medium tracking-wide mt-2">
                    Cook delicious meals with what you already have at home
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
                      placeholder="مواد خونه‌تون رو بنویسید... مثلاً: تخم مرغ، سیب‌زمینی، گوجه"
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
                        <span>در حال ساخت دستور...</span>
                      </span>
                    ) : (
                      <>
                        <span>پیدا کنید</span>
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
                        <h4 className="font-extrabold text-xs text-[#f25b1d]">سرآشپز هوشمند در حال فوت و فن...</h4>
                        <p className="text-[10px] text-emerald-200/90 mt-0.5">در حال خلق برترین دستور پخت سنتی و خوشمزه از روی مواد شما!</p>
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
                    <button onClick={() => setGenerationError(null)} className="text-[10px] opacity-75 hover:opacity-100 underline shrink-0 mr-4">متوجه شدم</button>
                  </div>
                )}

                {/* Categories filtering selection row */}
                <div className="space-y-3.5">
                  <p className="text-xs text-emerald-200/60 font-semibold">يا یک دسته انتخاب کنید</p>
                  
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
                      <DollarSign className="w-5 h-5 mb-1.5 text-amber-300" />
                      <span className="text-xs font-bold">مقرون‌به‌صرفه</span>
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
                      <span className="text-xs font-bold">سریع</span>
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
                      <span className="text-xs font-bold">سالم</span>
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
                      <span className="text-xs font-bold">دسر</span>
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
                    <span>برنامه غذایی هفتگی بسازید 🗓️</span>
                  </button>

                  {/* All recipes pill-link */}
                  <button
                    onClick={() => {
                      clearAllFilters();
                      scrollToRecipes();
                    }}
                    className="w-full sm:w-auto px-6 py-3 border border-white/30 hover:border-white/80 hover:bg-white/5 text-white text-xs font-bold rounded-full transition-all duration-300 flex items-center justify-center space-x-2 space-x-reverse cursor-pointer"
                  >
                    <span>همه دستورها 📜</span>
                  </button>

                </div>

              </div>

            </section>

            {/* 3. Sub-Hero Banner Header matching mockup */}
            <div className="bg-white border-b border-gray-100 py-10 px-4 text-center space-y-2 shadow-xs transition-colors">
              <h3 className="text-xl md:text-2xl font-black text-[#0c3732] tracking-tight">
                دستورهای آسان، بر اساس مواد خونه‌تون
              </h3>
              <p className="text-xs text-gray-500 font-medium tracking-wide">
                Easy recipes based on what you already have • No waste • Save money • Eat better
              </p>
            </div>

            {/* 4. "How It Works" (چطور کار می‌کنه؟) Section */}
            <section className="py-16 px-4 bg-[#fafafa] border-b border-gray-100">
              <div className="max-w-6xl mx-auto space-y-12">
                
                <div className="text-center space-y-2">
                  <h3 className="text-2xl font-black text-[#0c3732]">چطور کار می‌کنه؟</h3>
                  <p className="text-xs text-gray-400 font-medium">How does it work?</p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
                  
                  {/* Step 1 */}
                  <div className="flex flex-col items-center text-center space-y-4">
                    <div className="relative">
                      {/* Orange outer icon ring */}
                      <div className="w-20 h-20 bg-[#f25b1d] text-white rounded-full flex items-center justify-center shadow-lg transform transition-transform hover:rotate-12 duration-300">
                        <Search className="w-8 h-8" />
                      </div>
                      {/* Floating numbered badge */}
                      <div className="absolute -top-1 -right-1 w-7 h-7 bg-[#0c3732] text-white text-xs font-bold flex items-center justify-center rounded-full border-2 border-white shadow-sm">
                        1
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <h4 className="font-extrabold text-gray-800 text-sm">مواد خودتون رو بگید</h4>
                      <p className="text-xs text-gray-400 font-semibold max-w-xs">
                        Enter the ingredients you have at home
                      </p>
                    </div>
                  </div>

                  {/* Step 2 */}
                  <div className="flex flex-col items-center text-center space-y-4">
                    <div className="relative">
                      <div className="w-20 h-20 bg-[#f25b1d] text-white rounded-full flex items-center justify-center shadow-lg transform transition-transform hover:rotate-12 duration-300">
                        <UtensilsCrossed className="w-8 h-8 scale-x-[-1]" />
                      </div>
                      <div className="absolute -top-1 -right-1 w-7 h-7 bg-[#0c3732] text-white text-xs font-bold flex items-center justify-center rounded-full border-2 border-white shadow-sm">
                        2
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <h4 className="font-extrabold text-gray-800 text-sm">دستور پخت دریافت کنید</h4>
                      <p className="text-xs text-gray-400 font-semibold max-w-xs">
                        We will show you delicious recipes you can make
                      </p>
                    </div>
                  </div>

                  {/* Step 3 */}
                  <div className="flex flex-col items-center text-center space-y-4">
                    <div className="relative">
                      <div className="w-20 h-20 bg-[#f25b1d] text-white rounded-full flex items-center justify-center shadow-lg transform transition-transform hover:rotate-12 duration-300">
                        <Utensils className="w-8 h-8" />
                      </div>
                      <div className="absolute -top-1 -right-1 w-7 h-7 bg-[#0c3732] text-white text-xs font-bold flex items-center justify-center rounded-full border-2 border-white shadow-sm">
                        3
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <h4 className="font-extrabold text-gray-800 text-sm">شروع به پخت کنید</h4>
                      <p className="text-xs text-gray-400 font-semibold max-w-xs">
                        Follow simple step-by-step instructions
                      </p>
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
                    <h3 className="text-xl font-black text-[#0c3732] text-right">غذاهای محبوب</h3>
                    <p className="text-[10px] text-gray-400 font-medium">Popular recipes</p>
                  </div>

                  {/* Active filters indicators */}
                  {(searchQuery || selectedCategory || searchIngredientsList.length > 0) && (
                    <div className="flex items-center space-x-2 space-x-reverse">
                      <button
                        onClick={clearAllFilters}
                        className="text-[10px] px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-600 rounded-lg font-bold transition-all cursor-pointer"
                      >
                        پاک کردن فیلترها (نمایش همه)
                      </button>
                    </div>
                  )}
                </div>

                {/* Grid */}
                {filteredRecipes.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                    {filteredRecipes.map((recipe) => (
                      <div
                        key={recipe.id}
                        onClick={() => setSelectedRecipe(recipe)}
                        className="bg-white rounded-3xl overflow-hidden border border-gray-100 shadow-xs hover:shadow-md hover:border-emerald-100 transition-all duration-300 flex flex-col h-full cursor-pointer group"
                      >
                        {/* Image aspect wrap */}
                        <div className="h-52 relative bg-slate-50 overflow-hidden shrink-0">
                          <img
                            src={recipe.image}
                            alt={recipe.name}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                            referrerPolicy="no-referrer"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent"></div>
                          {/* Time badge inside pic */}
                          <div className="absolute top-3 right-3 bg-white/90 text-[#0c3732] px-2.5 py-1 rounded-md text-[10px] font-bold backdrop-blur-xs flex items-center space-x-1 space-x-reverse border border-white/5">
                            <Clock className="w-3.5 h-3.5 text-brand-orange" />
                            <span>{recipe.duration} دقیقه</span>
                          </div>
                        </div>

                        {/* Text card content */}
                        <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                          
                          <div className="space-y-2">
                            <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-wider text-brand-orange">
                              <span>{recipe.difficulty}</span>
                              <span className="bg-emerald-50 text-[#0c3732] px-2 py-0.5 rounded-md text-[9px] font-extrabold uppercase">
                                {recipe.category}
                              </span>
                            </div>

                            <div className="space-y-0.5">
                              <h4 className="text-base font-black text-gray-800 group-hover:text-[#0c3732] transition-colors">
                                {recipe.name}
                              </h4>
                              <p className="text-xs text-gray-400 font-mono tracking-wide">{recipe.nameEn}</p>
                            </div>

                            <p className="text-xs text-gray-500 line-clamp-2 leading-relaxed">
                              {recipe.description}
                            </p>
                          </div>

                          {/* Card bottom footer stats */}
                          <div className="border-t border-gray-50 pt-3 flex items-center justify-between text-xs text-gray-500">
                            <span className="flex items-center space-x-1 space-x-reverse font-bold text-slate-700">
                              <DollarSign className="w-3.5 h-3.5 text-emerald-600" />
                              <span>{recipe.priceTierLabel}</span>
                            </span>
                            <span className="text-[10px] text-gray-400 font-medium">سفره {recipe.servings} نفره</span>
                          </div>

                        </div>

                      </div>
                    ))}
                  </div>
                ) : (
                  /* Empty state display */
                  <div className="bg-slate-50 rounded-2xl p-8 text-center flex flex-col items-center justify-center min-h-[300px] border border-dashed border-gray-200">
                    <HelpCircle className="w-12 h-12 text-gray-400 mb-2 animate-bounce" />
                    <h5 className="font-extrabold text-[#0c3732] text-sm">دستور پخت منطبقی پیدا نشد!</h5>
                    <p className="text-xs text-gray-500 mt-1 max-w-sm leading-relaxed">
                      نگران نباشید دوست عزیز! با زدن دکمه زیر تمام دستورها را آشکار کنید، یا در بات سرآشپز (گوشه پایین) در میان بگذارید تا راهنماییتان کنم.
                    </p>
                    <button
                      onClick={clearAllFilters}
                      className="mt-4 px-4 py-2 bg-[#0c3732] hover:bg-[#184c46] text-white text-xs font-bold rounded-xl transition-all cursor-pointer"
                    >
                      نمایش تمامی دستورهای پلو و خورش‌ها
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
                    <span>مشاهده همه دستورها</span>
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
                  <h3 className="text-2xl md:text-3xl font-black tracking-tight">همین الان شروع کنید</h3>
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
                  یک دستور پخت پیدا کنید
                </button>
              </div>
            </section>
          </>
        ) : activeTab === "recipes" ? (
          <RecipesPage recipes={allRecipes} onSelectRecipe={setSelectedRecipe} />
        ) : activeTab === "planner" ? (
          /* Weekly meal planner tab view container */
          <WeeklyMealPlanner />
        ) : (
          /* Dedicated AI assistant full-page chat container */
          <AIAssistantPage />
        )}
      </main>

      {/* 7. Floating Chat Assistant Component (hidden on the dedicated AI page so we don't show two chat UIs at once) */}
      {activeTab !== "ai" && <ChatAssistant />}

      {/* Footer copyright */}
      <footer className="bg-slate-900 text-slate-500 py-6 text-center text-[10px] font-medium border-t border-slate-800 select-none font-sans">
        <p>هم‌سفره © ۱۳۹۹-۱۴۰۵ - همراه همیشگی طعم خاطره‌انگیز غذاهای خانه شما</p>
        <p className="mt-1 flex items-center justify-center space-x-1 space-x-reverse font-mono text-slate-600">
          <span>Powered by Gemini 3.5-flash AI Studio Companion</span>
        </p>
      </footer>

      {/* 8. Recipe Modal Overlay */}
      <RecipeModal recipe={selectedRecipe} onClose={() => setSelectedRecipe(null)} />

    </div>
  );
}
