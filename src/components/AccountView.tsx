// @ts-ignore React's type declarations are missing in this project.
import { useState, useEffect, FormEvent, MouseEvent } from "react";
import { User, LogIn, UserPlus, LogOut, Settings, Heart, CheckCircle2, AlertCircle, Save, KeyRound, Eye, EyeOff, Trash2 } from "lucide-react";
import { Recipe } from "../types";
import { NotifyFn } from "./NotificationCenter";
import { getGeminiApiKey, setGeminiApiKey } from "../geminiApiKey";
import { useLanguage } from "../i18n";
import { localizeRecipe } from "../recipeTranslations";

interface AccountViewProps {
  currentUser: any;
  setCurrentUser: (user: any) => void;
  onSelectRecipe: (recipe: Recipe) => void;
  unavailableRecipeImageIds: Set<string>;
  onImageError: (recipeId: string) => void;
  onOpenManager?: () => void;
  onNotify?: NotifyFn;
}

export default function AccountView({ currentUser, setCurrentUser, onSelectRecipe, unavailableRecipeImageIds, onImageError, onOpenManager, onNotify }: AccountViewProps) {
  const { language, t } = useLanguage();
  const [isLoginMode, setIsLoginMode] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [dietary, setDietary] = useState("همه غذاها (بدون محدودیت)");
  const [savedRecipes, setSavedRecipes] = useState<Recipe[]>([]);
  const [geminiKey, setGeminiKeyInput] = useState("");
  const [geminiConfigured, setGeminiConfigured] = useState(() => Boolean(getGeminiApiKey()));
  const [showGeminiKey, setShowGeminiKey] = useState(false);
  
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Load saved recipes if logged in
  useEffect(() => {
    if (currentUser) {
      if (currentUser.dietaryPreferences) {
        setDietary(currentUser.dietaryPreferences);
      }
      fetchSavedRecipes();
    }
  }, [currentUser]);

  const fetchSavedRecipes = async () => {
    try {
      const res = await fetch("/api/user/saved-recipes", { credentials: "same-origin" });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || "Could not load saved recipes.");
      setSavedRecipes(data.recipes || []);
    } catch (err) {
      console.error("Error loading saved recipes:", err);
      onNotify?.(t("دستورهای ذخیره‌شده بارگذاری نشدند.", "Could not load saved recipes."), "error");
    }
  };

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setLoading(true);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Requested-With": "HamSofre" },
        credentials: "same-origin",
        body: JSON.stringify({ email, password })
      });
      const data = await response.json();
      if (response.ok && data.success) {
        setCurrentUser(data.user);
        setSuccess(t("ورود موفقیت‌آمیز بود! خوش آمدید.", "Signed in successfully. Welcome!"));
      } else {
        const msg = data.error || t("نام کاربری یا رمز عبور اشتباه است.", "Incorrect email or password.");
        setError(msg);
        onNotify?.(msg, "error", t("خطای ورود", "Sign-in error"));
      }
    } catch (err) {
      const msg = t("خطایی در ارتباط با سرور رخ داد.", "Unable to connect to the server.");
      setError(msg);
      onNotify?.(msg, "error", t("خطای ارتباط", "Connection error"));
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setLoading(true);

    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Requested-With": "HamSofre" },
        credentials: "same-origin",
        body: JSON.stringify({ name, email, password, dietaryPreferences: dietary })
      });
      const data = await response.json();
      if (response.ok && data.success) {
        setCurrentUser(data.user);
        const successMsg = t("ثبت‌نام با موفقیت انجام شد!", "Registration successful!");
        setSuccess(successMsg);
        onNotify?.(successMsg, "success", t("خوش آمدید", "Welcome"));
        if (onOpenManager) {
          onOpenManager();
        }
      } else {
        const msg = data.error || t("خطا در ثبت‌نام کاربر جدید.", "Unable to register the new user.");
        setError(msg);
        onNotify?.(msg, "error", t("خطای ثبت‌نام", "Registration error"));
      }
    } catch (err) {
      const msg = t("خطا در ارتباط با سرور.", "Unable to connect to the server.");
      setError(msg);
      onNotify?.(msg, "error", t("خطای ارتباط", "Connection error"));
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateProfile = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setLoading(true);

    try {
      const response = await fetch("/api/user/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Requested-With": "HamSofre" },
        credentials: "same-origin",
        body: JSON.stringify({ name: currentUser.name, dietaryPreferences: dietary })
      });
      const data = await response.json();
      if (response.ok && data.success) {
        setCurrentUser(data.user);
        setSuccess(t("پروفایل کاربری و ترجیحات غذایی شما با موفقیت به‌روزرسانی شد.", "Your profile and dietary preferences have been updated."));
      } else {
        const msg = data.error || t("خطا در به‌روزرسانی اطلاعات.", "Unable to update your profile.");
        setError(msg);
        onNotify?.(msg, "error", t("خطای پروفایل", "Profile error"));
      }
    } catch (err) {
      const msg = t("خطا در ارسال درخواست.", "Unable to submit the request.");
      setError(msg);
      onNotify?.(msg, "error", t("خطای ارتباط", "Connection error"));
    } finally {
      setLoading(false);
    }
  };

  const handleSaveGeminiKey = (e: FormEvent) => {
    e.preventDefault();
    const cleanKey = geminiKey.trim();
    if (cleanKey.length < 20 || cleanKey.length > 2048) {
      const msg = t("کلید Gemini معتبر نیست.", "The Gemini key is invalid.");
      setError(msg);
      onNotify?.(msg, "error", t("تنظیمات هوش مصنوعی", "AI settings"));
      return;
    }

    try {
      setGeminiApiKey(cleanKey);
      setGeminiKeyInput("");
      setGeminiConfigured(true);
      setSuccess(t("کلید Gemini تا زمان بسته شدن این تب ذخیره شد.", "Gemini key saved until this tab is closed."));
      onNotify?.(t("کلید Gemini تا زمان بسته شدن این تب ذخیره شد.", "Gemini key saved until this tab is closed."), "success", t("تنظیمات هوش مصنوعی", "AI settings"));
    } catch {
      const msg = t("ذخیره موقت کلید در این مرورگر ممکن نشد.", "Could not temporarily save the key in this browser.");
      setError(msg);
      onNotify?.(msg, "error", t("تنظیمات هوش مصنوعی", "AI settings"));
    }
  };

  const handleRemoveGeminiKey = () => {
    try {
      setGeminiApiKey("");
      setGeminiConfigured(false);
      setSuccess(t("کلید Gemini از این تب حذف شد.", "Gemini key removed from this tab."));
    } catch {
      const msg = t("حذف کلید از این مرورگر ممکن نشد.", "Could not remove the key from this browser.");
      setError(msg);
      onNotify?.(msg, "error", t("تنظیمات هوش مصنوعی", "AI settings"));
    }
  };

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", {
        method: "POST",
        headers: { "X-Requested-With": "HamSofre" },
        credentials: "same-origin"
      });
    } catch (err) {
      console.error(err);
    }
    setCurrentUser(null);
    localStorage.removeItem("hamsofre_user");
    setEmail("");
    setPassword("");
    setName("");
    setSavedRecipes([]);
    setGeminiApiKey("");
    setGeminiKeyInput("");
    setGeminiConfigured(false);
    setSuccess(t("با موفقیت از سیستم خارج شدید.", "You have signed out."));
  };

  const handleToggleSave = async (recipeId: string, e: MouseEvent) => {
    e.stopPropagation();
    try {
      const response = await fetch("/api/user/saved-recipes/toggle", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Requested-With": "HamSofre" },
        credentials: "same-origin",
        body: JSON.stringify({ recipeId })
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.error || "Could not update saved recipes.");
      await fetchSavedRecipes();
    } catch (err) {
      console.error(err);
      onNotify?.(err instanceof Error ? err.message : t("تغییر فهرست ذخیره‌شده ناموفق بود.", "Could not update saved recipes."), "error");
    }
  };

  return (
    <div className={`max-w-6xl mx-auto py-12 px-4 sm:px-6 lg:px-8 select-none ${language === "fa" ? "text-right" : "text-left"}`} dir={language === "fa" ? "rtl" : "ltr"}>
      
      {/* Messages */}
      {error && (
        <div className="mb-6 p-4 bg-red-50 border-r-4 border-red-500 rounded-xl flex items-center gap-3 text-red-800 text-xs font-bold">
          <AlertCircle className="w-5 h-5 shrink-0 text-red-500" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="mb-6 p-4 bg-emerald-50 border-r-4 border-emerald-500 rounded-xl flex items-center gap-3 text-emerald-800 text-xs font-bold">
          <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-500" />
          <span>{success}</span>
        </div>
      )}

      {!currentUser ? (
        <div className="max-w-md mx-auto bg-white rounded-3xl p-8 border border-gray-100 shadow-xl space-y-6">
          <div className="text-center space-y-2">
            <div className="w-16 h-16 bg-emerald-50 text-[#0c3732] rounded-full flex items-center justify-center mx-auto shadow-inner">
              <User className="w-8 h-8" />
            </div>
            <h2 className="text-xl font-black text-[#0c3732]">
              {isLoginMode ? t("ورود به حساب هم‌سفره", "Sign in to HamSofre") : t("عضویت در باشگاه هم‌سفره", "Join HamSofre")}
            </h2>
            <p className="text-xs text-gray-500">
              {isLoginMode ? t("خوشحالیم که دوباره شما را می‌بینیم!", "Welcome back!") : t("به جمع کدهای با سلیقه هم‌سفره بپیوندید!", "Join the HamSofre cooking community.")}
            </p>
          </div>

          <form onSubmit={isLoginMode ? handleLogin : handleRegister} className="space-y-4">
            {!isLoginMode && (
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1.5">{t("نام و نام خانوادگی", "Full name")}</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={t("مثال: زهرا محمدی", "e.g. Alex Smith")}
                  className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-2xl text-xs font-semibold focus:outline-hidden focus:ring-2 focus:ring-emerald-500 transition-all text-right"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1.5">{t("آدرس ایمیل", "Email address")}</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="example@mail.com"
                className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-2xl text-xs font-semibold focus:outline-hidden focus:ring-2 focus:ring-emerald-500 transition-all text-left"
                dir="ltr"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1.5">{t("رمز عبور", "Password")}</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={t("رمز عبور دلخواه خود را بنویسید", "Enter your password")}
                className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-2xl text-xs font-semibold focus:outline-hidden focus:ring-2 focus:ring-emerald-500 transition-all text-right"
              />
            </div>

            {!isLoginMode && (
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1.5">{t("رژیم و ترجیحات غذایی", "Dietary preferences")}</label>
                <select
                  value={dietary}
                  onChange={(e) => setDietary(e.target.value)}
                  className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-2xl text-xs font-bold focus:outline-hidden focus:ring-2 focus:ring-emerald-500 transition-all text-right"
                >
                  <option value="همه غذاها (بدون محدودیت)">{t("همه غذاها (بدون محدودیت)", "All foods (no restrictions)")}</option>
                  <option value="غذای کم کالری و سالم">{t("غذای کم کالری و سالم", "Healthy, low-calorie meals")}</option>
                  <option value="رژیم گیاه‌خواری">{t("رژیم گیاه‌خواری", "Vegetarian")}</option>
                  <option value="غذاهای اقتصادی و کم‌هزینه">{t("غذاهای اقتصادی و کم‌هزینه", "Budget-friendly meals")}</option>
                  <option value="غذاهای فوری و زیر ۳۰ دقیقه">{t("غذاهای فوری و زیر ۳۰ دقیقه", "Quick meals under 30 minutes")}</option>
                </select>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-4 bg-[#f25b1d] hover:bg-[#d64711] text-white text-xs font-bold rounded-2xl transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {isLoginMode ? <LogIn className="w-4 h-4" /> : <UserPlus className="w-4 h-4" />}
              <span>{loading ? t("در حال ارسال اطلاعات...", "Submitting...") : isLoginMode ? t("ورود به حساب کاربری", "Sign in") : t("ایجاد حساب جدید", "Create account")}</span>
            </button>
          </form>

          <div className="text-center pt-4 border-t border-gray-100">
            <button
              onClick={() => {
                setIsLoginMode(!isLoginMode);
                setError(null);
                setSuccess(null);
              }}
              className="text-xs font-black text-[#0c3732] hover:text-[#f25b1d] hover:underline transition-colors"
            >
              {isLoginMode ? t("حساب کاربری ندارید؟ ثبت‌نام کنید", "Don't have an account? Register") : t("قبلاً عضو شده‌اید؟ وارد حساب خود شوید", "Already registered? Sign in")}
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          
          {/* User Profile Card */}
          <div className="bg-white rounded-3xl p-6 border border-gray-100 shadow-lg space-y-6 self-start">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 bg-emerald-50 text-[#0c3732] rounded-full flex items-center justify-center shadow-inner font-black text-lg">
                {currentUser.name ? currentUser.name.charAt(0) : "H"}
              </div>
              <div className="space-y-0.5">
                <h3 className="font-extrabold text-base text-gray-800">{currentUser.name}</h3>
                <p className="text-[10px] text-gray-400 font-mono" dir="ltr">{currentUser.email}</p>
                {currentUser.role === "admin" && (
                  <span className="inline-block bg-[#f25b1d]/10 text-[#f25b1d] text-[9px] font-bold px-2 py-0.5 rounded-md mt-1">
                    {t("مدیر سیستم هم‌سفره", "HamSofre administrator")}
                  </span>
                )}
              </div>
            </div>

            <hr className="border-gray-50" />

            {/* Profile Update Form */}
            <form onSubmit={handleUpdateProfile} className="space-y-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-gray-700">{t("رژیم و ترجیحات غذایی شما", "Your dietary preferences")}</label>
                <select
                  value={dietary}
                  onChange={(e) => setDietary(e.target.value)}
                  className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-2xl text-xs font-bold focus:outline-hidden focus:ring-2 focus:ring-emerald-500 transition-all text-right"
                >
                  <option value="همه غذاها (بدون محدودیت)">{t("همه غذاها (بدون محدودیت)", "All foods (no restrictions)")}</option>
                  <option value="غذای کم کالری و سالم">{t("غذای کم کالری و سالم", "Healthy, low-calorie meals")}</option>
                  <option value="رژیم گیاه‌خواری">{t("رژیم گیاه‌خواری", "Vegetarian")}</option>
                  <option value="غذاهای اقتصادی و کم‌هزینه">{t("غذاهای اقتصادی و کم‌هزینه", "Budget-friendly meals")}</option>
                  <option value="غذاهای فوری و زیر ۳۰ دقیقه">{t("غذاهای فوری و زیر ۳۰ دقیقه", "Quick meals under 30 minutes")}</option>
                </select>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 bg-[#789c44] hover:bg-[#517522] text-white text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>{t("ذخیره تغییرات رژیم غذایی", "Save dietary preferences")}</span>
              </button>
            </form>

            <hr className="border-gray-50" />

            <form onSubmit={handleSaveGeminiKey} className="space-y-3">
              <div className="flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-[#f25b1d]" />
                <label className="block text-xs font-bold text-gray-700">{t("کلید API Gemini", "Gemini API key")}</label>
              </div>
              <p className="text-[10px] leading-5 text-gray-500">
                {t("کلید فقط در این تب نگهداری و فقط همراه درخواست‌های هوش مصنوعی به سرور فرستاده می‌شود؛ با بستن تب یا خروج از حساب حذف می‌شود. فقط در سایت مورد اعتماد خود وارد کنید.", "Your key is stored only in this browser tab and sent with AI requests. It is removed when you close the tab or sign out. Only enter it on sites you trust.")}
              </p>
              {geminiConfigured && (
                <p className="text-[10px] font-bold text-emerald-700">{t("کلید Gemini برای این تب تنظیم شده است.", "Gemini key is set for this tab.")}</p>
              )}
              <div className="relative">
                <input
                  type={showGeminiKey ? "text" : "password"}
                  value={geminiKey}
                  onChange={(e) => setGeminiKeyInput(e.target.value)}
                  placeholder={t("کلید Gemini خود را وارد کنید", "Enter your Gemini key")}
                  autoComplete="off"
                  className="w-full px-4 py-3 pl-11 bg-gray-50 border border-gray-200 rounded-2xl text-xs font-semibold focus:outline-hidden focus:ring-2 focus:ring-emerald-500 transition-all text-left"
                  dir="ltr"
                />
                <button
                  type="button"
                  onClick={() => setShowGeminiKey((visible) => !visible)}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700"
                  aria-label={showGeminiKey ? t("پنهان کردن کلید", "Hide key") : t("نمایش کلید", "Show key")}
                >
                  {showGeminiKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <button
                type="submit"
                disabled={!geminiKey.trim()}
                className="w-full py-3 bg-[#789c44] hover:bg-[#517522] text-white text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                <span>{t("ذخیره موقت کلید Gemini", "Save Gemini key for this session")}</span>
              </button>
              {geminiConfigured && (
                <button
                  type="button"
                  onClick={handleRemoveGeminiKey}
                  className="w-full py-3 border border-red-100 hover:bg-red-50 text-red-600 text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>{t("حذف کلید از این تب", "Remove key from this tab")}</span>
                </button>
              )}
            </form>

            {currentUser.role === "admin" && onOpenManager && (
              <button
                onClick={onOpenManager}
                className="w-full py-3 bg-[#0c3732] hover:bg-[#154c46] text-white text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <Settings className="w-4 h-4" />
                <span>{t("ورود به پنل مدیریت هم‌سفره", "Open HamSofre admin panel")}</span>
              </button>
            )}

            <button
              onClick={handleLogout}
              className="w-full py-3 border border-red-100 hover:bg-red-50 text-red-600 text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer mt-4"
            >
              <LogOut className="w-4 h-4" />
              <span>{t("خروج از حساب کاربری", "Sign out")}</span>
            </button>
          </div>

          {/* Saved Recipes Section */}
          <div className="lg:col-span-2 bg-white rounded-3xl p-6 border border-gray-100 shadow-lg space-y-6">
            <div className="flex items-center justify-between border-b border-gray-50 pb-4">
              <div className="space-y-0.5">
                <h3 className="font-extrabold text-base text-[#0c3732]">{t("دستورهای ذخیره شده", "Saved recipes")}</h3>
                <p className="text-[10px] text-gray-400">{t("لیست اختصاصی غذاهای مورد علاقه شما در هم‌سفره", "Your personal list of favorite HamSofre recipes")}</p>
              </div>
              <span className="bg-emerald-50 text-[#0c3732] text-xs font-black px-3 py-1 rounded-full">
                {t(
                  `${savedRecipes.filter((recipe) => recipe.image && !unavailableRecipeImageIds.has(recipe.id)).length} غذا`,
                  `${savedRecipes.filter((recipe) => recipe.image && !unavailableRecipeImageIds.has(recipe.id)).length} recipes`,
                )}
              </span>
            </div>

            {savedRecipes.filter((recipe) => recipe.image && !unavailableRecipeImageIds.has(recipe.id)).length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {savedRecipes.filter((recipe) => recipe.image && !unavailableRecipeImageIds.has(recipe.id)).map((recipe) => {
                  const displayRecipe = localizeRecipe(recipe, language);
                  return (
                  <div
                    key={recipe.id}
                    onClick={() => onSelectRecipe(recipe)}
                    className="flex gap-4 p-3 bg-gray-50 rounded-2xl hover:bg-emerald-50/40 border border-gray-100 hover:border-emerald-100 transition-all cursor-pointer group"
                  >
                    <img
                      src={recipe.image}
                      alt={displayRecipe.name}
                      className="w-20 h-20 object-cover rounded-xl bg-slate-100 shrink-0"
                      onError={() => onImageError(recipe.id)}
                    />
                    <div className="flex-1 flex flex-col justify-between min-w-0">
                      <div>
                        <h4 className="font-black text-xs text-gray-800 truncate group-hover:text-[#0c3732] transition-colors">
                          {displayRecipe.name}
                        </h4>
                        {language === "fa" && <p className="text-[9px] text-gray-400 font-mono truncate">{recipe.nameEn}</p>}
                      </div>
                      <div className="flex items-center justify-between mt-2">
                        <span className="text-[9px] bg-white text-gray-500 px-2 py-0.5 rounded-md border border-gray-100">
                          {displayRecipe.priceTierLabel}
                        </span>
                        <button
                          onClick={(e) => handleToggleSave(recipe.id, e)}
                          className="text-red-500 hover:text-red-700 p-1 bg-white hover:bg-red-50 rounded-lg shadow-xs"
                          title={t("حذف از ذخیره‌ها", "Remove from saved recipes")}
                        >
                          <Heart className="w-3.5 h-3.5 fill-current text-red-500" />
                        </button>
                      </div>
                    </div>
                  </div>
                  );
                })}
              </div>
            ) : (
              <div className="py-12 text-center text-gray-400 space-y-2 flex flex-col items-center justify-center">
                <Heart className="w-12 h-12 text-gray-200" />
                <p className="text-xs font-bold text-gray-500">{t("لیست غذاهای ذخیره شده شما خالی است.", "You don't have any saved recipes yet.")}</p>
                <p className="text-[10px] text-gray-400 max-w-xs">
                  {t("در صفحه خانه یا دستورها، با ضربه زدن بر روی هر غذا می‌توانید آن را به این بخش اختصاصی اضافه کنید!", "Select a recipe from Home or Recipes to add it to your saved list.")}
                </p>
              </div>
            )}
          </div>

        </div>
      )}

    </div>
  );
}
