import { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { formatApiError } from "@/lib/api";
import AdminPage from "@/pages/AdminPage";
import { Loader2, ShieldCheck, Lock, AlertTriangle } from "lucide-react";

export default function AdminGate() {
  const { user, loading, login } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  // Loading auth context
  if (loading || user === null) {
    return (
      <div className="min-h-screen bg-slate-900 grid place-items-center" data-testid="admin-gate-loading">
        <Loader2 className="h-10 w-10 animate-spin text-blue-400" />
      </div>
    );
  }

  // Logged user is NOT admin → kick to landing
  if (user && user.role !== "admin") {
    return <Navigate to="/" replace />;
  }

  // Logged admin → render admin panel
  if (user && user.role === "admin") {
    return <AdminPage />;
  }

  // Not authenticated → render dedicated admin login form
  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const u = await login(username.trim(), password);
      if (u.role !== "admin") {
        setError("Esta conta não tem permissão administrativa.");
        setSubmitting(false);
        return;
      }
      // After successful admin login, AdminGate re-renders with the panel
    } catch (err) {
      setError(formatApiError(err.response?.data?.detail) || err.message);
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-900 text-white relative overflow-hidden flex items-center justify-center px-4" data-testid="admin-login-page">
      <div className="absolute inset-0 bg-grid-dark opacity-40" aria-hidden="true"></div>
      <div className="absolute inset-0 bg-gradient-to-br from-slate-900 via-slate-900 to-slate-800/50" aria-hidden="true"></div>

      <div className="relative w-full max-w-md">
        <div className="flex items-center justify-center gap-4 mb-8">
          <img src="/brand/logo.png" alt="ConcursoAprova" className="h-20 w-20 object-contain" style={{ filter: "brightness(0) invert(1)" }} />
          <div>
            <div className="font-display font-black text-2xl text-white tracking-tight">ConcursoAprova</div>
            <div className="text-[10px] font-mono uppercase tracking-[0.2em] text-blue-400">Painel · Administrativo</div>
          </div>
        </div>

        <div className="bg-slate-800/60 backdrop-blur-sm border border-white/10 p-8">
          <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-[0.2em] text-blue-400 mb-3">
            <Lock className="h-3.5 w-3.5" aria-hidden="true" />
            Acesso restrito
          </div>
          <h1 className="font-display text-3xl font-black tracking-tighter text-white">Área administrativa</h1>
          <p className="text-slate-400 text-sm mt-2">Esta área é exclusiva para administradores. Faça login com suas credenciais privilegiadas.</p>

          {error && (
            <div className="bg-red-500/10 border border-red-500/30 text-red-200 text-sm px-4 py-3 mt-6 flex items-start gap-2" data-testid="admin-login-error">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={submit} className="mt-6 space-y-4" data-testid="admin-login-form">
            <div>
              <label htmlFor="admin-username" className="text-xs font-mono uppercase tracking-wider text-slate-300 block mb-2">Usuário</label>
              <input
                id="admin-username"
                type="text"
                required
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full px-4 py-3 bg-slate-900 border border-white/10 text-white focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 text-sm"
                data-testid="admin-username-input"
                placeholder="seu e-mail de administrador"
              />
            </div>
            <div>
              <label htmlFor="admin-password" className="text-xs font-mono uppercase tracking-wider text-slate-300 block mb-2">Senha</label>
              <input
                id="admin-password"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-4 py-3 bg-slate-900 border border-white/10 text-white focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 text-sm"
                data-testid="admin-password-input"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white font-bold py-4 transition-colors flex items-center justify-center gap-2 focus:outline-none focus:ring-4 focus:ring-blue-600/40"
              data-testid="admin-login-submit"
            >
              {submitting ? <><Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Validando...</> : "Acessar painel"}
            </button>
          </form>

          <button
            type="button"
            onClick={() => navigate("/")}
            className="block w-full text-center text-xs font-mono uppercase tracking-wider text-slate-500 hover:text-white mt-6 transition-colors"
            data-testid="admin-login-back"
          >
            ← Voltar ao site
          </button>
        </div>

        <div className="text-center mt-6 text-[10px] font-mono uppercase tracking-[0.2em] text-slate-600">
          Conexão segura · Todos os acessos são auditados
        </div>
      </div>
    </div>
  );
}
