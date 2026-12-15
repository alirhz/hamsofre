import { useState, useRef, DragEvent, ChangeEvent } from "react";
import { Upload, Camera, Sparkles, Eye, Brain, Flame, Activity } from "lucide-react";
import zereshkPoloImg from "../assets/images/zereshk_polo_1781255318063.jpg";
import { NotifyFn } from "./NotificationCenter";
import { getGeminiApiKeyHeaders } from "../geminiApiKey";
import { useLanguage } from "../i18n";

function formatPersianText(text: string | undefined | null): string {
  if (!text) return "";
  return text
    .replace(/\\u200[cC]/g, "\u200C")
    .replace(/\\u200[bB]|\\u[fF][eE][fF][fF]/g, " ")
    .replace(/[\u200B\uFEFF\u00A0]+/g, " ")
    .replace(/\u200C+/g, "\u200C")
    .replace(/\s*\u200C\s*/g, (m) => (m.includes(" ") ? " " : "\u200C"))
    .replace(/([،؛؟!])(?=[^\s،؛؟!.)\]»])/g, "$1 ")
    .replace(/([.!?])(?=[\u0600-\u06FF])/g, "$1 ")
    .replace(/([\u0600-\u06FF])([0-9۰-۹]+)/g, "$1 $2")
    .replace(/([0-9۰-۹]+)([\u0600-\u06FF])/g, "$1 $2")
    .replace(/\s{2,}/g, " ")
    .trim();
}

interface Dish {
  name: string;
  nameEn: string;
  description: string;
  calories: number;
  matchingIngredients: string[];
  missingIngredients: string[];
  prepTime: string;
}

interface CalorieAnalysis {
  foodName: string;
  description: string;
  calories: number;
  protein: string;
  carbs: string;
  fat: string;
  healthVerdict: string;
}

interface FridgeAnalysis {
  detectedIngredients: string[];
  suggestedDishes: Dish[];
}

export default function AIVisionScanner({
  aiConfigured = true,
  onNotify,
}: {
  aiConfigured?: boolean;
  onNotify?: NotifyFn;
}) {
  const { language, t } = useLanguage();
  const [selectedMode, setSelectedMode] = useState<"calorie" | "fridge">("calorie");
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Results
  const [calorieResult, setCalorieResult] = useState<CalorieAnalysis | null>(null);
  const [fridgeResult, setFridgeResult] = useState<FridgeAnalysis | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragOver, setIsDragOver] = useState(false);

  // Standard preset images for quick testing
  const presets = [
    {
      name: t("زرشک پلو با مرغ (تست کالری)", "Chicken Zereshk Polo (calorie test)"),
      mode: "calorie" as const,
      image: zereshkPoloImg,
      description: t("تصویر غذا برای آنالیز کالری و درشت‌مغذی‌ها", "Meal photo for calorie and macro analysis")
    },
    {
      name: t("مواد اولیه درون یخچال (تست یخچال)", "Fridge ingredients (fridge test)"),
      mode: "fridge" as const,
      image: "https://images.unsplash.com/photo-1540420773420-3366772f4999?auto=format&fit=crop&q=80&w=600",
      description: t("سبزیجات تازه، گوجه فرنگی، کلم و هویج", "Fresh vegetables, tomatoes, cabbage, and carrots")
    }
  ];

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(true);
  };

  const handleDragLeave = () => {
    setIsDragOver(false);
  };

  const processFile = (file: File) => {
    if (!file.type.startsWith("image/")) {
      const msg = t("لطفا فقط فایل تصویری انتخاب کنید.", "Please select an image file.");
      setError(msg);
      onNotify?.(msg, "error", t("فرمت فایل نامعتبر", "Invalid file type"));
      return;
    }

    const reader = new FileReader();
    reader.onloadend = () => {
      setImagePreview(reader.result as string);
      setError(null);
      // Clear old results on new image load
      setCalorieResult(null);
      setFridgeResult(null);
    };
    reader.readAsDataURL(file);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      processFile(e.target.files[0]);
    }
  };

  const handlePresetSelect = async (url: string, mode: "calorie" | "fridge") => {
    setSelectedMode(mode);
    setIsAnalyzing(true);
    setError(null);
    setCalorieResult(null);
    setFridgeResult(null);

    try {
      // Fetch the image and convert to base64
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(t("بارگذاری تصویر آماده با خطا مواجه شد.", "Failed to load the sample image."));
      }
      const blob = await response.blob();
      if (!blob.type.startsWith("image/")) {
        throw new Error(t("فرمت تصویر آماده معتبر نیست.", "The sample image has an unsupported format."));
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64data = reader.result as string;
        setImagePreview(base64data);
        setIsAnalyzing(false);
      };
      reader.readAsDataURL(blob);
    } catch (err) {
      console.error(err);
      const msg = t("امکان دریافت تصویر تست وجود ندارد. لطفاً یک تصویر از دستگاه خود آپلود کنید.", "Could not load the sample image. Please upload an image from your device.");
      setError(msg);
      onNotify?.(msg, "error", t("خطای بارگذاری تصویر", "Image loading error"));
      setIsAnalyzing(false);
    }
  };

  const handleAnalyze = async () => {
    if (!imagePreview) return;

    if (!aiConfigured) {
      const msg = t("برای استفاده از هوش مصنوعی، کلید Gemini را در تنظیمات حساب کاربری وارد کنید.", "Add your Gemini API key in account settings to use AI.");
      setError(msg);
      onNotify?.(msg, "error", t("خطای هوش مصنوعی", "AI error"));
      return;
    }

    setIsAnalyzing(true);
    setError(null);
    setCalorieResult(null);
    setFridgeResult(null);

    const endpoint = selectedMode === "calorie" 
      ? "/api/gemini/analyze-calorie" 
      : "/api/gemini/analyze-fridge";

    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Requested-With": "HamSofre",
          ...getGeminiApiKeyHeaders(),
        },
        credentials: "same-origin",
        body: JSON.stringify({ image: imagePreview, language }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || t("خطایی در آنالیز تصویر رخ داد. لطفاً اندازه تصویر را کاهش داده یا دوباره امتحان کنید.", "Image analysis failed. Try a smaller image or try again."));
      }

      if (data.success && data.analysis) {
        if (selectedMode === "calorie") {
          setCalorieResult(data.analysis);
        } else {
          setFridgeResult(data.analysis);
        }
      } else {
        throw new Error(data.error || t("پاسخ نامعتبر از سرور.", "Invalid response from the server."));
      }
    } catch (err: any) {
      console.error(err);
      const msg = err.message || t("ارتباط با سرآشپز هوشمند قطع شد. کلید Gemini را بررسی کنید و دوباره تلاش کنید.", "The AI chef connection was lost. Check your Gemini key and try again.");
      setError(msg);
      onNotify?.(msg, "error", t("خطا در اسکنر هوشمند", "Scanner error"));
    } finally {
      setIsAnalyzing(false);
    }
  };

  return (
    <div className="w-full max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-8 overflow-x-hidden" id="ai-vision-scanner-container" dir={language === "fa" ? "rtl" : "ltr"}>
      {/* Tab/Mode Title Header */}
      <div className="text-center space-y-3 px-2">
        <div className="inline-flex items-center gap-2 bg-emerald-50 px-4 py-1.5 rounded-full text-[#0c3732] border border-emerald-100">
          <Camera className="w-4 h-4 text-brand-orange shrink-0" />
          <span className="text-xs font-black persian-prose">{t("اسکنر تصویر هوشمند هم‌سفره", "HamSofre AI Vision Scanner")}</span>
        </div>
        <h2 className="text-2xl md:text-3xl font-black text-[#0c3732] persian-prose">{t("آنالیز هوشمند تصویر غذا و یخچال", "AI Food and Fridge Image Analysis")}</h2>
        <p className="text-xs sm:text-sm text-gray-600 max-w-xl mx-auto leading-7 persian-prose">
          {t("تصویر قابلمه غذا، بشقاب یا یخچال خود را آپلود کنید تا هوش مصنوعی برایتان کالری‌شماری کند یا پیشنهاد پخت و لیست خرید بسازد!", "Upload a photo of your meal or fridge to estimate calories, discover ingredients, and get recipe suggestions.")}
        </p>
      </div>

      {/* Selector of modes */}
      <div className="flex justify-center">
        <div className="bg-slate-100 p-1.5 rounded-2xl flex items-center gap-1 w-full max-w-md border border-gray-200">
          <button
            onClick={() => {
              setSelectedMode("calorie");
              setImagePreview(null);
              setCalorieResult(null);
              setFridgeResult(null);
              setError(null);
            }}
            className={`flex-1 py-3 px-2 text-xs font-black rounded-xl transition-all duration-300 flex items-center justify-center gap-1.5 cursor-pointer min-w-0 ${
              selectedMode === "calorie"
                ? "bg-white text-[#0c3732] shadow-sm"
                : "text-gray-500 hover:text-gray-800"
            }`}
          >
            <Flame className="w-4 h-4 text-orange-500 shrink-0" />
            <span className="persian-prose">{t("آنالیز کالری غذا 🍲", "Meal calorie analysis 🍲")}</span>
          </button>
          <button
            onClick={() => {
              setSelectedMode("fridge");
              setImagePreview(null);
              setCalorieResult(null);
              setFridgeResult(null);
              setError(null);
            }}
            className={`flex-1 py-3 px-2 text-xs font-black rounded-xl transition-all duration-300 flex items-center justify-center gap-1.5 cursor-pointer min-w-0 ${
              selectedMode === "fridge"
                ? "bg-white text-[#0c3732] shadow-sm"
                : "text-gray-500 hover:text-gray-800"
            }`}
          >
            <Brain className="w-4 h-4 text-emerald-600 shrink-0" />
            <span className="persian-prose">{t("اسکن یخچال و خرید ❄️", "Scan fridge ❄️")}</span>
          </button>
        </div>
      </div>

      {/* Core Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-start">
        
        {/* Left Side: Upload Frame */}
        <div className="bg-white border border-gray-100 rounded-3xl p-5 sm:p-6 shadow-xs space-y-6 min-w-0 w-full overflow-hidden">
          <div className="space-y-1.5">
            <h3 className="font-extrabold text-gray-800 text-sm persian-prose">{t("تصویر خود را بارگذاری کنید", "Upload an image")}</h3>
            <p className="text-[11px] text-gray-500 leading-6 persian-prose">{t("یک عکس واضح با نور کافی بگیرید یا بکشید این جا", "Choose or drag a clear, well-lit photo here.")}</p>
          </div>

          {!imagePreview ? (
            <div
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-2xl p-10 text-center flex flex-col items-center justify-center cursor-pointer transition-all duration-300 min-h-[250px] ${
                isDragOver
                  ? "border-[#f25b1d] bg-orange-50/20 scale-[0.99]"
                  : "border-gray-200 hover:border-emerald-400 hover:bg-slate-50/50"
              }`}
            >
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileChange}
                accept="image/*"
                className="hidden"
              />
              <div className="w-16 h-16 bg-emerald-50 rounded-full flex items-center justify-center mb-4 border border-emerald-100 text-[#0c3732]">
                <Upload className="w-7 h-7" />
              </div>
              <p className="text-xs font-bold text-gray-700">{t("انتخاب تصویر یا رها کردن عکس در اینجا", "Select an image or drop it here")}</p>
              <p className="text-[10px] text-gray-400 mt-1">{t("فرمت‌های پشتیبانی شده:", "Supported formats:")} JPG, PNG, WEBP</p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="relative aspect-video rounded-2xl overflow-hidden border border-gray-100 bg-slate-50">
                <img
                  src={imagePreview}
                  alt="Food or Fridge Preview"
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
                <button
                  onClick={() => {
                    setImagePreview(null);
                    setCalorieResult(null);
                    setFridgeResult(null);
                    setError(null);
                  }}
                  className="absolute top-3 right-3 bg-red-500 hover:bg-red-600 text-white p-1.5 rounded-full text-xs shadow-sm cursor-pointer transition-all font-bold"
                >
                  {t("حذف عکس", "Remove image")} ✕
                </button>
              </div>

              {/* Analyze Button */}
              <button
                onClick={handleAnalyze}
                disabled={isAnalyzing}
                className={`w-full py-4 rounded-xl text-xs font-black text-white transition-all duration-300 flex items-center justify-center space-x-2 space-x-reverse cursor-pointer shadow-md ${
                  isAnalyzing
                    ? "bg-gray-400 cursor-not-allowed"
                    : "bg-[#0c3732] hover:bg-[#184c46] hover:scale-[1.01] active:scale-95"
                }`}
              >
                <Sparkles className="w-4 h-4 text-amber-300 animate-spin" />
                <span>
                  {isAnalyzing
                    ? t("در حال بررسی و آنالیز با هوش مصنوعی...", "Analyzing with AI...")
                    : selectedMode === "calorie"
                    ? t("محاسبه دقیق کالری غذا", "Analyze meal calories")
                    : t("کاویدن یخچال و پیدا کردن دستور پخت", "Scan fridge and find recipes")}
                </span>
              </button>
            </div>
          )}

          {/* Presets Quick Testing */}
          <div className="border-t border-gray-100 pt-4 space-y-2.5">
            <h4 className="text-[11px] font-black text-gray-500 persian-prose">{t("عکس‌های آماده برای تست سریع سیستم:", "Sample images for a quick test:")}</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {presets.map((preset, idx) => (
                <button
                  key={idx}
                  onClick={() => handlePresetSelect(preset.image, preset.mode)}
                  className="p-3 border border-gray-100 hover:border-[#f25b1d] rounded-xl hover:bg-orange-50/10 text-right transition-all flex flex-col justify-between gap-1 h-full w-full min-w-0 group cursor-pointer"
                >
                  <span className="text-[11px] font-bold text-gray-800 group-hover:text-[#f25b1d] leading-5 persian-prose">{preset.name}</span>
                  <span className="text-[10px] text-gray-500 leading-5 persian-prose">{preset.description}</span>
                </button>
              ))}
            </div>
          </div>

        </div>

        {/* Right Side: Results Showcase */}
        <div className="space-y-6 min-w-0 w-full">
          
          {/* Default state */}
          {!isAnalyzing && !calorieResult && !fridgeResult && !error && (
            <div className="bg-slate-50 border border-dashed border-gray-200 rounded-3xl p-6 sm:p-10 text-center flex flex-col items-center justify-center min-h-[350px] w-full overflow-hidden">
              <div className="w-12 h-12 bg-white rounded-full flex items-center justify-center text-gray-400 shadow-xs mb-3 border border-gray-100 shrink-0">
                <Eye className="w-5 h-5" />
              </div>
              <h4 className="font-extrabold text-gray-700 text-sm persian-prose">{t("منتظر تصویر شما هستیم", "Ready for your image")}</h4>
              <p className="text-xs text-gray-500 mt-2 max-w-sm w-full leading-7 persian-prose">
                {t("پس از بارگذاری تصویر، بر روی دکمه شروع آنالیز کلیک کنید تا معجزه هوش مصنوعی هم‌سفره را تماشا کنید.", "Upload an image and click Analyze to see what HamSofre AI can do.")}
              </p>
            </div>
          )}

          {/* Analyzing Loading Animation */}
          {isAnalyzing && (
            <div className="bg-white border border-gray-100 rounded-3xl p-6 sm:p-8 text-center flex flex-col items-center justify-center min-h-[350px] w-full space-y-4 shadow-xs overflow-hidden">
              <div className="relative">
                <div className="w-16 h-16 border-4 border-[#f25b1d]/20 border-t-[#f25b1d] rounded-full animate-spin"></div>
                <Activity className="w-6 h-6 text-emerald-700 absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 animate-bounce" />
              </div>
              <div className="space-y-2 max-w-sm w-full">
                <h4 className="font-extrabold text-gray-800 text-sm persian-prose">
                  {selectedMode === "calorie" ? t("در حال تخمین کالری و درشت‌مغذی‌ها...", "Estimating calories and macros...") : t("در حال ردیابی مواد داخل عکس یخچال...", "Identifying fridge ingredients...")}
                </h4>
                <p className="text-xs text-gray-500 leading-7 persian-prose">
                  {t("هوش مصنوعی هم‌سفره در حال بررسی بافت، نوع سس، پروتئین‌ها و مواد تشکیل‌دهنده است. چند لحظه تامل بفرمایید...", "HamSofre AI is analyzing the food, ingredients, and nutrients. This may take a moment.")}
                </p>
              </div>
            </div>
          )}

          {/* Error display */}
          {error && (
            <div className="bg-red-50 border border-red-100 rounded-3xl p-6 text-right space-y-3 w-full overflow-hidden">
              <h4 className="font-black text-red-800 text-xs persian-prose">{t("بروز خطا در پردازش", "Processing error")}</h4>
              <p className="text-xs text-red-600 leading-7 persian-prose">{formatPersianText(error)}</p>
              <p className="text-[11px] text-gray-500 leading-6 persian-prose">
                {t("لطفا از تصاویر کم‌حجم‌تر استفاده کنید یا اتصال اینترنتی خود را مجدداً چک نمایید.", "Try a smaller image or check your internet connection.")}
              </p>
            </div>
          )}

          {/* Mode 1: Calorie Result Display */}
          {calorieResult && (
            <div className="bg-white border border-emerald-100 rounded-3xl p-5 sm:p-6 shadow-md space-y-6 animate-fade-in text-right w-full min-w-0 overflow-hidden">
              
              {/* Header result */}
              <div className="border-b border-gray-100 pb-4 flex items-center justify-between gap-3 flex-wrap">
                <div className="min-w-0 flex-1">
                  <h3 className="text-lg font-black text-[#0c3732] persian-prose">{formatPersianText(calorieResult.foodName)}</h3>
                  <p className="text-[11px] text-gray-500 mt-1 persian-prose">{t("برآورد تغذیه‌ای دقیق", "Nutrition estimate")}</p>
                </div>
                <div className="bg-orange-50 text-[#f25b1d] px-4 py-2 rounded-2xl text-center border border-orange-100 shrink-0">
                  <div className="text-xs font-black persian-prose">{t("کالری کل", "Total calories")}</div>
                  <div className="text-xl font-black" dir="ltr">{calorieResult.calories} Kcal</div>
                </div>
              </div>

              {/* Description */}
              <p className="text-xs sm:text-sm text-gray-700 leading-7 bg-slate-50 p-4 rounded-xl border border-gray-100 w-full whitespace-pre-wrap persian-prose">
                {formatPersianText(calorieResult.description)}
              </p>

              {/* Macronutrients display */}
              <div className="space-y-2.5">
                <h4 className="text-[11px] font-black text-gray-500 persian-prose">{t("درشت‌مغذی‌های تخمینی:", "Estimated macronutrients:")}</h4>
                <div className="grid grid-cols-1 xs:grid-cols-3 gap-3">
                  <div className="bg-emerald-50/55 p-3 rounded-2xl border border-emerald-100 text-center min-w-0">
                    <span className="text-[10px] text-gray-500 font-medium block persian-prose">{t("پروتئین 🥩", "Protein 🥩")}</span>
                    <span className="text-sm font-black text-[#0c3732] block mt-0.5 persian-prose">{formatPersianText(calorieResult.protein)}</span>
                  </div>
                  <div className="bg-blue-50/55 p-3 rounded-2xl border border-blue-100 text-center min-w-0">
                    <span className="text-[10px] text-gray-500 font-medium block persian-prose">{t("کربوهیدرات 🌾", "Carbs 🌾")}</span>
                    <span className="text-sm font-black text-blue-950 block mt-0.5 persian-prose">{formatPersianText(calorieResult.carbs)}</span>
                  </div>
                  <div className="bg-amber-50/55 p-3 rounded-2xl border border-amber-100 text-center min-w-0">
                    <span className="text-[10px] text-gray-500 font-medium block persian-prose">{t("چربی 🧈", "Fat 🧈")}</span>
                    <span className="text-sm font-black text-amber-950 block mt-0.5 persian-prose">{formatPersianText(calorieResult.fat)}</span>
                  </div>
                </div>
              </div>

              {/* Verdict */}
              <div className="bg-[#0c3732] text-white p-4 sm:p-5 rounded-2xl space-y-2 relative overflow-hidden w-full">
                <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-800/40 rounded-full blur-xl pointer-events-none"></div>
                <h4 className="relative z-10 text-xs font-black text-emerald-300 flex items-center gap-1.5 persian-prose">
                  <span>{t("نظر و توصیه‌های سلامت سرآشپز 👨‍🍳", "Chef's health tips 👨‍🍳")}</span>
                </h4>
                <p className="relative z-10 text-xs sm:text-sm leading-7 text-emerald-50 font-medium whitespace-pre-wrap w-full persian-prose">
                  {formatPersianText(calorieResult.healthVerdict)}
                </p>
              </div>

            </div>
          )}

          {/* Mode 2: Refrigerator / Ingredients Search Result Display */}
          {fridgeResult && (
            <div className="bg-white border border-gray-100 rounded-3xl p-5 sm:p-6 shadow-md space-y-6 text-right w-full min-w-0 overflow-hidden">
              
              {/* Detected items tags */}
              <div className="space-y-2.5">
                <h4 className="text-[11px] font-black text-gray-500 persian-prose">{t("مواد ردیابی شده در تصویر شما:", "Ingredients found in your image:")}</h4>
                <div className="flex flex-wrap gap-2 justify-start">
                  {fridgeResult.detectedIngredients.map((item, idx) => (
                    <span
                      key={idx}
                      className="bg-emerald-50 text-[#0c3732] text-[11px] font-bold px-3 py-1 rounded-lg border border-emerald-100/80 persian-prose max-w-full"
                    >
                      {formatPersianText(item)} ✓
                    </span>
                  ))}
                </div>
              </div>

              {/* Suggested dishes list */}
              <div className="space-y-4">
                <h4 className="text-[11px] font-black text-gray-500 persian-prose">{t("غذاهای پیشنهادی قابل پخت:", "Suggested recipes:")}</h4>
                
                {fridgeResult.suggestedDishes.map((dish, idx) => (
                  <div
                    key={idx}
                    className="border border-slate-100 rounded-2xl p-4 hover:border-emerald-300 transition-all duration-300 space-y-3 w-full min-w-0 overflow-hidden"
                  >
                    {/* Header */}
                    <div className="flex items-start justify-between gap-3 flex-wrap">
                      <div className="space-y-0.5 min-w-0 flex-1">
                        <h4 className="text-sm font-black text-gray-800 persian-prose">{formatPersianText(dish.name)}</h4>
                        <span className="text-[10px] text-gray-400 font-mono block break-words">{dish.nameEn}</span>
                      </div>
                      <div className="text-left shrink-0">
                        <span className="text-[11px] font-black text-amber-600 block persian-prose">{t(`${dish.calories} کالری`, `${dish.calories} cal`)}</span>
                        <span className="text-[10px] text-gray-500 block mt-0.5 persian-prose">{t(`زمان: ${formatPersianText(dish.prepTime)}`, `Time: ${formatPersianText(dish.prepTime)}`)}</span>
                      </div>
                    </div>

                    {/* Short cook guide */}
                    <p className="text-xs sm:text-sm text-gray-600 leading-7 whitespace-pre-wrap w-full persian-prose">
                      {formatPersianText(dish.description)}
                    </p>

                    {/* Two lists: existing vs missing */}
                    <div className="grid grid-cols-1 xs:grid-cols-2 gap-3 text-xs bg-slate-50 p-3.5 rounded-xl w-full min-w-0">
                      
                      {/* Already have */}
                      <div className="space-y-1.5 xs:border-l border-gray-200/60 xs:pl-2 pb-2 xs:pb-0 border-b xs:border-b-0 min-w-0">
                        <span className="text-[10px] font-black text-emerald-700 block persian-prose">{t("موجود در تصویر:", "Already have:")}</span>
                        <ul className="space-y-1">
                          {dish.matchingIngredients.map((ing, i) => (
                            <li key={i} className="text-[11px] text-gray-600 flex items-start gap-1.5 min-w-0 leading-6">
                              <span className="text-emerald-500 font-bold shrink-0">✓</span>
                              <span className="min-w-0 persian-prose">{formatPersianText(ing)}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      {/* Missing / Needs to order */}
                      <div className="space-y-1.5 min-w-0">
                        <span className="text-[10px] font-black text-orange-600 block persian-prose">{t("سفارش و خرید نیاز است 🛒:", "Needed for this recipe 🛒:")}</span>
                        <ul className="space-y-1">
                          {dish.missingIngredients.map((ing, i) => (
                            <li key={i} className="text-[11px] text-gray-600 flex items-start gap-1.5 min-w-0 leading-6">
                              <span className="text-orange-500 font-bold shrink-0">＋</span>
                              <span className="line-through decoration-gray-300 decoration-1 text-gray-500 min-w-0 persian-prose">{formatPersianText(ing)}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                    </div>

                  </div>
                ))}

              </div>

            </div>
          )}

        </div>

      </div>
    </div>
  );
}
