import { useEffect, useState } from "react";
import { X, Clock, Users, CheckCircle, Scale, ChefHat, Heart } from "lucide-react";
import { Recipe } from "../types";
import { useLanguage } from "../i18n";
import { localizeRecipe } from "../recipeTranslations";

interface RecipeModalProps {
  recipe: Recipe | null;
  currentUser: { savedRecipes?: string[] } | null;
  onClose: () => void;
  onImageError: (recipeId: string) => void;
  onToggleSave: (recipeId: string) => Promise<void>;
  onSignIn: () => void;
}

export default function RecipeModal({ recipe, currentUser, onClose, onImageError, onToggleSave, onSignIn }: RecipeModalProps) {
  const { language, t } = useLanguage();
  const [servings, setServings] = useState(recipe?.servings ?? 1);
  const [imageError, setImageError] = useState(!recipe?.image);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (recipe) {
      setServings(recipe.servings);
      setImageError(!recipe.image);
    }
  }, [recipe]);

  if (!recipe) return null;

  const displayRecipe = localizeRecipe(recipe, language);
  const ratio = servings / recipe.servings;
  const isSaved = currentUser?.savedRecipes?.includes(recipe.id) ?? false;

  const handleToggleSave = async () => {
    if (!currentUser) {
      onSignIn();
      return;
    }
    setSaving(true);
    try {
      await onToggleSave(recipe.id);
    } finally {
      setSaving(false);
    }
  };

  // Function to scale numerals in ingredient text dynamically for interactive sizer
  const scaleIngredient = (text: string): string => {
    // Basic regex helper to match numbers (including fractions like 1/2 or decimals)
    const numRegex = /(\d+(?:\.\d+)?|\d+\/\d+)/g;
    
    return text.replace(numRegex, (match) => {
      let val = 0;
      if (match.includes("/")) {
        const [num, den] = match.split("/").map(Number);
        val = num / den;
      } else {
        val = parseFloat(match);
      }
      
      const scaled = val * ratio;
      // Round to 1 decimal place or format nicely
      if (scaled % 1 === 0) {
        return scaled.toString();
      }
      return scaled.toFixed(1);
    });
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 flex items-center justify-center p-4" dir={language === "fa" ? "rtl" : "ltr"}>
      {/* Container Card */}
      <div className="relative w-full max-w-4xl bg-white rounded-3xl overflow-hidden shadow-2xl border border-gray-100 flex flex-col md:flex-row h-[85vh] @container max-h-[800px] animate-fade-in animate-once">
        
        {/* Floating Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 left-4 z-10 p-2.5 bg-black/40 hover:bg-black/60 rounded-full text-white transition-all cursor-pointer backdrop-blur-xs"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Left Side: Food Photography Hero Block */}
        {!imageError && (
          <div className="w-full md:w-5/12 relative h-48 md:h-full bg-slate-100 shrink-0">
            <img
              src={recipe.image}
              alt={displayRecipe.name}
              className="w-full h-full object-cover"
              referrerPolicy="no-referrer"
              onError={() => {
                setImageError(true);
                onImageError(recipe.id);
              }}
            />
            <div className={`absolute inset-0 bg-gradient-to-t md:bg-gradient-to-r from-black/80 via-black/20 to-transparent flex flex-col justify-end p-6 text-white ${language === "fa" ? "text-right" : "text-left"}`}>
              <span className="text-xs font-bold text-center self-start px-2.5 py-1 bg-[#f25b1d] rounded-md uppercase tracking-wider mb-2">
                {displayRecipe.difficulty}
              </span>
              <h2 className="text-2xl font-extrabold mb-1">{displayRecipe.name}</h2>
              {language === "fa" && <p className="text-sm text-gray-300 font-mono tracking-wide">{recipe.nameEn}</p>}
            </div>
          </div>
        )}

        {/* Right Side: Tab Details & Flow */}
        <div className={`w-full ${imageError ? "md:w-full" : "md:w-7/12"} flex flex-col flex-1 md:h-full min-h-0 bg-white`}>
          
          {/* Header Stats */}
          <div className="p-6 border-b border-gray-50 bg-gray-50/50 flex flex-wrap items-center justify-around gap-4 text-center">
            
            <div className="flex items-center space-x-2 space-x-reverse px-4 py-2 bg-white rounded-2xl border border-gray-100 shadow-xs">
              <Clock className="w-4 h-4 text-[#0c3732]" />
              <span className="text-xs font-bold text-gray-700">{recipe.duration} {t("دقیقه", "min")}</span>
            </div>

            <div className="flex items-center space-x-2 space-x-reverse px-4 py-2 bg-white rounded-2xl border border-gray-100 shadow-xs">
              <span className="text-xs font-bold text-gray-700">{displayRecipe.priceTierLabel}</span>
            </div>

            {/* Servings interactive Controller */}
            <div className="flex items-center space-x-2 space-x-reverse px-3 py-1.5 bg-white rounded-2xl border border-gray-100 shadow-xs">
              <Users className="w-4 h-4 text-brand-orange" />
              <span className="text-xs font-bold text-gray-700 ml-1">{t("تعداد نفرات:", "Servings:")}</span>
              <button
                onClick={() => setServings(Math.max(1, servings - 1))}
                className="w-6 h-6 flex items-center justify-center bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors text-sm font-black text-gray-700 cursor-pointer"
              >
                -
              </button>
              <span className="w-6 text-center text-xs font-black text-[#0c3732]">{servings}</span>
              <button
                onClick={() => setServings(Math.min(12, servings + 1))}
                className="w-6 h-6 flex items-center justify-center bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors text-sm font-black text-gray-700 cursor-pointer"
              >
                +
              </button>
            </div>

          </div>

          {/* Description and Content body */}
          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            
            {/* Fallback Header if image failed to load or is not present */}
            {imageError && (
              <div className="bg-emerald-50/20 p-5 rounded-2xl border border-emerald-100 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-xl font-black text-[#0c3732] mb-1">{displayRecipe.name}</h2>
                  {language === "fa" && <p className="text-xs text-gray-400 font-mono tracking-wide">{recipe.nameEn}</p>}
                </div>
                <span className="text-xs font-black px-3 py-1.5 bg-[#f25b1d] text-white rounded-lg uppercase tracking-wider">
                  {t(`سختی: ${recipe.difficulty}`, `Difficulty: ${displayRecipe.difficulty}`)}
                </span>
              </div>
            )}

            {/* Description Text */}
            <div className={`bg-emerald-50/40 p-4 ${language === "fa" ? "border-r-4 rounded-l-2xl" : "border-l-4 rounded-r-2xl"} border-[#0c3732]`}>
              <p className="text-xs text-brand-teal-light leading-relaxed font-medium">
                {displayRecipe.description}
              </p>
            </div>

            {/* Grid Layout of Ingredients & Preparation Steps */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-6">
              
              {/* Ingredients Column */}
              <div className="sm:col-span-5 space-y-3">
                <h3 className="text-xs font-extrabold text-gray-800 flex items-center space-x-1.5 space-x-reverse">
                  <Scale className="w-4 h-4 text-[#0c3732]" />
                  <span>{t(`مواد لازم برای ${servings} نفر`, `Ingredients for ${servings}`)}</span>
                </h3>
                <div className="p-3.5 bg-slate-50 rounded-2xl border border-gray-100 space-y-2.5">
                  {displayRecipe.ingredients.map((ing, i) => (
                    <div key={i} className="flex items-center space-x-2 space-x-reverse text-xs font-medium text-gray-600">
                      <div className="w-1.5 h-1.5 bg-brand-orange rounded-full shrink-0"></div>
                      <span className="leading-tight">{ing}</span>
                    </div>
                  ))}
                  {/* Scaler disclaimer */}
                  {servings !== recipe.servings && (
                    <div className="pt-2 text-[10px] text-gray-400 border-t border-gray-200/50 flex items-center space-x-1 space-x-reverse">
                      <ChefHat className="w-3.5 h-3.5 text-brand-orange" />
                      <span>{t("مقادیر نسبت به ظرفیت اصلی تطبیق یافته‌اند.", "Quantities are scaled from the original serving size.")}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Instructions Column */}
              <div className="sm:col-span-7 space-y-3">
                <h3 className="text-xs font-extrabold text-gray-800 flex items-center space-x-1.5 space-x-reverse">
                  <CheckCircle className="w-4 h-4 text-emerald-600" />
                  <span>{t("مراحل آماده‌سازی و پخت", "Preparation and cooking steps")}</span>
                </h3>
                <div className="space-y-4">
                  {displayRecipe.instructions.map((step, idx) => (
                    <div key={idx} className="flex space-x-3 space-x-reverse">
                      <div className="w-6 h-6 rounded-full bg-[#0c3732] text-white flex items-center justify-center font-bold text-xs shrink-0 shadow-sm">
                        {idx + 1}
                      </div>
                      <p className="text-xs font-medium text-gray-700 leading-relaxed pt-0.5">
                        {step}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

            </div>

          </div>

          {/* Footer actions */}
          <div className="p-4 border-t border-gray-100 bg-gray-50 flex items-center justify-between">
            <span className="text-[10px] text-gray-400 font-medium">{t("نوش جان! طعم خوش غذای خانگی هم‌سفره", "Enjoy a delicious homemade meal with HamSofre")}</span>
            <div className="flex items-center gap-2">
              <button
                onClick={handleToggleSave}
                disabled={saving}
                className="inline-flex items-center gap-2 px-4 py-2 border border-emerald-100 bg-white hover:bg-emerald-50 text-[#0c3732] text-xs font-bold rounded-xl transition-all cursor-pointer disabled:opacity-50"
              >
                <Heart className={`w-4 h-4 ${isSaved ? "fill-current text-red-500" : ""}`} />
                {currentUser ? (isSaved ? t("حذف از ذخیره‌ها", "Remove saved") : t("ذخیره دستور", "Save recipe")) : t("ورود برای ذخیره", "Sign in to save")}
              </button>
              <button
                onClick={onClose}
                className="px-5 py-2 bg-[#0c3732] hover:bg-[#184c46] text-white text-xs font-bold rounded-xl transition-all cursor-pointer shadow-sm"
              >
                {t("بستن جزئیات", "Close details")}
              </button>
            </div>
          </div>

        </div>

      </div>
    </div>
  );
}
