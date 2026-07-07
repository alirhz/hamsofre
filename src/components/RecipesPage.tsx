import { useState, useMemo } from "react";
import { Search, SlidersHorizontal, Clock, DollarSign, Zap, HelpCircle, Check, Sparkles } from "lucide-react";
import { Recipe } from "../types";

interface RecipesPageProps {
  recipes: Recipe[];
  onSelectRecipe: (recipe: Recipe) => void;
}

export default function RecipesPage({ recipes, onSelectRecipe }: RecipesPageProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [showFilters, setShowFilters] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [selectedDifficulty, setSelectedDifficulty] = useState<string | null>(null);

  // Filter recipes dynamically
  const filteredRecipes = useMemo(() => {
    return recipes.filter((recipe) => {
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
    <div id="recipes-page-wrapper" className="max-w-7xl mx-auto py-10 px-4 sm:px-6 lg:px-8 space-y-8 animate-fade-in RTL text-right">
      
      {/* 1. Elegant Interactive Search & Filter Bar Section */}
      <div className="flex flex-col md:flex-row items-center gap-3.5 max-w-4xl mx-auto w-full select-none">
        
        {/* Search input container */}
        <div className="relative flex-1 w-full bg-white border border-gray-200 rounded-2xl md:rounded-3xl shadow-sm px-4 py-3 flex items-center space-x-3 space-x-reverse focus-within:border-[#0c3732] focus-within:ring-2 focus-within:ring-teal-500/10 transition-all duration-300">
          <Search className="w-5 h-5 text-gray-400 shrink-0" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="تخم مرغ، سیب‌زمینی، گوجه..."
            className="w-full bg-transparent border-none text-xs focus:outline-hidden text-gray-800 font-medium placeholder:text-gray-400"
          />
        </div>

        {/* Orange Search trigger button */}
        <button
          onClick={() => {}}
          className="w-full md:w-auto px-10 py-3.5 bg-[#f25b1d] hover:bg-[#d64711] text-white text-xs font-bold rounded-2xl md:rounded-3xl transition-all duration-300 shadow-md cursor-pointer flex items-center justify-center space-x-2 space-x-reverse active:scale-95 text-center"
        >
          <span>جستجو</span>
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
          <span>فیلتر</span>
        </button>

      </div>

      {/* 2. Slide out / Dropdown parameters bar */}
      {showFilters && (
        <div className="p-6 bg-white border border-gray-100 rounded-3xl shadow-lg max-w-4xl mx-auto space-y-5 animate-fade-in">
          
          {/* Category choices */}
          <div className="space-y-2.5 text-right">
            <span className="block text-xs font-black text-gray-800">دسته‌بندی غذا:</span>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => setSelectedCategory(null)}
                className={`px-4 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                  selectedCategory === null
                    ? "bg-[#f25b1d] border-[#f25b1d] text-white"
                    : "bg-gray-50 border-gray-200 text-gray-600 hover:bg-gray-100"
                }`}
              >
                همه دسته‌ها
              </button>
              {[
                { id: "budget", label: "مقرون‌به‌صرفه" },
                { id: "quick", label: "سریع" },
                { id: "healthy", label: "سالم" },
                { id: "dessert", label: "دسر" },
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
          <div className="space-y-2.5 text-right">
            <span className="block text-xs font-black text-gray-800">سطح دشواری پخت:</span>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => setSelectedDifficulty(null)}
                className={`px-4 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                  selectedDifficulty === null
                    ? "bg-[#0c3732] border-[#0c3732] text-white"
                    : "bg-gray-50 border-gray-200 text-gray-600 hover:bg-gray-100"
                }`}
              >
                همه سطوح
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
                  {diff}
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
                پاک کردن تمامی فیلترها
              </button>
            </div>
          )}

        </div>
      )}

      {/* 3. Title Page Information Label matches mockup perfectly */}
      <div className="border-b border-gray-100 pb-5 max-w-6xl mx-auto w-full text-right flex flex-col space-y-1">
        <h2 className="text-3xl font-extrabold text-slate-800">
          دستور پخت پیدا شد {filteredRecipes.length}
        </h2>
        <p className="text-xs text-gray-400 font-medium">
          مناسب‌ترین‌ها اول • Based on your ingredients
        </p>
      </div>

      {/* 4. Elegant 3-Column Recipe Grid */}
      <div className="max-w-6xl mx-auto w-full">
        {filteredRecipes.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
            {filteredRecipes.map((recipe) => (
              <div
                key={recipe.id}
                onClick={() => onSelectRecipe(recipe)}
                className="bg-white rounded-3xl overflow-hidden border border-gray-100/80 shadow-xs hover:shadow-xl hover:border-emerald-100/50 transition-all duration-300 flex flex-col h-full cursor-pointer group"
              >
                {/* Image layout wrap */}
                <div className="h-56 relative bg-slate-150 overflow-hidden shrink-0">
                  <img
                    src={recipe.image}
                    alt={recipe.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    referrerPolicy="no-referrer"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/25 via-transparent to-transparent"></div>
                  
                  {/* Saffron highlighted match percentage badge (Matches Orange badge "مناسب %95") */}
                  <div className="absolute top-4 right-4 bg-[#f25b1d] text-white px-3.5 py-1.5 rounded-xl text-[10px] sm:text-xs font-black shadow-lg flex items-center space-x-1.5 space-x-reverse uppercase select-none tracking-wide">
                    <Sparkles className="w-3.5 h-3.5 text-amber-200 fill-amber-200" />
                    <span>مناسب {recipe.matchPercentage || 92}%</span>
                  </div>
                </div>

                {/* Body details */}
                <div className="p-6 flex-1 flex flex-col justify-between space-y-5">
                  <div className="space-y-3 text-right">
                    
                    {/* Persian title & En label description wrapper */}
                    <div className="space-y-1">
                      <h3 className="text-lg font-black text-slate-800 group-hover:text-[#0c3732] transition-colors leading-snug">
                        {recipe.name}
                      </h3>
                      <p className="text-xs text-gray-400 font-mono tracking-wide">
                        {recipe.nameEn}
                      </p>
                    </div>

                    {/* Meta stats block matched exact parameters in photographed format */}
                    <div className="flex flex-wrap items-center justify-start gap-x-4 gap-y-2 pt-2 text-[11px] text-gray-500 font-medium">
                      
                      {/* 1. Duration */}
                      <div className="flex items-center space-x-1.5 space-x-reverse bg-gray-50 px-2.5 py-1.5 rounded-lg border border-gray-100">
                        <Clock className="w-3.5 h-3.5 text-[#0c3732]" />
                        <span>دقیقه {recipe.duration}</span>
                      </div>

                      {/* 2. Price tier */}
                      <div className="flex items-center space-x-1.5 space-x-reverse bg-gray-50 px-2.5 py-1.5 rounded-lg border border-gray-100">
                        <DollarSign className="w-3.5 h-3.5 text-emerald-600" />
                        <span className="font-bold text-gray-750">{recipe.priceTierLabel}</span>
                      </div>

                      {/* 3. Calories (with lightning/zap indicator) */}
                      <div className="flex items-center space-x-1.5 space-x-reverse bg-orange-50/40 px-2.5 py-1.5 rounded-lg border border-orange-100/50">
                        <Zap className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                        <span className="text-gray-700 font-extrabold">کالری {recipe.calories || 320}</span>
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
                      <span className="tracking-wide">مشاهده دستور پخت</span>
                    </button>
                  </div>

                </div>

              </div>
            ))}
          </div>
        ) : (
          /* Empty filters page */
          <div className="bg-white rounded-3xl p-12 text-center flex flex-col items-center justify-center min-h-[350px] border border-gray-150 shadow-xs max-w-3xl mx-auto">
            <HelpCircle className="w-16 h-16 text-gray-300 mb-2 animate-bounce" />
            <h5 className="font-extrabold text-[#0c3732] text-sm">هیچ دستور پختی منطبق بر فیلترهای شما یافت نشد!</h5>
            <p className="text-xs text-gray-400 mt-2 max-w-sm leading-relaxed">
              نگران نباشید! با فشردن دکمه زیر، تمامی فیلترها را حذف کرده و لیست کامل غذاها را ببینید.
            </p>
            <button
              onClick={clearAllFilters}
              className="mt-6 px-6 py-2.5 bg-[#0c3732] hover:bg-[#184c46] text-white text-xs font-bold rounded-xl transition-all cursor-pointer"
            >
              مشاهده مجدد تمام دسرها و غذاها
            </button>
          </div>
        )}
      </div>

    </div>
  );
}
