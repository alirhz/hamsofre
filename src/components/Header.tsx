import { Home, Calendar, Search, Bot, type LucideIcon } from "lucide-react";
import { ActiveTab } from "../types";

interface HeaderProps {
  activeTab: ActiveTab;
  setActiveTab: (tab: ActiveTab) => void;
}

const NAV_ITEMS: { id: ActiveTab; label: string; icon: LucideIcon }[] = [
  { id: "home", label: "خانه", icon: Home },
  { id: "recipes", label: "دستورها", icon: Search },
  { id: "planner", label: "برنامه غذایی", icon: Calendar },
  { id: "ai", label: "دستیار هوشمند", icon: Bot },
];

export default function Header({ activeTab, setActiveTab }: HeaderProps) {
  return (
    <header className="sticky top-0 z-50 w-full bg-white border-b border-gray-100 shadow-xs">
      <div className="max-w-7xl mx-auto h-16 sm:h-20 px-3 sm:px-6 lg:px-8 flex items-center justify-between gap-2">

        {/* Brand Identity */}
        <div
          className="flex items-center space-x-2 sm:space-x-3 space-x-reverse cursor-pointer min-w-0"
          onClick={() => setActiveTab("home")}
        >
          <img
            src="/src/assets/images/hamsofre.png"
            alt="Logo"
            className="w-10 h-10 sm:w-14 sm:h-14 md:w-16 md:h-16 shrink-0"
          />
          <div className="min-w-0">
            <div className="flex items-baseline space-x-1 space-x-reverse">
              <h1 className="text-base sm:text-lg md:text-xl font-black text-[#0c3732] tracking-tight truncate">
                هم‌سفره
              </h1>
              <span className="hidden sm:inline text-xs font-medium text-gray-400 font-mono tracking-widest uppercase">
                HamSofre
              </span>
            </div>
            <p className="hidden sm:block text-[10px] text-gray-500 font-medium truncate">
              همراه آشپزی و برنامه غذایی شما
            </p>
          </div>
        </div>

        {/* Navigation Controls: icon-only on phones/tablets, icon+label from lg: up so 4 items never overflow */}
        <nav className="flex items-center gap-1 lg:gap-2 shrink-0">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setActiveTab(id)}
              title={label}
              aria-label={label}
              aria-current={activeTab === id ? "page" : undefined}
              className={`flex items-center gap-2 px-2.5 py-2 lg:px-5 lg:py-2.5 rounded-xl lg:rounded-2xl text-sm font-bold transition-all duration-300 shadow-xs cursor-pointer ${
                activeTab === id
                  ? "bg-[#f25b1d] text-white hover:bg-[#d64711]"
                  : "text-gray-600 hover:bg-gray-50 hover:text-gray-900"
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="hidden lg:inline whitespace-nowrap">{label}</span>
            </button>
          ))}
        </nav>

      </div>
    </header>
  );
}
