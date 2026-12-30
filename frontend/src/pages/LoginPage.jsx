import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { formatApiError } from "@/lib/api";
import { Loader2 } from "lucide-react";
import { AuthShell, FormError, inputCls, labelCls } from "@/components/auth/AuthShell";
import { PasswordField } from "@/components/auth/PasswordField";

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
      const detail = err.response?.data?.detail;
      if (err.response?.status === 403 && detail === "EMAIL_NAO_VERIFICADO") {
        navigate(`/verificar-email?email=${encodeURIComponent(email.trim().toLowerCase())}`);
        return;
      }
      setError(formatApiError(detail) || err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      testid="login-page"
      title="Bem-vindo de volta."
      subtitle="Acesse sua conta para ler e baixar suas apostilas e continuar seus estudos."
      bullets={["Suas apostilas sempre disponíveis", "Acompanhe seus pedidos", "Ambiente seguro e criptografado"]}
    >
      <form onSubmit={submit} data-testid="login-form">
        <div className="text-xs font-mono uppercase tracking-[0.2em] text-slate-500 mb-2">Acesso · Aluno</div>
        <h1 className="font-display text-3xl lg:text-4xl font-black tracking-tighter text-slate-900">Entrar</h1>
        <p className="text-slate-600 mt-2 text-sm">Não tem conta? <Link to="/cadastro" className="font-bold text-slate-900 hover:text-blue-700" data-testid="goto-register">Cadastre-se grátis</Link></p>

        <FormError testid="login-error">{error}</FormError>

        <div className="mt-6 space-y-4">
          <div>
            <label htmlFor="login-email" className={labelCls}>E-mail</label>
            <input id="login-email" type="text" required value={email} onChange={(e) => setEmail(e.target.value)} className={inputCls} data-testid="login-email" autoComplete="username" />
          </div>
          <PasswordField id="login-password" label="Senha" value={password} onChange={setPassword} testid="login-password" autoComplete="current-password" minLength={1} />
        </div>

        <button type="submit" disabled={loading} className="w-full bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white font-bold py-4 mt-6 transition-colors flex items-center justify-center gap-2 rounded-md" data-testid="login-submit">
          {loading ? <><Loader2 className="h-4 w-4 animate-spin" /> Entrando...</> : "Entrar"}
        </button>
        <div className="text-center mt-4">
          <Link to="/esqueci-senha" className="text-xs font-mono uppercase tracking-wider text-slate-500 hover:text-slate-900" data-testid="forgot-password-link">Esqueci minha senha</Link>
        </div>
      </form>
    </AuthShell>
  );
}
