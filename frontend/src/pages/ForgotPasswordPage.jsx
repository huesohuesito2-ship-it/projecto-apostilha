import { useState } from "react";
import { Link } from "react-router-dom";
import { api, formatApiError } from "@/lib/api";
import { Loader2, ShieldCheck, ArrowLeft, CheckCircle2 } from "lucide-react";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      await api.post("/auth/forgot-password", { email });
      setDone(true);
    } catch (err) {
      setError(formatApiError(err.response?.data?.detail) || err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-2" data-testid="forgot-password-page">
      <div className="hidden lg:flex bg-slate-900 text-white p-16 flex-col justify-between relative overflow-hidden">
        <div className="absolute inset-0 bg-grid-dark opacity-50"></div>
        <Link to="/" className="relative flex items-center gap-2">
          <div className="h-10 w-10 bg-amber-400 grid place-items-center"><ShieldCheck className="h-6 w-6 text-slate-900" /></div>
          <span className="font-display font-black text-xl">ConcursoAprova</span>
        </Link>
        <div className="relative">
          <h2 className="font-display text-4xl font-black tracking-tighter">Esqueceu sua senha?</h2>
          <p className="text-slate-300 mt-4 max-w-sm">Sem problemas. Vamos enviar um link seguro pra você criar uma nova senha em segundos.</p>
        </div>
        <div className="relative text-xs font-mono uppercase tracking-wider text-slate-500">© ConcursoAprova 2026</div>
      </div>
      <div className="flex items-center justify-center p-6 sm:p-12 bg-white">
        <div className="w-full max-w-sm">
          <Link to="/login" className="text-sm text-slate-500 hover:text-slate-900 inline-flex items-center gap-1 mb-6" data-testid="back-to-login"><ArrowLeft className="h-4 w-4" /> Voltar ao login</Link>

          {done ? (
            <div data-testid="forgot-success">
              <div className="h-12 w-12 bg-emerald-500 grid place-items-center mb-4"><CheckCircle2 className="h-6 w-6 text-white" /></div>
              <h1 className="font-display text-3xl font-black tracking-tighter text-slate-900">E-mail enviado!</h1>
              <p className="text-slate-600 mt-3">Se o e-mail informado estiver cadastrado, em alguns segundos você receberá um link para criar uma nova senha. O link expira em 1 hora.</p>
              <p className="text-sm text-slate-500 mt-4">Não esqueça de checar a caixa de spam.</p>
            </div>
          ) : (
            <form onSubmit={submit} data-testid="forgot-form">
              <div className="text-xs font-mono uppercase tracking-[0.2em] text-slate-500 mb-2">Recuperação de acesso</div>
              <h1 className="font-display text-3xl font-black tracking-tighter text-slate-900">Esqueci minha senha</h1>
              <p className="text-slate-600 mt-2 text-sm">Informe seu e-mail cadastrado e enviaremos um link para criar uma nova senha.</p>

              {error && <div className="bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 mt-6" data-testid="forgot-error">{error}</div>}

              <div className="mt-6">
                <label htmlFor="forgot-email" className="text-xs font-mono uppercase tracking-wider text-slate-500 block mb-2">E-mail</label>
                <input id="forgot-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="w-full px-4 py-3 border border-slate-300 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10 text-sm" data-testid="forgot-email-input" />
              </div>

              <button type="submit" disabled={loading} className="w-full bg-slate-900 hover:bg-black disabled:opacity-60 text-white font-bold py-4 mt-6 transition-colors flex items-center justify-center gap-2" data-testid="forgot-submit">
                {loading ? <><Loader2 className="h-4 w-4 animate-spin" /> Enviando...</> : "Enviar link de recuperação"}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
