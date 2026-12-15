import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from "lucide-react";
import { useLanguage } from "../i18n";

export type NotificationType = "error" | "warning" | "success" | "info";

export interface NotificationItem {
  id: string;
  type: NotificationType;
  title?: string;
  message: string;
}

export type NotifyFn = (message: string, type?: NotificationType, title?: string) => void;

interface NotificationCenterProps {
  notifications: NotificationItem[];
  onDismiss: (id: string) => void;
}

export default function NotificationCenter({ notifications, onDismiss }: NotificationCenterProps) {
  const { language, t } = useLanguage();
  if (notifications.length === 0) return null;

  return (
    <div
      className="fixed top-20 left-4 right-4 sm:right-auto sm:left-6 sm:w-[400px] z-[100] flex flex-col gap-3 pointer-events-none"
      dir={language === "fa" ? "rtl" : "ltr"}
      aria-live="assertive"
    >
      {notifications.map((item) => {
        const styles =
          item.type === "error"
            ? {
                wrapper: "bg-red-50/95 border-red-300 text-red-950 shadow-red-900/10",
                iconBg: "bg-red-100 text-red-600",
                title: item.title || t("خطا", "Error"),
                Icon: AlertCircle,
              }
            : item.type === "warning"
            ? {
                wrapper: "bg-amber-50/95 border-amber-300 text-amber-950 shadow-amber-900/10",
                iconBg: "bg-amber-100 text-amber-600",
                title: item.title || t("هشدار", "Warning"),
                Icon: AlertTriangle,
              }
            : item.type === "success"
            ? {
                wrapper: "bg-emerald-50/95 border-emerald-300 text-emerald-950 shadow-emerald-900/10",
                iconBg: "bg-emerald-100 text-emerald-700",
                title: item.title || t("انجام شد", "Done"),
                Icon: CheckCircle2,
              }
            : {
                wrapper: "bg-slate-50/95 border-slate-300 text-slate-900 shadow-slate-900/10",
                iconBg: "bg-slate-200 text-slate-700",
                title: item.title || t("اطلاع‌رسانی", "Notice"),
                Icon: Info,
              };

        const Icon = styles.Icon;

        return (
          <div
            key={item.id}
            role={item.type === "error" || item.type === "warning" ? "alert" : "status"}
            className={`pointer-events-auto backdrop-blur-md border rounded-2xl p-4 shadow-xl flex items-start gap-3 animate-fade-in transition-all ${styles.wrapper}`}
          >
            <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${styles.iconBg}`}>
              <Icon className="w-5 h-5" />
            </div>

            <div className={`flex-1 min-w-0 ${language === "fa" ? "text-right" : "text-left"} space-y-0.5`}>
              <div className="text-xs font-black persian-prose">{styles.title}</div>
              <p className="text-xs font-medium leading-6 persian-prose break-words">{item.message}</p>
            </div>

            <button
              type="button"
              onClick={() => onDismiss(item.id)}
              aria-label={t("بستن اعلان", "Dismiss notification")}
              className="p-1 rounded-lg opacity-60 hover:opacity-100 hover:bg-black/5 transition-all shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
