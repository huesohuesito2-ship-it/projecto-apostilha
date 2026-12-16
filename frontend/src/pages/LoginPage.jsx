import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { formatApiError } from "@/lib/api";
import { Loader2, ShieldCheck } from "lucide-react";

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const redirect = params.get("redirect") || "/";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const u = await login(email, password);
      if (u.role === "admin") navigate("/donaspainel");
      else navigate(redirect);
    } catch (err) {
      setError(formatApiError(err.response?.data?.detail) || err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-2" data-testid="login-page">
      <div className="hidden lg:flex bg-slate-900 text-white p-16 flex-col justify-between relative overflow-hidden">
        <div className="absolute inset-0 bg-grid-dark opacity-50"></div>
        <div className="relative">
          <Link to="/" className="flex items-center gap-2">
            <div className="h-10 w-10 bg-amber-400 grid place-items-center"><ShieldCheck className="h-6 w-6 text-slate-900" /></div>
            <span className="font-display font-black text-xl">ConcursoAprova</span>
          </Link>
        </div>
        <div className="relative">
          <h2 className="font-display text-4xl font-black tracking-tighter">Bem-vindo de volta.</h2>
          <p className="text-slate-300 mt-4 max-w-sm">Acesse sua conta para baixar suas apostilas e continuar seus estudos.</p>
        </div>
        <div className="relative text-xs font-mono uppercase tracking-wider text-slate-500">© ConcursoAprova 2026</div>
      </div>
      <div className="flex items-center justify-center p-6 sm:p-12 bg-white">
        <form onSubmit={submit} className="w-full max-w-sm" data-testid="login-form">
          <div className="text-xs font-mono uppercase tracking-[0.2em] text-slate-500 mb-2">Acesso · Aluno</div>
          <h1 className="font-display text-3xl lg:text-4xl font-black tracking-tighter text-slate-900">Entrar</h1>
          <p className="text-slate-600 mt-2 text-sm">Não tem conta? <Link to="/cadastro" className="font-bold text-slate-900 hover:text-amber-600" data-testid="goto-register">Cadastre-se grátis</Link></p>

          {error && <div className="bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 mt-6" data-testid="login-error">{error}</div>}

          <div className="mt-6 space-y-4">
            <div>
              <label className="text-xs font-mono uppercase tracking-wider text-slate-500 block mb-2">E-mail ou usuário</label>
              <input type="text" required value={email} onChange={(e) => setEmail(e.target.value)} className="w-full px-4 py-3 border border-slate-300 focus:border-slate-900 focus:outline-none text-sm" data-testid="login-email" autoComplete="username" />
            </div>
            <div>
              <label className="text-xs font-mono uppercase tracking-wider text-slate-500 block mb-2">Senha</label>
              <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} className="w-full px-4 py-3 border border-slate-300 focus:border-slate-900 focus:outline-none text-sm" data-testid="login-password" />
            </div>
          </div>

          <button type="submit" disabled={loading} className="w-full bg-slate-900 hover:bg-black disabled:opacity-60 text-white font-bold py-4 mt-6 transition-colors flex items-center justify-center gap-2" data-testid="login-submit">
            {loading ? <><Loader2 className="h-4 w-4 animate-spin" /> Entrando...</> : "Entrar"}
          </button>
          <div className="text-center mt-4">
            <Link to="/esqueci-senha" className="text-xs font-mono uppercase tracking-wider text-slate-500 hover:text-slate-900" data-testid="forgot-password-link">Esqueci minha senha</Link>
          </div>
        </form>
      </div>
    </div>
  );
}
