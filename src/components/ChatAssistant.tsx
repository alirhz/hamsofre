import { useState, useRef, useEffect, FormEvent } from "react";
import { MessageCircle, X, Send, UtensilsCrossed, Sparkles } from "lucide-react";
import { ChatItem } from "../types";

export default function ChatAssistant() {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<ChatItem[]>([
    {
      id: "init",
      role: "chef",
      text: "سلام دوست من! خوش آمدی به آشپزخانه هم‌سفره. 🌸 کاپشن پخت‌وپزت رو تن کن و هر سوالی داری از من بپرس! چه موادی تو یخچال داری که می‌خوای باهاش غذای خوشمزه بپزی؟",
      timestamp: new Date().toLocaleTimeString("fa-IR", { hour: "2-digit", minute: "2-digit" }),
    },
  ]);
  const [inputValue, setInputValue] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, isOpen]);

  const handleSend = async (e: FormEvent) => {
    e.preventDefault();
    if (!inputValue.trim()) return;

    const userMessage: ChatItem = {
      id: Math.random().toString(),
      role: "user",
      text: inputValue,
      timestamp: new Date().toLocaleTimeString("fa-IR", { hour: "2-digit", minute: "2-digit" }),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInputValue("");
    setIsLoading(true);

    try {
      const response = await fetch("/api/gemini/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: userMessage.text,
          history: messages.slice(1).map((m) => ({
            role: m.role === "user" ? "user" : "model",
            text: m.text,
          })),
        }),
      });

      if (!response.ok) {
        throw new Error("ببخشید، ارتباط با سرور قطع شده است.");
      }

      const data = await response.json();
      
      const chefMessage: ChatItem = {
        id: Math.random().toString(),
        role: "chef",
        text: data.reply,
        timestamp: new Date().toLocaleTimeString("fa-IR", { hour: "2-digit", minute: "2-digit" }),
      };

      setMessages((prev) => [...prev, chefMessage]);
    } catch (error: any) {
      const errorMessage: ChatItem = {
        id: Math.random().toString(),
        role: "chef",
        text: "ای واویلا! انگار دیگ سر رفته و ارتباط ما قطع شده. لطفاً دوباره دکمه ارسال رو بزنید تا من پاسخ بدم! 🍳",
        timestamp: new Date().toLocaleTimeString("fa-IR", { hour: "2-digit", minute: "2-digit" }),
      };
      setMessages((prev) => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <>
      {/* Floating Orange Chat Trigger Button with absolute alignment matching mockup */}
      <button
        id="chat-trigger-btn"
        onClick={() => setIsOpen(!isOpen)}
        className="fixed bottom-6 right-6 z-50 flex items-center justify-center w-14 h-14 bg-[#f25b1d] hover:bg-[#d64711] text-white rounded-full shadow-2xl transition-all duration-300 hover:scale-110 cursor-pointer focus:outline-hidden"
      >
        {isOpen ? <X className="w-6 h-6" /> : <MessageCircle className="w-7 h-7" />}
        <span className="absolute top-0 right-0 flex h-3.5 w-3.5">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
          <span className="relative inline-flex rounded-full h-3.5 w-3.5 bg-emerald-500"></span>
        </span>
      </button>

      {/* Floating Chat Panel overlay */}
      {isOpen && (
        <div
          id="chat-assistant-container"
          className="fixed bottom-24 right-5 z-50 w-80 sm:w-[380px] h-[500px] bg-white rounded-3xl shadow-2xl overflow-hidden border border-gray-100 flex flex-col animate-fade-in"
        >
          {/* Header */}
          <div className="bg-[#0c3732] p-4 text-white flex items-center justify-between">
            <div className="flex items-center space-x-2 space-x-reverse">
              <div className="w-10 h-10 bg-[#f25b1d] rounded-full flex items-center justify-center text-white border-2 border-white/20">
                <UtensilsCrossed className="w-5 h-5 scale-x-[-1]" />
              </div>
              <div>
                <div className="flex items-center space-x-1 space-x-reverse">
                  <h3 className="font-bold text-sm">سرآشپز هم‌سفره</h3>
                  <Sparkles className="w-3.5 h-3.5 text-yellow-300 fill-yellow-300 animate-pulse" />
                </div>
                <p className="text-[10px] text-emerald-100 font-medium">پستچی رازهای خوشمزگی</p>
              </div>
            </div>
            <button
              onClick={() => setIsOpen(false)}
              className="text-emerald-100 hover:text-white transition-colors duration-200"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Message Area */}
          <div className="flex-1 overflow-y-auto p-4 bg-gray-50 flex flex-col space-y-3">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col max-w-[80%] ${
                  msg.role === "user" ? "self-end items-end" : "self-start items-start"
                }`}
              >
                <div
                  className={`p-3.5 rounded-2xl text-xs leading-relaxed shadow-xs ${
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
              <div className="self-start flex flex-col items-start max-w-[80%]">
                <div className="bg-white text-gray-800 p-3 rounded-2xl rounded-tl-none border border-gray-100 shadow-xs flex items-center space-x-1.5 space-x-reverse">
                  <span className="text-xs text-gray-400">سرآشپز در حال نوشتن...</span>
                  <div className="flex space-x-1 space-x-reverse">
                    <span className="w-1.5 h-1.5 bg-emerald-700 rounded-full animate-bounce delay-100"></span>
                    <span className="w-1.5 h-1.5 bg-emerald-700 rounded-full animate-bounce delay-200"></span>
                    <span className="w-1.5 h-1.5 bg-emerald-700 rounded-full animate-bounce delay-300"></span>
                  </div>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Form Input Area */}
          <form onSubmit={handleSend} className="p-3 bg-white border-t border-gray-100 flex items-center space-x-2 space-x-reverse">
            <input
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder="مثلا: با مرغ، اسفناج و سیر چیا بپزم؟"
              className="flex-1 bg-gray-50 border border-gray-200 rounded-2xl px-4 py-2 text-xs focus:outline-hidden focus:border-[#0c3732] focus:bg-white transition-all duration-300"
              disabled={isLoading}
            />
            <button
              type="submit"
              disabled={isLoading || !inputValue.trim()}
              className="p-2.5 bg-[#0c3732] hover:bg-[#184c46] disabled:bg-gray-200 disabled:text-gray-400 text-white rounded-xl transition-all duration-300 flex items-center justify-center cursor-pointer"
            >
              <Send className="w-4 h-4 scale-x-[-1]" />
            </button>
          </form>
        </div>
      )}
    </>
  );
}
