import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { formatApiError } from "@/lib/api";
import { Loader2, ShieldCheck } from "lucide-react";

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await register(name, email, password);
      navigate("/apostilas");
    } catch (err) {
      setError(formatApiError(err.response?.data?.detail) || err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-2" data-testid="register-page">
      <div className="hidden lg:flex bg-slate-900 text-white p-16 flex-col justify-between relative overflow-hidden">
        <div className="absolute inset-0 bg-grid-dark opacity-50"></div>
        <div className="relative">
          <Link to="/" className="flex items-center gap-2">
            <div className="h-10 w-10 bg-amber-400 grid place-items-center"><ShieldCheck className="h-6 w-6 text-slate-900" /></div>
            <span className="font-display font-black text-xl">ConcursoAprova</span>
          </Link>
        </div>
        <div className="relative">
          <h2 className="font-display text-4xl font-black tracking-tighter">Sua aprovação começa aqui.</h2>
          <p className="text-slate-300 mt-4 max-w-sm">Crie sua conta gratuitamente e tenha acesso a apostilas premium dos principais concursos do Brasil.</p>
        </div>
        <div className="relative text-xs font-mono uppercase tracking-wider text-slate-500">© ConcursoAprova 2026</div>
      </div>
      <div className="flex items-center justify-center p-6 sm:p-12 bg-white">
        <form onSubmit={submit} className="w-full max-w-sm" data-testid="register-form">
          <div className="text-xs font-mono uppercase tracking-[0.2em] text-slate-500 mb-2">Nova conta</div>
          <h1 className="font-display text-3xl lg:text-4xl font-black tracking-tighter text-slate-900">Criar conta</h1>
          <p className="text-slate-600 mt-2 text-sm">Já tem conta? <Link to="/login" className="font-bold text-slate-900 hover:text-amber-600" data-testid="goto-login">Entrar</Link></p>

          {error && <div className="bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 mt-6" data-testid="register-error">{error}</div>}

          <div className="mt-6 space-y-4">
            <div>
              <label className="text-xs font-mono uppercase tracking-wider text-slate-500 block mb-2">Nome completo</label>
              <input type="text" required value={name} onChange={(e) => setName(e.target.value)} className="w-full px-4 py-3 border border-slate-300 focus:border-slate-900 focus:outline-none text-sm" data-testid="register-name" />
            </div>
            <div>
              <label className="text-xs font-mono uppercase tracking-wider text-slate-500 block mb-2">E-mail</label>
              <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="w-full px-4 py-3 border border-slate-300 focus:border-slate-900 focus:outline-none text-sm" data-testid="register-email" />
            </div>
            <div>
              <label className="text-xs font-mono uppercase tracking-wider text-slate-500 block mb-2">Senha (mín. 6)</label>
              <input type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} className="w-full px-4 py-3 border border-slate-300 focus:border-slate-900 focus:outline-none text-sm" data-testid="register-password" />
            </div>
          </div>

          <button type="submit" disabled={loading} className="w-full bg-amber-400 hover:bg-amber-500 disabled:opacity-60 text-slate-900 font-bold py-4 mt-6 transition-colors flex items-center justify-center gap-2" data-testid="register-submit">
            {loading ? <><Loader2 className="h-4 w-4 animate-spin" /> Criando conta...</> : "Criar conta"}
          </button>
          <p className="text-xs text-slate-500 mt-4 text-center">Ao criar conta você concorda com os termos de uso.</p>
        </form>
      </div>
    </div>
  );
}
