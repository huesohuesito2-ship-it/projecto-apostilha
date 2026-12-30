import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api, formatApiError } from "@/lib/api";
import { Loader2, ArrowLeft } from "lucide-react";
import { AuthShell, FormError, inputCls, labelCls } from "@/components/auth/AuthShell";

export default function ForgotPasswordPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      await api.post("/auth/forgot-password", { email });
      navigate(`/redefinir-senha?email=${encodeURIComponent(email.trim().toLowerCase())}`);
    } catch (err) {
      setError(formatApiError(err.response?.data?.detail) || err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      testid="forgot-password-page"
      title="Esqueceu sua senha?"
      subtitle="Sem problemas. Enviaremos um código de segurança para o seu e-mail e você cria uma nova senha em segundos."
      bullets={["Código de 6 dígitos válido por 10 minutos", "Sua conta permanece protegida"]}
    >
      <Link to="/login" className="text-sm text-slate-500 hover:text-slate-900 inline-flex items-center gap-1 mb-6" data-testid="back-to-login"><ArrowLeft className="h-4 w-4" /> Voltar ao login</Link>
      <form onSubmit={submit} data-testid="forgot-form">
        <div className="text-xs font-mono uppercase tracking-[0.2em] text-slate-500 mb-2">Recuperação de acesso</div>
        <h1 className="font-display text-3xl font-black tracking-tighter text-slate-900">Esqueci minha senha</h1>
        <p className="text-slate-600 mt-2 text-sm">Informe seu e-mail cadastrado para receber o código de verificação.</p>

        <FormError testid="forgot-error">{error}</FormError>

        <div className="mt-6">
          <label htmlFor="forgot-email" className={labelCls}>E-mail</label>
          <input id="forgot-email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputCls} data-testid="forgot-email-input" />
        </div>

        <button type="submit" disabled={loading} className="w-full bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white font-bold py-4 mt-6 transition-colors flex items-center justify-center gap-2 rounded-md" data-testid="forgot-submit">
          {loading ? <><Loader2 className="h-4 w-4 animate-spin" /> Enviando...</> : "Enviar código"}
        </button>
      </form>
    </AuthShell>
  );
}
