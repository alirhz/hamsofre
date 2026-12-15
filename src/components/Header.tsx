import { useState } from "react";
import { Home, Calendar, Search, Camera, User, Settings, Menu, X } from "lucide-react";
import HamsofreLogo from "./HamsofreLogo";
import { useLanguage } from "../i18n";

interface HeaderProps {
  activeTab: "home" | "recipes" | "planner" | "vision" | "account" | "admin";
  setActiveTab: (tab: "home" | "recipes" | "planner" | "vision" | "account" | "admin") => void;
  currentUser: any;
}

export default function Header({ activeTab, setActiveTab, currentUser }: HeaderProps) {
  const [isOpen, setIsOpen] = useState(false);
  const { language, setLanguage, t } = useLanguage();

  const handleTabClick = (tab: "home" | "recipes" | "planner" | "vision" | "account" | "admin") => {
    setActiveTab(tab);
    setIsOpen(false);
  };

  return (
    <header className="sticky top-0 z-50 w-full bg-white border-b-2 border-[#0c3732] shadow-md select-none">
      {/* Segmented Brand Top Accent Bar */}
      <div className="w-full h-1.5 flex">
        <div className="flex-1 bg-[#f25b1d]"></div>
        <div className="flex-1 bg-[#789c44]"></div>
        <div className="flex-1 bg-white"></div>
        <div className="flex-1 bg-[#0c3732]"></div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex items-center justify-between gap-4">
        
        {/* Left Brand Identity Section */}
        <div 
          className="flex items-center space-x-3 space-x-reverse cursor-pointer group" 
          onClick={() => handleTabClick("home")}
        >
          {/* Custom official Hamsofre SVG logo */}
          <div className="relative transform group-hover:scale-105 transition-all duration-300">
            <HamsofreLogo className="w-12 h-12" />
          </div>
          <div className={language === "fa" ? "text-right" : "text-left"}>
            <div className="flex items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-black text-[#0c3732] tracking-tight group-hover:text-[#f25b1d] transition-colors duration-300">
                {t("هم‌سفره", "HamSofre")}
              </h1>
              <span className="text-[10px] sm:text-xs font-black text-[#f25b1d] font-mono tracking-wider uppercase bg-[#f25b1d]/10 px-2 py-0.5 rounded-md">
                HamSofre
              </span>
            </div>
            <p className="text-[10px] text-[#789c44] font-bold mt-0.5 hidden sm:block">
              {t("سامانه هوشمند آشپزی و برنامه‌ریزی غذایی ایرانی", "Smart cooking and meal planning")}
            </p>
          </div>
        </div>

        {/* Desktop Navigation Controls (Only visible on lg and larger for perfect tablet support) */}
        <nav className="hidden lg:flex items-center gap-1.5 md:gap-2.5 bg-gray-50/80 p-1.5 rounded-2xl border border-gray-100">
          
          {/* خانه (Home) */}
          <button
            onClick={() => handleTabClick("home")}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-black transition-all cursor-pointer ${
              activeTab === "home"
                ? "bg-[#0c3732] text-white shadow-sm border border-[#0c3732]"
                : "text-gray-600 hover:bg-white hover:text-[#0c3732] border border-transparent"
            }`}
          >
            <Home className="w-4 h-4" />
            <span>{t("خانه", "Home")}</span>
          </button>

          {/* دستورها (Recipes) */}
          <button
            onClick={() => handleTabClick("recipes")}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-black transition-all cursor-pointer ${
              activeTab === "recipes"
                ? "bg-[#0c3732] text-white shadow-sm border border-[#0c3732]"
                : "text-gray-600 hover:bg-white hover:text-[#0c3732] border border-transparent"
            }`}
          >
            <Search className="w-4 h-4" />
            <span>{t("جستجو و دستورها", "Recipes")}</span>
          </button>

          {/* اسکنر هوشمند (AI Vision Scanner) */}
          <button
            onClick={() => handleTabClick("vision")}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-black transition-all cursor-pointer ${
              activeTab === "vision"
                ? "bg-[#f25b1d] text-white shadow-sm border border-[#f25b1d]"
                : "text-[#f25b1d] bg-[#f25b1d]/5 hover:bg-[#f25b1d]/10 hover:text-[#d64711] border border-transparent"
            }`}
          >
            <Camera className="w-4 h-4" />
            <span>{t("اسکنر هوشمند 📸", "AI Scanner 📸")}</span>
          </button>

          {/* برنامه غذایی (Meal Plan) */}
          <button
            onClick={() => handleTabClick("planner")}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-black transition-all cursor-pointer ${
              activeTab === "planner"
                ? "bg-[#789c44] text-white shadow-sm border border-[#789c44]"
                : "text-[#789c44] bg-[#789c44]/5 hover:bg-[#789c44]/10 hover:text-[#517522] border border-transparent"
            }`}
          >
            <Calendar className="w-4 h-4" />
            <span>{t("برنامه هفتگی", "Meal Planner")}</span>
          </button>

          {/* حساب کاربری (Account management) */}
          <button
            onClick={() => handleTabClick("account")}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-black transition-all cursor-pointer ${
              activeTab === "account"
                ? "bg-[#0c3732] text-white shadow-sm border border-[#0c3732]"
                : "text-gray-600 hover:bg-white hover:text-[#0c3732] border border-transparent"
            }`}
          >
            <User className="w-4 h-4" />
            <span>{currentUser ? currentUser.name.split(" ")[0] : t("ورود / عضویت", "Sign in")}</span>
          </button>

          {/* پنل مدیریت (Admin Panel) - Shown only for logged-in admin */}
          {currentUser?.role === "admin" && (
            <button
              onClick={() => handleTabClick("admin")}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-black transition-all cursor-pointer ${
                activeTab === "admin"
                  ? "bg-amber-600 text-white shadow-sm border border-amber-600"
                  : "text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200"
              }`}
            >
              <Settings className="w-4 h-4" />
              <span>{t("مدیریت", "Admin")}</span>
            </button>
          )}

        </nav>

        {/* Mobile/Tablet Menu Button (Visible on screens smaller than lg) */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setLanguage(language === "en" ? "fa" : "en")}
            className="px-3 py-2 rounded-xl text-xs font-black text-[#0c3732] bg-gray-50 border border-gray-200 hover:bg-gray-100 transition-colors cursor-pointer"
            aria-label={language === "en" ? "Switch language to Persian" : "تغییر زبان به انگلیسی"}
          >
            {language === "en" ? "فارسی" : "English"}
          </button>
          <button
            onClick={() => setIsOpen(true)}
            className="lg:hidden p-2.5 rounded-xl text-gray-700 bg-gray-50 border border-gray-100 hover:text-[#0c3732] hover:bg-gray-100 transition-all focus:outline-none cursor-pointer"
            aria-label={t("منوی ناوبری", "Navigation menu")}
          >
            <Menu className="w-6 h-6" />
          </button>
        </div>

      </div>

      {/* Sideways sliding Navigation Drawer overlay */}
      {isOpen && (
        <div 
          className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 transition-opacity duration-300"
          onClick={() => setIsOpen(false)}
        />
      )}

      {/* Sideways Navigation Drawer */}
      <div 
        className={`fixed top-0 ${language === "fa" ? "right-0" : "left-0"} h-full w-80 max-w-[85vw] bg-white z-50 shadow-2xl transition-transform duration-300 ease-out flex flex-col ${
          isOpen ? "translate-x-0" : language === "fa" ? "translate-x-full" : "-translate-x-full"
        }`}
        dir={language === "fa" ? "rtl" : "ltr"}
      >
        {/* Drawer Header Accent bar */}
        <div className="w-full h-1 flex">
          <div className="flex-1 bg-[#f25b1d]"></div>
          <div className="flex-1 bg-[#789c44]"></div>
          <div className="flex-1 bg-[#0c3732]"></div>
        </div>

        {/* Drawer Header with Close & Brand */}
        <div className="p-5 border-b border-gray-100 flex items-center justify-between bg-gray-50/50">
          <div className="flex items-center gap-2">
            <HamsofreLogo className="w-9 h-9" />
            <div>
              <h2 className="text-lg font-black text-[#0c3732]">{t("هم‌سفره", "HamSofre")}</h2>
              <span className="text-[9px] font-bold text-[#f25b1d] font-mono tracking-wider block -mt-1">HAMSOFRE</span>
            </div>
          </div>
          <button
            onClick={() => setIsOpen(false)}
            className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-100 hover:text-[#0c3732] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Drawer Navigation Content Links */}
        <nav className="flex-1 p-5 space-y-2.5 overflow-y-auto">
          {/* خانه (Home) */}
          <button
            onClick={() => handleTabClick("home")}
            className={`w-full flex items-center justify-between px-4 py-3.5 rounded-2xl text-xs font-black transition-all cursor-pointer ${
              activeTab === "home"
                ? "bg-[#0c3732] text-white shadow-md border border-[#0c3732]"
                : "text-gray-600 hover:bg-gray-50 hover:text-[#0c3732]"
            }`}
          >
            <span className="flex items-center gap-2.5">
              <Home className="w-4 h-4" />
              <span>{t("صفحه اصلی (خانه)", "Home")}</span>
            </span>
            <span className="text-[9px] text-gray-400 font-normal">Home</span>
          </button>

          {/* دستورها (Recipes) */}
          <button
            onClick={() => handleTabClick("recipes")}
            className={`w-full flex items-center justify-between px-4 py-3.5 rounded-2xl text-xs font-black transition-all cursor-pointer ${
              activeTab === "recipes"
                ? "bg-[#0c3732] text-white shadow-md border border-[#0c3732]"
                : "text-gray-600 hover:bg-gray-50 hover:text-[#0c3732]"
            }`}
          >
            <span className="flex items-center gap-2.5">
              <Search className="w-4 h-4" />
              <span>{t("جستجو و دستورها", "Recipes")}</span>
            </span>
            <span className="text-[9px] text-gray-400 font-normal">Recipes</span>
          </button>

          {/* اسکنر هوشمند (AI Vision Scanner) */}
          <button
            onClick={() => handleTabClick("vision")}
            className={`w-full flex items-center justify-between px-4 py-3.5 rounded-2xl text-xs font-black transition-all cursor-pointer ${
              activeTab === "vision"
                ? "bg-[#f25b1d] text-white shadow-md border border-[#f25b1d]"
                : "text-[#f25b1d] bg-[#f25b1d]/5 hover:bg-[#f25b1d]/10"
            }`}
          >
            <span className="flex items-center gap-2.5">
              <Camera className="w-4 h-4" />
              <span>{t("اسکنر هوشمند دوربین 📸", "AI Scanner 📸")}</span>
            </span>
            <span className="text-[9px] text-gray-400 font-normal">AI Scanner</span>
          </button>

          {/* برنامه غذایی (Meal Plan) */}
          <button
            onClick={() => handleTabClick("planner")}
            className={`w-full flex items-center justify-between px-4 py-3.5 rounded-2xl text-xs font-black transition-all cursor-pointer ${
              activeTab === "planner"
                ? "bg-[#789c44] text-white shadow-md border border-[#789c44]"
                : "text-[#789c44] bg-[#789c44]/5 hover:bg-[#789c44]/10"
            }`}
          >
            <span className="flex items-center gap-2.5">
              <Calendar className="w-4 h-4" />
              <span>{t("برنامه هفتگی هوشمند", "Weekly Planner")}</span>
            </span>
            <span className="text-[9px] text-gray-400 font-normal">Planner</span>
          </button>

          {/* حساب کاربری (Account management) */}
          <button
            onClick={() => handleTabClick("account")}
            className={`w-full flex items-center justify-between px-4 py-3.5 rounded-2xl text-xs font-black transition-all cursor-pointer ${
              activeTab === "account"
                ? "bg-[#0c3732] text-white shadow-md border border-[#0c3732]"
                : "text-gray-600 hover:bg-gray-50 hover:text-[#0c3732]"
            }`}
          >
            <span className="flex items-center gap-2.5">
              <User className="w-4 h-4" />
              <span>{currentUser ? currentUser.name : t("ورود / عضویت در سامانه", "Sign in / Register")}</span>
            </span>
            <span className="text-[9px] text-gray-400 font-normal">Account</span>
          </button>

          {/* پنل مدیریت (Admin Panel) - Shown only for logged-in admin */}
          {currentUser?.role === "admin" && (
            <button
              onClick={() => handleTabClick("admin")}
              className={`w-full flex items-center justify-between px-4 py-3.5 rounded-2xl text-xs font-black transition-all cursor-pointer ${
                activeTab === "admin"
                  ? "bg-amber-600 text-white shadow-md border border-amber-600"
                  : "text-amber-700 bg-amber-50 hover:bg-amber-100"
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Settings className="w-4 h-4" />
                <span>{t("پنل مدیریت سیستم", "Admin Panel")}</span>
              </span>
              <span className="text-[9px] text-gray-400 font-normal">Admin</span>
            </button>
          )}
        </nav>

        {/* Drawer Footer info */}
        <div className="p-5 border-t border-gray-100 text-center bg-gray-50/30">
          <p className="text-[10px] text-gray-400 font-bold">{t("هم‌سفره - دستیار آشپزی ایرانی", "HamSofre - Persian Cooking Assistant")}</p>
          <p className="text-[9px] text-gray-300 font-mono mt-0.5">v1.2.0 • AI-Powered</p>
        </div>
      </div>
    </header>
  );
}
