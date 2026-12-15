import { useState, useEffect, FormEvent } from "react";
import { Calendar, ShoppingBag, Sparkles, Wand2, Check, Clock, HelpCircle, RefreshCw, ShieldCheck, CheckCircle2 } from "lucide-react";
import { MealPlanDay } from "../types";
import { NotifyFn } from "./NotificationCenter";
import { getGeminiApiKeyHeaders } from "../geminiApiKey";
import { useLanguage } from "../i18n";

export default function WeeklyMealPlanner({
  userId,
  aiConfigured = true,
  onNotify,
}: {
  userId?: string;
  aiConfigured?: boolean;
  onNotify?: NotifyFn;
}) {
  const { language, t } = useLanguage();
  const [ingredientsInput, setIngredientsInput] = useState("");
  const [preferencesInput, setPreferencesInput] = useState(() => t("سنتی ایرانی و مقوی", "Traditional Persian, nourishing"));
  const [servings, setServings] = useState(() => t("4 نفر", "4 servings"));
  const [isLoading, setIsLoading] = useState(false);
  const [swappingIndex, setSwappingIndex] = useState<number | null>(null);
  const [mealPlan, setMealPlan] = useState<MealPlanDay[] | null>(null);
  const [completedMeals, setCompletedMeals] = useState<Record<string, boolean>>({});
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setPreferencesInput((value) =>
      value === "سنتی ایرانی و مقوی" || value === "Traditional Persian, nourishing"
        ? t("سنتی ایرانی و مقوی", "Traditional Persian, nourishing")
        : value
    );
    setServings((value) =>
      value === "4 نفر" || value === "4 servings" ? t("4 نفر", "4 servings") : value
    );
  }, [language, t]);

  // Fallback rich local sample plan if server is offline or Gemini API key is missing
  const loadDefaultPlan = () => {
    setIsLoading(true);
    setTimeout(() => {
      const defaultPlan: MealPlanDay[] = [
        {
          day: t("شنبه", "Saturday"),
          mealName: "زرشک پلو با مرغ مجلسی",
          mealNameEn: "Zereshk Polo with Chicken",
          type: t("نهار", "Lunch"),
          description: t("با مرغ و پلو دافع خستگی شنبه اول هفته، همراه زرشک ترش تفت خورده در گلاب و زعفران غلیظ.", "Chicken and rice served with tart barberries sautéed in rosewater and saffron."),
          ingredients: language === "fa" ? ["برنج", "مرغ", "زرشک", "زعفران", "رب گوجه", "پیاز"] : ["Rice", "Chicken", "Barberries", "Saffron", "Tomato paste", "Onion"],
          prepTime: t("۶۰ دقیقه", "60 min"),
        },
        {
          day: t("یکشنبه", "Sunday"),
          mealName: "کوکو سبزی لقمه‌ای",
          mealNameEn: "Kuku Sabzi",
          type: t("شام", "Dinner"),
          description: t("غذایی بسیار سبک و پرخاصیت تهیه‌شده از سبزیجات معطر محلی، تخم‌مرغ تازه و تکه‌های مغز گردو.", "A light, nutritious herb frittata made with fresh eggs and walnuts."),
          ingredients: language === "fa" ? ["سبزی کوکو", "تخم مرغ", "گردو", "زرشک", "روغن"] : ["Kuku herbs", "Eggs", "Walnuts", "Barberries", "Oil"],
          prepTime: t("۳۰ دقیقه", "30 min"),
        },
        {
          day: t("دوشنبه", "Monday"),
          mealName: "خورش قورمه سبزی جاافتاده",
          mealNameEn: "Ghormeh Sabzi",
          type: t("نهار", "Lunch"),
          description: t("خورش سنتی ایرانی که از دوشنبه شروع به جا افتادن عطر شنبلیله و لیمو عمانی آن در فضای خانه می‌کند.", "A classic Persian herb stew simmered with dried fenugreek, kidney beans, lamb, and dried lime."),
          ingredients: language === "fa" ? ["سبزی قورمه", "گوشت گوسفندی", "لوبیا قرمز", "لیموعمانی", "پیاز"] : ["Ghormeh herbs", "Lamb", "Kidney beans", "Dried lime", "Onion"],
          prepTime: t("۹۰ دقیقه", "90 min"),
        },
        {
          day: t("سه شنبه", "Tuesday"),
          mealName: "میرزا قاسمی دودی گیلان",
          mealNameEn: "Mirza Ghasemi",
          type: t("شام", "Dinner"),
          description: t("طعم خوش بادمجان‌های کبابی روی شعله مستقیم فر یا زغال، مخلوط با سیر کوبیده و گوجه‌فرنگی سرخ‌فام.", "Smoky grilled eggplant mashed with garlic and ripe tomatoes, finished with eggs."),
          ingredients: language === "fa" ? ["بادمجان", "گوجه فرنگی", "سیر فراوان", "تخم مرغ"] : ["Eggplant", "Tomatoes", "Garlic", "Eggs"],
          prepTime: t("۳۵ دقیقه", "35 min"),
        },
        {
          day: t("چهارشنبه", "Wednesday"),
          mealName: "چلو جوجه زعفرانی تابه ای",
          mealNameEn: "Joojeh Kabab on Pan",
          type: t("نهار", "Lunch"),
          description: t("تکه‌های مرسرخ‌شده خوابانده در ماست خامه‌ای، آب‌لیمو و پیاز خلالی با عطری عالی از زعفران دم‌کرده.", "Chicken marinated in yogurt, lemon juice, sliced onion, and fragrant saffron, served with rice."),
          ingredients: language === "fa" ? ["سینه مرغ", "برنج", "پیاز", "ماست", "زعفران", "آب‌لیمو"] : ["Chicken breast", "Rice", "Onion", "Yogurt", "Saffron", "Lemon juice"],
          prepTime: t("۴۰ دقیقه", "40 min"),
        },
        {
          day: t("پنجشنبه", "Thursday"),
          mealName: "کشک بادمجان خانگی با نعناع داغ",
          mealNameEn: "Kashk Bademjan",
          type: t("شام", "Dinner"),
          description: t("غذایی اصیل و دورهمی با بادمجان‌های آب‌شده در پیازداغ و سیرداغ، تزیین شده با نعناع‌داغ سرخ‌فام.", "A comforting Persian eggplant dip with kashk, fried onions, garlic, and mint."),
          ingredients: language === "fa" ? ["بادمجان", "کشک غلیظ", "نعناع خشک", "سیر", "پیاز"] : ["Eggplant", "Kashk", "Dried mint", "Garlic", "Onion"],
          prepTime: t("۴۰ دقیقه", "40 min"),
        },
        {
          day: t("جمعه", "Friday"),
          mealName: "آبگوشت دیزی سنتی مخصوص",
          mealNameEn: "Traditional Abgoosht",
          type: t("نهار", "Lunch"),
          description: t("یک نهار خانوادگی و آرام خسته‌درکنِ آخر هفته، پخته شده در دیگ سنگی با نان سنگک برشته و پیاز ترش.", "A traditional slow-cooked Persian stew of lamb, chickpeas, beans, and potatoes, served with flatbread."),
          ingredients: language === "fa" ? ["نخود و لوبیا سفید", "گوشت آبگوشتی", "سیب زمینی", "گوجه", "رب گوجه", "پیاز"] : ["Chickpeas and white beans", "Stewing lamb", "Potatoes", "Tomatoes", "Tomato paste", "Onion"],
          prepTime: t("۱۲۰ دقیقه", "120 min"),
        },
      ];
      setCompletedMeals({});
      setMealPlan(defaultPlan);
      setIsLoading(false);
    }, 1200);
  };

  const generateAiMealPlan = async () => {
    setError(null);

    if (!aiConfigured) {
      const msg = t("برای استفاده از هوش مصنوعی، کلید Gemini را در تنظیمات حساب کاربری وارد کنید.", "Add your Gemini API key in account settings to use AI.");
      setError(msg);
      onNotify?.(msg, "error", t("خطای هوش مصنوعی", "AI error"));
      return;
    }

    setIsLoading(true);
    try {
      const response = await fetch("/api/gemini/meal-plan", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Requested-With": "HamSofre",
          ...getGeminiApiKeyHeaders(),
        },
        credentials: "same-origin",
        body: JSON.stringify({
          ingredients: ingredientsInput.trim(),
          preferences: preferencesInput.trim(),
          servings: servings,
          userId: userId,
          language,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || t("خطایی در دریافت برنامه غذایی از هوش مصنوعی رخ داد.", "Failed to generate the meal plan."));
      }

      if (data.success && Array.isArray(data.plan) && data.plan.length > 0) {
        setCompletedMeals({});
        setMealPlan(data.plan);
        onNotify?.(t("برنامه هفتگی اختصاصی شما با هوش مصنوعی هم‌سفره ساخته شد.", "Your personalized weekly meal plan is ready."), "success", t("برنامه غذایی آماده شد", "Meal plan ready"));
      } else {
        throw new Error(data.error || t("فرمت برنامه دریافتی معتبر نیست.", "The received meal plan has an invalid format."));
      }
    } catch (err: any) {
      console.error("Meal plan generation failed:", err);
      const msg = err.message || t("خطا در برقراری ارتباط با سرویس هوش مصنوعی.", "Could not connect to the AI service.");
      setError(msg);
      onNotify?.(msg, "error", t("خطا در برنامه هفتگی", "Meal plan error"));
    } finally {
      setIsLoading(false);
    }
  };

  const generateMealPlan = async (e: FormEvent) => {
    e.preventDefault();
    await generateAiMealPlan();
  };

  const handleSwapMealWithAI = async (idx: number) => {
    if (!mealPlan || swappingIndex !== null) return;
    setError(null);

    if (!aiConfigured) {
      const msg = t("برای استفاده از هوش مصنوعی، کلید Gemini را در تنظیمات حساب کاربری وارد کنید.", "Add your Gemini API key in account settings to use AI.");
      setError(msg);
      onNotify?.(msg, "error", t("خطای هوش مصنوعی", "AI error"));
      return;
    }

    const target = mealPlan[idx];
    setSwappingIndex(idx);
    try {
      const response = await fetch("/api/gemini/swap-meal", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Requested-With": "HamSofre",
          ...getGeminiApiKeyHeaders(),
        },
        credentials: "same-origin",
        body: JSON.stringify({
          day: target.day,
          mealType: target.type,
          ingredients: ingredientsInput.trim(),
          preferences: preferencesInput.trim(),
          servings,
          currentPlanMeals: mealPlan.map((m) => m.mealName),
          language,
        }),
      });

      const data = await response.json();
      if (!response.ok || !data.success || !data.meal) {
        throw new Error(data.error || t("خطا در جایگزینی غذا با هوش مصنوعی.", "Failed to replace the meal with AI."));
      }

      setMealPlan((prev) =>
        prev ? prev.map((item, i) => (i === idx ? data.meal : item)) : prev
      );
      setCompletedMeals((prev) => ({ ...prev, [idx]: false }));
      onNotify?.(t(`وعده روز ${target.day} با «${data.meal.mealName}» جایگزین شد.`, `${target.day}'s meal was replaced with ${data.meal.mealNameEn}.`), "success", t("تغییر با هوش مصنوعی", "Meal updated with AI"));
    } catch (err: any) {
      console.error("Swap meal failed:", err);
      const msg = err.message || t("خطا در دریافت پیشنهاد جایگزین از هوش مصنوعی.", "Failed to get an alternative meal suggestion.");
      setError(msg);
      onNotify?.(msg, "error", t("خطای جایگزینی غذا", "Meal replacement error"));
    } finally {
      setSwappingIndex(null);
    }
  };

  const toggleMealComplete = (idx: number) => {
    setCompletedMeals((prev) => ({
      ...prev,
      [idx]: !prev[idx],
    }));
  };

  // Compile all cumulative ingredients across the 7-day meal plan for the Smart Shopping List!
  const getCumulativeIngredients = (): string[] => {
    if (!mealPlan) return [];
    const all = mealPlan.flatMap((day) => day.ingredients);
    return Array.from(new Set(all));
  };

  return (
    <div id="meal-planner-container" className="py-10 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-10 animate-fade-in">
      
      {/* Page Title Header */}
      <div className="text-center space-y-3">
        <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-amber-50 text-brand-orange border border-amber-100 shadow-xs mb-1">
          <Calendar className="w-6 h-6" />
        </div>
        <h2 className="text-3xl font-black text-[#0c3732] persian-prose">{t("برنامه هفتگی هوشمند آشپزی", "Smart Weekly Meal Planner")}</h2>
        <p className="text-xs sm:text-sm text-gray-600 max-w-xl mx-auto leading-7 persian-prose">
          {t("مواد موجود در خانه و رژیم دلخواهتان را مشخص کنید تا هوش مصنوعی هم‌سفره برنامه غذایی متنوع و غیرتکراری برای شنبه تا جمعه طراحی کند.", "Enter the ingredients you have and your preferences to get a varied, personalized meal plan for the week.")}
        </p>

        {/* AI Readiness Pill Badge */}
        <div className="flex justify-center pt-1">
          <div
            className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-[11px] font-bold border ${
              aiConfigured
                ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                : "bg-amber-50 text-amber-800 border-amber-200"
            }`}
          >
            {aiConfigured ? (
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            ) : (
              <ShieldCheck className="w-3.5 h-3.5 text-amber-600 shrink-0" />
            )}
            <span className="persian-prose">
              {aiConfigured
                ? t("موتور برنامه‌ریز هوش مصنوعی فعال و آماده طراحی است", "AI planner is ready")
                : t("هوش مصنوعی فعال نیست — کلید Gemini را در تنظیمات حساب وارد کنید", "AI is unavailable — add your Gemini key in account settings")}
            </span>
          </div>
        </div>
      </div>

      {/* Error Banner */}
      {error && (
        <div className="max-w-3xl mx-auto p-4 bg-red-50 border-r-4 border-red-500 rounded-xl text-red-800 text-xs font-bold text-right persian-prose">
          {error}
        </div>
      )}

      {/* Grid: Left Column Inputs / Right Column generated calendar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        
        {/* Left Side: Parameters Form Wrapper */}
        <div className="lg:col-span-4 bg-white rounded-3xl p-6 border border-gray-100 shadow-sm space-y-6">
          <div className="flex items-center space-x-2 space-x-reverse border-b border-gray-50 pb-4">
            <Wand2 className="w-5 h-5 text-brand-orange" />
            <h3 className="font-bold text-sm text-[#0c3732]">{t("تنظیمات برنامه غذایی", "Meal plan settings")}</h3>
          </div>

          <form onSubmit={generateMealPlan} className="space-y-5">
            
            {/* Ingredients Input */}
            <div className="space-y-2">
              <label className="block text-xs font-bold text-gray-700">{t("مواد غذایی موجود در خانه (تک با ویرگول جدا کنید):", "Ingredients you have (separate with commas):")}</label>
              <textarea
                value={ingredientsInput}
                onChange={(e) => setIngredientsInput(e.target.value)}
                placeholder={t("مثلا: برنج، مرغ، بادمجان، سیب‌زمینی، ماست، تخم مرغ", "e.g. rice, chicken, eggplant, potatoes, yogurt, eggs")}
                className="w-full h-24 bg-gray-50 border border-gray-200 focus:bg-white focus:border-[#0c3732] rounded-2xl p-4 text-xs focus:outline-hidden transition-all duration-300 resize-none font-medium leading-relaxed"
              />
              <p className="text-[11px] text-gray-500 leading-6 persian-prose">{t("نکته: حتی اگر این بخش را خالی بگذارید، هوش مصنوعی غذاهای متنوع ایرانی را بر اساس رژیم انتخابی شما پیشنهاد می‌دهد.", "Tip: Leave this blank and AI will suggest varied Persian meals based on your preferences.")}</p>
            </div>

            {/* Diet preferences */}
            <div className="space-y-2">
              <label className="block text-xs font-bold text-gray-700">{t("رژیم غذایی یا ترجیحات ویژه:", "Diet or special preferences:")}</label>
              <input
                type="text"
                value={preferencesInput}
                onChange={(e) => setPreferencesInput(e.target.value)}
                placeholder={t("سنتی ایرانی، کم چرب، گیاه‌خواری، رژیمی...", "Traditional Persian, low-fat, vegetarian, etc.")}
                className="w-full bg-gray-50 border border-gray-200 focus:bg-white focus:border-[#0c3732] rounded-2xl px-4 py-3 text-xs focus:outline-hidden transition-all duration-300 font-medium"
              />
            </div>

            {/* Portion Servings selection */}
            <div className="space-y-2">
              <label className="block text-xs font-bold text-gray-700">{t("ظرفیت پخت مَد نظر:", "Serving size:")}</label>
              <div className="grid grid-cols-3 gap-2">
                {["2", "4", "6"].map((count) => {
                  const size = t(`${count} نفر`, `${count} servings`);
                  return (
                  <button
                    key={size}
                    type="button"
                    onClick={() => setServings(size)}
                    className={`py-2 p-1.5 border rounded-xl text-xs font-bold transition-all duration-300 cursor-pointer ${
                      servings === size
                        ? "bg-[#0c3732] border-[#0c3732] text-white shadow-xs"
                        : "bg-white border-gray-200 text-gray-600 hover:bg-gray-50"
                    }`}
                  >
                    {size}
                  </button>
                  );
                })}
              </div>
            </div>

            {/* Submit call */}
            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-3.5 bg-gradient-to-r from-[#0c3732] to-[#184c46] hover:from-[#184c46] hover:to-[#0c3732] disabled:from-gray-300 disabled:to-gray-200 disabled:text-gray-400 text-white rounded-2xl font-bold text-xs transition-all duration-300 flex items-center justify-center space-x-2 space-x-reverse cursor-pointer shadow-md select-none"
            >
              {isLoading ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin"></div>
                  <span>{t("در حال تدوین برنامه...", "Building your meal plan...")}</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 text-amber-300 fill-amber-300" />
                  <span>{t("تولید هوشمند برنامه هفتگی با هوش مصنوعی", "Generate a weekly AI meal plan")}</span>
                </>
              )}
            </button>

          </form>

          {/* Prompt Suggestion Cards info */}
          <div className="p-4 bg-amber-50/50 border border-amber-100 rounded-2xl space-y-2 text-xs">
            <h4 className="font-extrabold text-[#789c44] flex items-center space-x-1.5 space-x-reverse">
              <HelpCircle className="w-4 h-4" />
              <span>{t("دستیار هوشمند هم‌سفره", "HamSofre AI assistant")}</span>
            </h4>
            <p className="text-gray-600 text-[11px] leading-relaxed">
              {t("هوش مصنوعی با تحلیل مواد غذایی وارده، خریدهای غیرضروری شما را به صفر رسانده و غذاهای سنتی یا رژیمی را بر اساس آنها پیشنهاد می‌دهد.", "AI uses your ingredients to reduce unnecessary shopping and suggest traditional or diet-friendly meals.")}
            </p>
          </div>

        </div>

        {/* Right Side: Output Generated Calendar Section */}
        <div className="lg:col-span-8 space-y-6">
          
          {isLoading ? (
            /* Loading Shimmer Card */
            <div className="bg-white rounded-3xl p-8 border border-gray-100 shadow-sm flex flex-col items-center justify-center min-h-[400px] space-y-4 animate-pulse">
              <div className="w-16 h-16 bg-emerald-50 rounded-full flex items-center justify-center text-[#0c3732] border border-emerald-100 animate-spin">
                <Wand2 className="w-8 h-8" />
              </div>
              <h3 className="font-extrabold text-[#0c3732] text-sm mt-2">{t("هم‌سفره در حال آشفتن کلمات و دیگ‌ها...", "HamSofre is planning your meals...")}</h3>
              <p className="text-xs text-gray-400 max-w-sm text-center leading-relaxed">
                {t("سرآشپز با دقت در حال بررسی مواد موجود شما و برنامه‌ریزی یک هفته فوق‌العاده است. لطفاً چند لحظه شکیبا باشید!", "The chef is reviewing your ingredients and preparing a great week of meals. Please wait a moment.")}
              </p>
            </div>
          ) : mealPlan ? (
            /* True Generated output view */
            <div className="space-y-8 animate-fade-in">
              
              {/* Daily Cards Calendar */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-extrabold text-sm text-[#0c3732]">{t("تقویم غذایی به تفکیک روزها", "Weekly meal calendar")}</h3>
                  <span className="text-[10px] py-1 px-2.5 bg-emerald-100 text-[#0c3732] rounded-full font-bold">{t("شنبه تا جمعه", "Saturday to Friday")}</span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {mealPlan.map((day, idx) => {
                    const isDone = completedMeals[idx];
                    return (
                      <div
                        key={idx}
                        className={`bg-white rounded-2xl p-5 border transition-all duration-300 flex flex-col justify-between shadow-xs min-w-0 overflow-hidden ${
                          isDone 
                            ? "border-emerald-100 bg-emerald-50/20 opacity-80" 
                            : "border-gray-100 hover:border-emerald-100 hover:shadow-sm"
                        }`}
                      >
                        <div className="space-y-3 min-w-0">
                          {/* Day Row Header */}
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <span className="text-xs font-black px-3 py-1 bg-[#0c3732] text-white rounded-lg">
                              {day.day}
                            </span>
                            <div className="flex items-center gap-2">
                              <span className="text-[10px] font-bold px-2 py-0.5 bg-amber-50 text-brand-orange border border-amber-100 rounded-md">
                                {day.type}
                              </span>

                              {/* AI Swap single day meal button */}
                              <button
                                type="button"
                                onClick={() => handleSwapMealWithAI(idx)}
                                disabled={swappingIndex !== null}
                                title={t("پیشنهاد غذای جایگزین با هوش مصنوعی", "Suggest an alternative meal with AI")}
                                className="px-2 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-[#0c3732] text-[10px] font-bold flex items-center gap-1 transition-all cursor-pointer disabled:opacity-50"
                              >
                                <RefreshCw className={`w-3 h-3 ${swappingIndex === idx ? "animate-spin" : ""}`} />
                                <span>{swappingIndex === idx ? t("تغییر...", "Updating...") : t("تغییر با AI", "Swap with AI")}</span>
                              </button>
                              
                              {/* Complete tick button */}
                              <button
                                onClick={() => toggleMealComplete(idx)}
                                className={`w-6 h-6 flex items-center justify-center rounded-full border transition-all cursor-pointer shrink-0 ${
                                  isDone
                                    ? "bg-emerald-600 border-emerald-600 text-white"
                                    : "border-gray-200 text-transparent hover:border-emerald-400"
                                }`}
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          {/* Food details */}
                          <div className="min-w-0">
                            <h4 className={`font-black text-[#0c3732] text-sm persian-prose ${isDone ? "line-through text-gray-400" : ""}`}>
                              {language === "fa" ? day.mealName : day.mealNameEn}
                            </h4>
                            <p className="text-[10px] text-gray-400 font-mono tracking-wide break-words">{day.mealNameEn}</p>
                          </div>

                          <p className="text-xs text-gray-600 font-medium leading-6 persian-prose">
                            {day.description}
                          </p>

                          {/* Ingredient Badges */}
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            {day.ingredients.map((ing, k) => (
                              <span key={k} className="text-[10px] bg-slate-50 text-slate-600 border border-slate-100 rounded-md px-2 py-0.5 persian-prose">
                                {ing}
                              </span>
                            ))}
                          </div>
                        </div>

                        {/* Extra bottom metrics */}
                        <div className="border-t border-gray-50 pt-3 mt-4 flex items-center justify-between text-[10px] text-gray-400">
                          <div className="flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span className="persian-prose">{t(`مدت پخت: ${day.prepTime}`, `Cook time: ${day.prepTime}`)}</span>
                          </div>
                          <span className="persian-prose">{t(`${servings} سفره`, `Serves ${servings.replace(" servings", "")}`)}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Smart Shopping Summary List Card */}
              <div className="bg-emerald-800 text-white rounded-3xl p-6 shadow-md space-y-4">
                <div className="flex items-center space-x-2 space-x-reverse border-b border-white/10 pb-4">
                  <ShoppingBag className="w-5 h-5 text-amber-300" />
                  <div>
                    <h3 className="font-extrabold text-sm">{t("لیست خرید یکپارچه هوشمند هفته", "Smart weekly shopping list")}</h3>
                    <p className="text-[10px] text-emerald-100">{t("مجموع مواد منحصربه‌فردی که برای یک هفته پخت به آنها نیاز دارید:", "All the ingredients you need for this week's meals:")}</p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2.5">
                  {getCumulativeIngredients().map((item, id) => (
                    <div
                      key={id}
                      className="flex items-center space-x-1.5 space-x-reverse px-3 py-1.5 bg-[#0a2e2a] hover:bg-[#103e39] border border-white/5 rounded-xl transition-all font-medium text-xs text-white shadow-inner"
                    >
                      <input type="checkbox" className="w-3.5 h-3.5 accent-[#f25b1d] rounded-md cursor-pointer" />
                      <span>{item}</span>
                    </div>
                  ))}
                </div>
              </div>

            </div>
          ) : (
            /* Standby Greeting Cover */
            <div className="bg-white rounded-3xl p-8 border border-slate-100 text-center flex flex-col items-center justify-center min-h-[400px] space-y-4 shadow-xs">
              <div className="w-16 h-16 bg-amber-50 rounded-full flex items-center justify-center text-[#f25b1d] border border-amber-100 mb-2">
                <Calendar className="w-8 h-8" />
              </div>
              <h3 className="font-black text-[#0c3732] text-sm persian-prose">{t("برنامه‌ریزی، صرفه‌جویی و لذت غذاها", "Plan, save, and enjoy great meals")}</h3>
              <p className="text-xs text-gray-500 max-w-sm leading-7 mx-auto persian-prose">
                {t("اطلاعات منزل یا مواد یخچالی خود را در فرم چپ بنویسید و دکمه را بزنید تا برنامه جامع هفته شما با هوش مصنوعی در این قسمت ساخته شود.", "Enter your ingredients and preferences in the form to generate a complete weekly meal plan here.")}
              </p>
              
              {/* Quick AI generate & optional sample buttons */}
              <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={generateAiMealPlan}
                  disabled={isLoading}
                  className="px-5 py-2.5 bg-[#0c3732] hover:bg-[#184c46] text-white text-xs font-bold rounded-xl transition-all cursor-pointer flex items-center gap-1.5 shadow-sm"
                >
                  <Sparkles className="w-4 h-4 text-amber-300" />
                  <span>{t("پیشنهاد هوشمند برنامه این هفته با AI", "Generate this week's plan with AI")}</span>
                </button>
                <button
                  type="button"
                  onClick={loadDefaultPlan}
                  className="px-4 py-2.5 border border-dashed border-gray-300 text-gray-600 hover:bg-gray-50 text-xs font-bold rounded-xl transition-all cursor-pointer"
                >
                  <span>{t("مشاهده نمونه پیش‌فرض 🍛", "View sample plan 🍛")}</span>
                </button>
              </div>
            </div>
          )}

        </div>

      </div>

    </div>
  );
}
