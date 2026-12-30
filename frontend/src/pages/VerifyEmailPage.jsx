import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { api, formatApiError } from "@/lib/api";
import { Loader2, MailCheck, ArrowLeft } from "lucide-react";
import { AuthShell, FormError } from "@/components/auth/AuthShell";
import { CodeBox, useCountdown } from "@/components/auth/CodeBox";

export default function VerifyEmailPage() {
  const { verifyEmail } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const email = params.get("email") || "";
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [left, setLeft] = useCountdown(60);

  const verify = async (value) => {
    if (value.length !== 6 || loading) return;
    setError("");
    setLoading(true);
    try {
      await verifyEmail(email, value);
      navigate("/apostilas");
    } catch (err) {
      setError(formatApiError(err.response?.data?.detail) || err.message);
      setCode("");
    } finally {
      setLoading(false);
    }
  };

  const resend = async () => {
    setError("");
    setInfo("");
    try {
      await api.post("/auth/resend-code", { email });
      setInfo("Enviamos um novo código para o seu e-mail.");
      setLeft(60);
      setCode("");
    } catch (err) {
      setError(formatApiError(err.response?.data?.detail) || err.message);
    }
  };

  return (
    <AuthShell
      testid="verify-email-page"
      title="Falta só confirmar seu e-mail."
      subtitle="Essa verificação protege a sua conta e garante que você receba o acesso às apostilas que comprar."
      bullets={["Código de 6 dígitos válido por 10 minutos", "Confira também a caixa de spam", "Nunca compartilhe o código com ninguém"]}
    >
      <Link to="/cadastro" className="text-sm text-slate-500 hover:text-slate-900 inline-flex items-center gap-1 mb-6" data-testid="verify-back"><ArrowLeft className="h-4 w-4" /> Voltar ao cadastro</Link>
      <div className="h-12 w-12 bg-blue-700 grid place-items-center mb-4"><MailCheck className="h-6 w-6 text-white" /></div>
      <div className="text-xs font-mono uppercase tracking-[0.2em] text-slate-500 mb-2">Nova conta · Etapa 2 de 2</div>
      <h1 className="font-display text-3xl font-black tracking-tighter text-slate-900">Confirme seu e-mail</h1>
      <p className="text-slate-600 mt-2 text-sm">Enviamos um código de 6 dígitos para <strong className="text-slate-900 break-all" data-testid="verify-email-address">{email || "o seu e-mail"}</strong>.</p>

      <FormError testid="verify-error">{error}</FormError>
      {info && <div className="bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm px-4 py-3 mt-6" data-testid="verify-info">{info}</div>}

      <div className="mt-8">
        <CodeBox value={code} onChange={setCode} onComplete={verify} disabled={loading} testid="verify-code" />
      </div>

      <button type="button" onClick={() => verify(code)} disabled={loading || code.length !== 6}
        className="w-full bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white font-bold py-4 mt-8 transition-colors flex items-center justify-center gap-2 rounded-md" data-testid="verify-submit">
        {loading ? <><Loader2 className="h-4 w-4 animate-spin" /> Verificando...</> : "Confirmar e entrar"}
      </button>

      <div className="text-center mt-5 text-sm text-slate-600">
        Não recebeu?{" "}
        {left > 0 ? (
          <span className="text-slate-400" data-testid="verify-resend-wait">Reenviar em {left}s</span>
        ) : (
          <button type="button" onClick={resend} className="font-bold text-slate-900 hover:text-blue-700" data-testid="verify-resend">Reenviar código</button>
        )}
      </div>
    </AuthShell>
  );
}
