import { useState } from "react";
import { Link, useSearchParams, useNavigate } from "react-router-dom";
import { api, formatApiError } from "@/lib/api";
import { Loader2, ShieldCheck, CheckCircle2, ArrowRight } from "lucide-react";

export default function ResetPasswordPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const token = params.get("token") || "";
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    if (password !== confirm) { setError("As senhas não conferem"); return; }
    if (password.length < 6) { setError("A senha deve ter no mínimo 6 caracteres"); return; }
    if (!token) { setError("Token inválido. Solicite um novo link de recuperação."); return; }
    setLoading(true);
    try {
      await api.post("/auth/reset-password", { token, new_password: password });
      setDone(true);
      setTimeout(() => navigate("/login"), 3000);
    } catch (err) {
      setError(formatApiError(err.response?.data?.detail) || err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-2" data-testid="reset-password-page">
      <div className="hidden lg:flex bg-slate-900 text-white p-16 flex-col justify-between relative overflow-hidden">
        <div className="absolute inset-0 bg-grid-dark opacity-50"></div>
        <Link to="/" className="relative flex items-center gap-2">
          <div className="h-10 w-10 bg-amber-400 grid place-items-center"><ShieldCheck className="h-6 w-6 text-slate-900" /></div>
          <span className="font-display font-black text-xl">ConcursoAprova</span>
        </Link>
        <div className="relative">
          <h2 className="font-display text-4xl font-black tracking-tighter">Crie uma nova senha.</h2>
          <p className="text-slate-300 mt-4 max-w-sm">Escolha uma senha forte para proteger sua conta. Use letras, números e pelo menos 6 caracteres.</p>
        </div>
        <div className="relative text-xs font-mono uppercase tracking-wider text-slate-500">© ConcursoAprova 2026</div>
      </div>
      <div className="flex items-center justify-center p-6 sm:p-12 bg-white">
        <div className="w-full max-w-sm">
          {done ? (
            <div data-testid="reset-success">
              <div className="h-12 w-12 bg-emerald-500 grid place-items-center mb-4"><CheckCircle2 className="h-6 w-6 text-white" /></div>
              <h1 className="font-display text-3xl font-black tracking-tighter text-slate-900">Senha redefinida!</h1>
              <p className="text-slate-600 mt-3">Sua nova senha foi salva com sucesso. Você será redirecionado para o login...</p>
              <Link to="/login" className="inline-flex items-center gap-2 bg-slate-900 hover:bg-black text-white font-bold px-6 py-3 mt-6 transition-colors" data-testid="reset-go-login">Entrar agora <ArrowRight className="h-4 w-4" /></Link>
            </div>
          ) : (
            <form onSubmit={submit} data-testid="reset-form">
              <div className="text-xs font-mono uppercase tracking-[0.2em] text-slate-500 mb-2">Nova senha</div>
              <h1 className="font-display text-3xl font-black tracking-tighter text-slate-900">Redefinir senha</h1>

              {error && <div className="bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 mt-6" data-testid="reset-error">{error}</div>}

              <div className="mt-6 space-y-4">
                <div>
                  <label htmlFor="new-password" className="text-xs font-mono uppercase tracking-wider text-slate-500 block mb-2">Nova senha (mín. 6)</label>
                  <input id="new-password" type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} className="w-full px-4 py-3 border border-slate-300 focus:border-slate-900 focus:outline-none text-sm" data-testid="reset-password-input" />
                </div>
                <div>
                  <label htmlFor="confirm-password" className="text-xs font-mono uppercase tracking-wider text-slate-500 block mb-2">Confirmar nova senha</label>
                  <input id="confirm-password" type="password" required minLength={6} value={confirm} onChange={(e) => setConfirm(e.target.value)} className="w-full px-4 py-3 border border-slate-300 focus:border-slate-900 focus:outline-none text-sm" data-testid="reset-confirm-input" />
                </div>
              </div>

              <button type="submit" disabled={loading} className="w-full bg-amber-400 hover:bg-amber-500 disabled:opacity-60 text-slate-900 font-bold py-4 mt-6 transition-colors flex items-center justify-center gap-2" data-testid="reset-submit">
                {loading ? <><Loader2 className="h-4 w-4 animate-spin" /> Salvando...</> : "Salvar nova senha"}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
