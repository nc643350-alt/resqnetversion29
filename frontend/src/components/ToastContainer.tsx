import React from 'react';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { useResqnet } from '../context/ResqnetContext';

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useResqnet();

  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-4 right-4 z-[9999] flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0">
      {toasts.map((t) => {
        const styles = {
          success: 'bg-white border-l-4 border-[#16A34A] text-slate-900',
          warning: 'bg-white border-l-4 border-[#F59E0B] text-slate-900',
          error: 'bg-white border-l-4 border-[#DC2626] text-slate-900',
          info: 'bg-white border-l-4 border-[#2563EB] text-slate-900',
        }[t.type];

        const Icon = {
          success: <CheckCircle2 className="w-5 h-5 text-[#16A34A] shrink-0" />,
          warning: <AlertTriangle className="w-5 h-5 text-[#F59E0B] shrink-0" />,
          error: <XCircle className="w-5 h-5 text-[#DC2626] shrink-0" />,
          info: <Info className="w-5 h-5 text-[#2563EB] shrink-0" />,
        }[t.type];

        return (
          <div
            key={t.id}
            className={`${styles} pointer-events-auto rounded-lg shadow-lg border border-slate-200 p-3.5 flex items-start gap-3 transition-all`}
          >
            {Icon}
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold">{t.title}</p>
              {t.detail && <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">{t.detail}</p>}
            </div>
            <button
              onClick={() => dismissToast(t.id)}
              className="text-slate-400 hover:text-slate-600 p-0.5"
              aria-label="Dismiss notification"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
