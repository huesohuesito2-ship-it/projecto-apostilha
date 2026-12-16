import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { inputCls, labelCls } from "./AuthShell";

export function passwordScore(pw) {
  let s = 0;
  if (pw.length >= 8) s++;
  if (pw.length >= 12) s++;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) s++;
  if (/\d/.test(pw)) s++;
  if (/[^A-Za-z0-9]/.test(pw)) s++;
  return Math.min(s, 4);
}

const LEVELS = [
  { label: "Muito fraca", cls: "bg-red-500" },
  { label: "Fraca", cls: "bg-orange-500" },
  { label: "Razoável", cls: "bg-amber-400" },
  { label: "Forte", cls: "bg-emerald-500" },
  { label: "Excelente", cls: "bg-emerald-600" },
];

export function PasswordField({ id, label, value, onChange, testid, showStrength = false, autoComplete = "new-password", minLength = 8 }) {
  const [show, setShow] = useState(false);
  const score = passwordScore(value);
  return (
    <div>
      <label htmlFor={id} className={labelCls}>{label}</label>
      <div className="relative">
        <input
          id={id} type={show ? "text" : "password"} required minLength={minLength} maxLength={128}
          value={value} onChange={(e) => onChange(e.target.value)}
          autoComplete={autoComplete} className={`${inputCls} pr-12`} data-testid={testid}
        />
        <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? "Ocultar senha" : "Mostrar senha"}
          className="absolute right-0 top-0 h-full px-4 text-slate-400 hover:text-slate-900" data-testid={`${testid}-toggle`}>
          {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
      {showStrength && value && (
        <div className="mt-2" data-testid={`${testid}-strength`}>
          <div className="flex gap-1">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className={`h-1 flex-1 ${i < score ? LEVELS[score].cls : "bg-slate-200"}`} />
            ))}
          </div>
          <div className="text-xs text-slate-500 mt-1">Força da senha: <span className="font-bold text-slate-700">{LEVELS[score].label}</span></div>
        </div>
      )}
    </div>
  );
}
