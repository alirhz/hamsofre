import { useState, useRef, useEffect, FormEvent } from "react";
import { Bot, Send, Sparkles, RotateCcw, UtensilsCrossed } from "lucide-react";
import { ChatItem } from "../types";

const SUGGESTED_PROMPTS = [
  "امروز با مرغ و برنج چی بپزم؟",
  "یک دسر ساده و سریع پیشنهاد بده",
  "جایگزین زعفران توی دستور پخت چیه؟",
  "یک غذای گیاهی برای مهمونی می‌خوام",
];

const buildInitialMessage = (): ChatItem => ({
  id: "init",
  role: "chef",
  text: "سلام! من سرآشپز هوشمند هم‌سفره‌ام 👨‍🍳 هر سوالی درباره آشپزی، جایگزین مواد اولیه یا ایده برای وعده بعدی داری، همین‌جا بپرس تا با هم به یک نتیجه خوشمزه برسیم.",
  timestamp: new Date().toLocaleTimeString("fa-IR", { hour: "2-digit", minute: "2-digit" }),
});

export default function AIAssistantPage() {
  const [messages, setMessages] = useState<ChatItem[]>([buildInitialMessage()]);
  const [inputValue, setInputValue] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const endpoint = "https://models.github.ai/inference";
  const model = "openai/gpt-4o";

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

const sendMessage = async (rawText: string) => {
  const trimmed = rawText.trim();
  if (!trimmed || isLoading) return;

  const userMessage: ChatItem = {
    id: Math.random().toString(),
    role: "user",
    text: trimmed,
    timestamp: new Date().toLocaleTimeString("fa-IR", {
      hour: "2-digit",
      minute: "2-digit",
    }),
  };

  const historyPayload = messages
    .slice(1)
    .map((m) => ({
      role: m.role === "user" ? "user" : "assistant",
      content: m.text,
    }));

  setMessages((prev) => [...prev, userMessage]);
  setInputValue("");
  setIsLoading(true);

  try {
    const response = await fetch("chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
body: JSON.stringify({
  messages: [
    ...historyPayload,
    {
      role: "user",
      content: trimmed,
    },
  ],
}),
    });

    if (!response.ok) {
      throw new Error("Request failed");
    }

    const data = await response.json();

    const chefMessage: ChatItem = {
      id: Math.random().toString(),
      role: "chef",
      text:
        data.reply ||
        "ببخشید، پاسخی دریافت نشد. لطفاً دوباره تلاش کن.",
      timestamp: new Date().toLocaleTimeString("fa-IR", {
        hour: "2-digit",
        minute: "2-digit",
      }),
    };

    setMessages((prev) => [...prev, chefMessage]);
  } catch (err) {
    const errorMessage: ChatItem = {
      id: Math.random().toString(),
      role: "chef",
      text: "ارتباط با سرور قطع شد. لطفاً دوباره تلاش کن! 🍳",
      timestamp: new Date().toLocaleTimeString("fa-IR", {
        hour: "2-digit",
        minute: "2-digit",
      }),
    };

    setMessages((prev) => [...prev, errorMessage]);
  } finally {
    setIsLoading(false);
  }
};

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    sendMessage(inputValue);
  };

  const handleReset = () => {
    setMessages([buildInitialMessage()]);
    setInputValue("");
  };

  const showSuggestions = messages.length === 1 && !isLoading;

  return (
    <div id="ai-assistant-page" className="max-w-4xl mx-auto py-8 sm:py-10 px-4 sm:px-6 lg:px-8 space-y-6 sm:space-y-8 animate-fade-in">

      {/* Page header, matching the style of the other tab pages */}
      <div className="text-center space-y-3">
        <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-emerald-50 text-[#0c3732] border border-emerald-100 shadow-xs mb-1">
          <Bot className="w-6 h-6" />
        </div>
        <h2 className="text-2xl sm:text-3xl font-black text-[#0c3732] tracking-tight">گفتگو با سرآشپز هوشمند</h2>
        <p className="text-xs text-gray-500 max-w-xl mx-auto leading-relaxed px-2">
          هر سوالی درباره آشپزی، جایگزین مواد اولیه یا ایده غذای بعدی داری بپرس؛ سرآشپز هوش مصنوعی هم‌سفره همین‌جا کنارته.
        </p>
      </div>

      {/* Chat card */}
      <div className="bg-white rounded-3xl border border-gray-100 shadow-sm flex flex-col h-[65vh] min-h-[420px] max-h-[720px] overflow-hidden">

        {/* Card header bar */}
        <div className="bg-[#0c3732] px-4 sm:px-5 py-3 sm:py-4 flex items-center justify-between shrink-0">
          <div className="flex items-center space-x-2.5 space-x-reverse min-w-0">
            <div className="w-9 h-9 sm:w-10 sm:h-10 bg-[#f25b1d] rounded-full flex items-center justify-center text-white border-2 border-white/20 shrink-0">
              <UtensilsCrossed className="w-4 h-4 sm:w-5 sm:h-5 scale-x-[-1]" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center space-x-1 space-x-reverse">
                <h3 className="font-bold text-xs sm:text-sm text-white truncate">سرآشپز هم‌سفره</h3>
                <Sparkles className="w-3.5 h-3.5 text-yellow-300 fill-yellow-300 shrink-0" />
              </div>
              <p className="text-[10px] text-emerald-100/80 font-medium truncate">همیشه آنلاین برای کمک به شما</p>
            </div>
          </div>
          <button
            onClick={handleReset}
            title="شروع گفتگوی تازه"
            aria-label="شروع گفتگوی تازه"
            className="text-emerald-100 hover:text-white transition-colors duration-200 p-1.5 shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 bg-gray-50 flex flex-col space-y-3 sm:space-y-4">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col max-w-[85%] sm:max-w-[75%] ${
                msg.role === "user" ? "self-end items-end" : "self-start items-start"
              }`}
            >
              <div
                className={`px-4 py-3 rounded-2xl text-xs sm:text-sm leading-relaxed shadow-xs ${
                  msg.role === "user"
                    ? "bg-[#f25b1d] text-white rounded-tr-none"
                    : "bg-white text-gray-800 border border-gray-100 rounded-tl-none font-medium"
                }`}
              >
                {msg.text}
              </div>
              <span className="text-[9px] text-gray-400 mt-1 px-1">{msg.timestamp}</span>
            </div>
          ))}

          {isLoading && (
            <div className="self-start flex flex-col items-start max-w-[85%] sm:max-w-[75%]">
              <div className="bg-white text-gray-800 px-4 py-3 rounded-2xl rounded-tl-none border border-gray-100 shadow-xs flex items-center space-x-1.5 space-x-reverse">
                <span className="text-xs text-gray-400">سرآشپز در حال نوشتن...</span>
                <div className="flex space-x-1 space-x-reverse">
                  <span className="w-1.5 h-1.5 bg-emerald-700 rounded-full animate-bounce delay-100"></span>
                  <span className="w-1.5 h-1.5 bg-emerald-700 rounded-full animate-bounce delay-200"></span>
                  <span className="w-1.5 h-1.5 bg-emerald-700 rounded-full animate-bounce delay-300"></span>
                </div>
              </div>
            </div>
          )}

          {/* Suggested prompts, shown only before the conversation starts */}
          {showSuggestions && (
            <div className="self-stretch w-full pt-2 space-y-2">
              <p className="text-[10px] text-gray-400 font-bold px-1">پیشنهادهایی برای شروع گفتگو:</p>
              <div className="flex flex-wrap gap-2">
                {SUGGESTED_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    onClick={() => sendMessage(prompt)}
                    className="text-[11px] sm:text-xs font-bold px-3 py-2 bg-white hover:bg-emerald-50 border border-gray-200 hover:border-emerald-200 text-gray-700 hover:text-[#0c3732] rounded-xl transition-all cursor-pointer text-right"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Input */}
        <form onSubmit={handleSubmit} className="p-3 sm:p-4 bg-white border-t border-gray-100 flex items-center gap-2 shrink-0">
          <input
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            placeholder="سوالتو بپرس... مثلاً: با بادمجون و گوجه چی بپزم؟"
            disabled={isLoading}
            className="flex-1 min-w-0 bg-gray-50 border border-gray-200 rounded-2xl px-4 py-2.5 sm:py-3 text-xs sm:text-sm focus:outline-hidden focus:border-[#0c3732] focus:bg-white transition-all duration-300 disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={isLoading || !inputValue.trim()}
            className="p-3 bg-[#0c3732] hover:bg-[#184c46] disabled:bg-gray-200 disabled:text-gray-400 text-white rounded-xl transition-all duration-300 flex items-center justify-center cursor-pointer shrink-0"
          >
            <Send className="w-4 h-4 scale-x-[-1]" />
          </button>
        </form>
      </div>
    </div>
  );
}
