import { Link } from "react-router-dom";
import { Logo } from "@/components/Logo";
import { Check } from "lucide-react";

export function AuthShell({ title, subtitle, bullets = [], children, testid }) {
  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-2" data-testid={testid}>
      <div className="hidden lg:flex bg-slate-900 text-white p-16 flex-col justify-between relative overflow-hidden">
        <div className="absolute inset-0 bg-grid-dark opacity-50"></div>
        <Link to="/" className="relative" data-testid="auth-shell-logo"><Logo theme="dark" /></Link>
        <div className="relative">
          <h2 className="font-display text-4xl xl:text-5xl font-black tracking-tighter leading-[1.05]">{title}</h2>
          <p className="text-slate-300 mt-4 max-w-md">{subtitle}</p>
          {bullets.length > 0 && (
            <ul className="mt-8 space-y-3">
              {bullets.map((b) => (
                <li key={b} className="flex items-start gap-3 text-sm text-slate-200">
                  <span className="mt-0.5 h-5 w-5 bg-blue-700 grid place-items-center shrink-0"><Check className="h-3.5 w-3.5 text-slate-900" strokeWidth={3} /></span>
                  {b}
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="relative text-xs font-mono uppercase tracking-wider text-slate-500">© ConcursoAprova 2026 · Conexão segura</div>
      </div>
      <div className="flex items-center justify-center p-6 sm:p-12 bg-white overflow-x-hidden">
        <div className="w-full max-w-sm">
          <Link to="/" className="lg:hidden inline-block mb-8"><Logo /></Link>
          {children}
        </div>
      </div>
    </div>
  );
}

export function FormError({ children, testid }) {
  if (!children) return null;
  return <div role="alert" className="bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 mt-6" data-testid={testid}>{children}</div>;
}

export const inputCls = "w-full px-4 py-3 border border-slate-300 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15 text-sm rounded-md";
export const labelCls = "text-xs font-mono uppercase tracking-wider text-slate-500 block mb-2";
