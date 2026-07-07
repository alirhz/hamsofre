import { useState, FormEvent } from "react";
import { Calendar, ShoppingBag, Sparkles, Wand2, Check, ArrowLeftRight, Clock, HelpCircle } from "lucide-react";
import { MealPlanDay } from "../types";

export default function WeeklyMealPlanner() {
  const [ingredientsInput, setIngredientsInput] = useState("");
  const [preferencesInput, setPreferencesInput] = useState("سنتی ایرانی و مقوی");
  const [servings, setServings] = useState("4 نفر");
  const [isLoading, setIsLoading] = useState(false);
  const [mealPlan, setMealPlan] = useState<MealPlanDay[] | null>(null);
  const [completedMeals, setCompletedMeals] = useState<Record<string, boolean>>({});

  // Fallback rich local sample plan if server is offline or Gemini API key is missing
  const loadDefaultPlan = () => {
    setIsLoading(true);
    setTimeout(() => {
      const defaultPlan: MealPlanDay[] = [
        {
          day: "شنبه",
          mealName: "زرشک پلو با مرغ مجلسی",
          mealNameEn: "Zereshk Polo with Chicken",
          type: "نهار",
          description: "با مرغ و پلو دافع خستگی شنبه اول هفته، همراه زرشک ترش تفت خورده در گلاب و زعفران غلیظ.",
          ingredients: ["برنج", "مرغ", "زرشک", "زعفران", "رب گوجه", "پیاز"],
          prepTime: "۶۰ دقیقه",
        },
        {
          day: "یکشنبه",
          mealName: "کوکو سبزی لقمه‌ای",
          mealNameEn: "Kuku Sabzi",
          type: "شام",
          description: "غذایی بسیار سبک و پرخاصیت تهیه‌شده از سبزیجات معطر محلی، تخم‌مرغ تازه و تکه‌های مغز گردو.",
          ingredients: ["سبزی کوکو", "تخم مرغ", "گردو", "زرشک", "روغن"],
          prepTime: "۳۰ دقیقه",
        },
        {
          day: "دوشنبه",
          mealName: "خورش قورمه سبزی جاافتاده",
          mealNameEn: "Ghormeh Sabzi",
          type: "نهار",
          description: "خورش سنتی ایرانی که از دوشنبه شروع به جا افتادن عطر شنبلیله و لیمو عمانی آن در فضای خانه می‌کند.",
          ingredients: ["سبزی قورمه", "گوشت گوسفندی", "لوبیا قرمز", "لیموعمانی", "پیاز"],
          prepTime: "۹۰ دقیقه",
        },
        {
          day: "سه شنبه",
          mealName: "میرزا قاسمی دودی گیلان",
          mealNameEn: "Mirza Ghasemi",
          type: "شام",
          description: "طعم خوش بادمجان‌های کبابی روی شعله مستقیم فر یا زغال، مخلوط با سیر کوبیده و گوجه‌فرنگی سرخ‌فام.",
          ingredients: ["بادمجان", "گوجه فرنگی", "سیر فراوان", "تخم مرغ"],
          prepTime: "۳۵ دقیقه",
        },
        {
          day: "چهارشنبه",
          mealName: "چلو جوجه زعفرانی تابه ای",
          mealNameEn: "Joojeh Kabab on Pan",
          type: "نهار",
          description: "تکه‌های مرسرخ‌شده خوابانده در ماست خامه‌ای، آب‌لیمو و پیاز خلالی با عطری عالی از زعفران دم‌کرده.",
          ingredients: ["سینه مرغ", "برنج", "پیاز", "ماست", "زعفران", "آب‌لیمو"],
          prepTime: "۴۰ دقیقه",
        },
        {
          day: "پنجشنبه",
          mealName: "کشک بادمجان خانگی با نعناع داغ",
          mealNameEn: "Kashk Bademjan",
          type: "شام",
          description: "غذایی اصیل و دورهمی با بادمجان‌های آب‌شده در پیازداغ و سیرداغ، تزیین شده با نعناع‌داغ سرخ‌فام.",
          ingredients: ["بادمجان", "کشک غلیظ", "نعناع خشک", "سیر", "پیاز"],
          prepTime: "۴۰ دقیقه",
        },
        {
          day: "جمعه",
          mealName: "آبگوشت دیزی سنتی مخصوص",
          mealNameEn: "Traditional Abgoosht",
          type: "نهار",
          description: "یک نهار خانوادگی و آرام خسته‌درکنِ آخر هفته، پخته شده در دیگ سنگی با نان سنگک برشته و پیاز ترش.",
          ingredients: ["نخود و لوبیا سفید", "گوشت آبگوشتی", "سیب زمینی", "گوجه", "رب گوجه", "پیاز"],
          prepTime: "۱۲۰ دقیقه",
        },
      ];
      setCompletedMeals({});
      setMealPlan(defaultPlan);
      setIsLoading(false);
    }, 1200);
  };

  const generateMealPlan = async (e: FormEvent) => {
    e.preventDefault();
    if (!ingredientsInput.trim()) {
      // If empty ingreds, load the default complete meal plan
      loadDefaultPlan();
      return;
    }

    setIsLoading(true);
    try {
      const response = await fetch("/api/gemini/meal-plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ingredients: ingredientsInput,
          preferences: preferencesInput,
          servings: servings,
        }),
      });

      if (!response.ok) {
        throw new Error("API call failed");
      }

      const data = await response.json();
      if (data.success && Array.isArray(data.plan) && data.plan.length > 0) {
        setCompletedMeals({});
        setMealPlan(data.plan);
      } else {
        // Fallback if structured json parse failed
        loadDefaultPlan();
      }
    } catch (error) {
      console.warn("Meal plan generation failed, loading local default planner...");
      loadDefaultPlan();
    } finally {
      setIsLoading(false);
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
    <div id="meal-planner-container" className="py-10 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-12 animate-fade-in RTL">
      
      {/* Page Title Header */}
      <div className="text-center space-y-3">
        <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-amber-50 text-brand-orange border border-amber-100 shadow-xs mb-1">
          <Calendar className="w-6 h-6" />
        </div>
        <h2 className="text-3xl font-black text-[#0c3732] tracking-tight">برنامه هفتگی هوشمند آشپزی</h2>
        <p className="text-xs text-gray-500 max-w-xl mx-auto leading-relaxed">
          مواد موجود در خانه را بنویسید تا دستیار هوش مصنوعی هم‌سفره، برنامه غذایی متناسب با ذائقه شما برای شنبه تا جمعه تدوین کند.
        </p>
      </div>

      {/* Grid: Left Column Inputs / Right Column generated calendar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        
        {/* Left Side: Parameters Form Wrapper */}
        <div className="lg:col-span-4 bg-white rounded-3xl p-6 border border-gray-100 shadow-sm space-y-6">
          <div className="flex items-center space-x-2 space-x-reverse border-b border-gray-50 pb-4">
            <Wand2 className="w-5 h-5 text-brand-orange" />
            <h3 className="font-bold text-sm text-[#0c3732]">تنظیمات برنامه غذایی</h3>
          </div>

          <form onSubmit={generateMealPlan} className="space-y-5">
            
            {/* Ingredients Input */}
            <div className="space-y-2">
              <label className="block text-xs font-bold text-gray-700">مواد غذایی موجود در خانه (تک با ویرگول جدا کنید):</label>
              <textarea
                value={ingredientsInput}
                onChange={(e) => setIngredientsInput(e.target.value)}
                placeholder="مثلا: برنج، مرغ، بادمجان، سیب‌زمینی، ماست، تخم مرغ"
                className="w-full h-24 bg-gray-50 border border-gray-200 focus:bg-white focus:border-[#0c3732] rounded-2xl p-4 text-xs focus:outline-hidden transition-all duration-300 resize-none font-medium leading-relaxed"
              />
              <p className="text-[10px] text-gray-400">نکته: رها کردن خالی این فیلد، برنامه غذایی سنتی و خوشمزه ایرانی را بارگذاری می‌کند.</p>
            </div>

            {/* Diet preferences */}
            <div className="space-y-2">
              <label className="block text-xs font-bold text-gray-700">رژیم غذایی یا ترجیحات ویژه:</label>
              <input
                type="text"
                value={preferencesInput}
                onChange={(e) => setPreferencesInput(e.target.value)}
                placeholder="سنتی ایرانی، کم چرب، گیاه‌خواری، رژیمی..."
                className="w-full bg-gray-50 border border-gray-200 focus:bg-white focus:border-[#0c3732] rounded-2xl px-4 py-3 text-xs focus:outline-hidden transition-all duration-300 font-medium"
              />
            </div>

            {/* Portion Servings selection */}
            <div className="space-y-2">
              <label className="block text-xs font-bold text-gray-700">ظرفیت پخت مَد نظر:</label>
              <div className="grid grid-cols-3 gap-2">
                {["2 نفر", "4 نفر", "6 نفر"].map((size) => (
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
                ))}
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
                  <span>در حال تدوین برنامه...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 text-amber-300 fill-amber-300" />
                  <span>تولید هوشمند برنامه هفتگی با هوش مصنوعی</span>
                </>
              )}
            </button>

          </form>

          {/* Prompt Suggestion Cards info */}
          <div className="p-4 bg-amber-50/50 border border-amber-100 rounded-2xl space-y-2 text-xs">
            <h4 className="font-extrabold text-[#789c44] flex items-center space-x-1.5 space-x-reverse">
              <HelpCircle className="w-4 h-4" />
              <span>دستیار هوشمند هم‌سفره</span>
            </h4>
            <p className="text-gray-600 text-[11px] leading-relaxed">
              هوش مصنوعی با تحلیل مواد غذایی وارده، خریدهای غیرضروری شما را به صفر رسانده و غذاهای سنتی یا رژیمی را بر اساس آنها پیشنهاد می‌دهد.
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
              <h3 className="font-extrabold text-[#0c3732] text-sm mt-2">هم‌سفره در حال آشفتن کلمات و دیگ‌ها...</h3>
              <p className="text-xs text-gray-400 max-w-sm text-center leading-relaxed">
                سرآشپز با دقت در حال بررسی مواد موجود شما و برنامه‌ریزی یک هفته فوق‌العاده است. لطفاً چند لحظه شکیبا باشید!
              </p>
            </div>
          ) : mealPlan ? (
            /* True Generated output view */
            <div className="space-y-8 animate-fade-in">
              
              {/* Daily Cards Calendar */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-extrabold text-sm text-[#0c3732]">تقویم غذایی به تفکیک روزها</h3>
                  <span className="text-[10px] py-1 px-2.5 bg-emerald-100 text-[#0c3732] rounded-full font-bold">شنبه تا جمعه</span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {mealPlan.map((day, idx) => {
                    const isDone = completedMeals[idx];
                    return (
                      <div
                        key={idx}
                        className={`bg-white rounded-2xl p-5 border transition-all duration-300 flex flex-col justify-between shadow-xs ${
                          isDone 
                            ? "border-emerald-100 bg-emerald-50/20 opacity-80" 
                            : "border-gray-100 hover:border-emerald-100 hover:shadow-sm"
                        }`}
                      >
                        <div className="space-y-3">
                          {/* Day Row Header */}
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-black px-3 py-1 bg-[#0c3732] text-white rounded-lg">
                              {day.day}
                            </span>
                            <div className="flex items-center space-x-2 space-x-reverse">
                              <span className="text-[10px] font-bold px-2 py-0.5 bg-amber-50 text-brand-orange border border-amber-100 rounded-md">
                                {day.type}
                              </span>
                              
                              {/* Complete tick button */}
                              <button
                                onClick={() => toggleMealComplete(idx)}
                                className={`w-6 h-6 flex items-center justify-center rounded-full border transition-all cursor-pointer ${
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
                          <div>
                            <h4 className={`font-black text-[#0c3732] text-sm ${isDone ? "line-through text-gray-400" : ""}`}>
                              {day.mealName}
                            </h4>
                            <p className="text-[10px] text-gray-400 font-mono tracking-wide">{day.mealNameEn}</p>
                          </div>

                          <p className="text-[11px] text-gray-500 font-medium leading-relaxed">
                            {day.description}
                          </p>

                          {/* Ingredient Badges */}
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            {day.ingredients.map((ing, k) => (
                              <span key={k} className="text-[9px] bg-slate-50 text-slate-500 border border-slate-100 rounded-md px-1.5 py-0.5">
                                {ing}
                              </span>
                            ))}
                          </div>
                        </div>

                        {/* Extra bottom metrics */}
                        <div className="border-t border-gray-50 pt-3 mt-4 flex items-center justify-between text-[10px] text-gray-400">
                          <div className="flex items-center space-x-1 space-x-reverse">
                            <Clock className="w-3.5 h-3.5 text-slate-400" />
                            <span>مدت پخت: {day.prepTime}</span>
                          </div>
                          <span>{servings} سفره</span>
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
                    <h3 className="font-extrabold text-sm">لیست خرید یکپارچه هوشمند هفته</h3>
                    <p className="text-[10px] text-emerald-100">مجموع مواد منحصربه‌فردی که برای یک هفته پخت به آنها نیاز دارید:</p>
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
              <h3 className="font-black text-[#0c3732] text-sm">برنامه‌ریزی، صرفه‌جویی و لذت غذاها</h3>
              <p className="text-xs text-gray-400 max-w-sm leading-relaxed mx-auto">
                اطلاعات منزل یا مواد یخچالی خود را در فرم چپ بنویسید و دکمه را بزنید تا برنامه جامع هفته شما در این قسمت متولد شود.
              </p>
              
              {/* Quick load button default */}
              <button
                onClick={loadDefaultPlan}
                className="px-5 py-2.5 border border-dashed border-[#0c3732] text-[#0c3732] hover:bg-emerald-50 text-xs font-bold rounded-xl transition-all cursor-pointer flex items-center space-x-1.5 space-x-reverse"
              >
                <span>بارگذاری برنامه پیشنهادی سنتی ایرانی 🍛</span>
              </button>
            </div>
          )}

        </div>

      </div>

    </div>
  );
}
