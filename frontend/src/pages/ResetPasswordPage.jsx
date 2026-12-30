import { useState } from "react";
import { Link, useSearchParams, useNavigate } from "react-router-dom";
import { api, formatApiError } from "@/lib/api";
import { Loader2, CheckCircle2, ArrowRight, KeyRound } from "lucide-react";
import { AuthShell, FormError, inputCls, labelCls } from "@/components/auth/AuthShell";
import { PasswordField } from "@/components/auth/PasswordField";
import { CodeBox, useCountdown } from "@/components/auth/CodeBox";

export default function ResetPasswordPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [email, setEmail] = useState(params.get("email") || "");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [left, setLeft] = useCountdown(60);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    if (code.length !== 6) { setError("Digite o código de 6 dígitos enviado ao seu e-mail."); return; }
    if (password.length < 8) { setError("A senha deve ter no mínimo 8 caracteres."); return; }
    if (password !== confirm) { setError("As senhas não conferem."); return; }
    setLoading(true);
    try {
      await api.post("/auth/reset-password", { email, code, new_password: password });
      setDone(true);
      setTimeout(() => navigate("/login"), 3500);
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
      await api.post("/auth/forgot-password", { email });
      setInfo("Se o e-mail estiver cadastrado, enviamos um novo código.");
      setLeft(60);
      setCode("");
    } catch (err) {
      setError(formatApiError(err.response?.data?.detail) || err.message);
    }
  };

  return (
    <AuthShell
      testid="reset-password-page"
      title="Crie uma nova senha."
      subtitle="Digite o código que enviamos para o seu e-mail e escolha uma senha forte para proteger sua conta."
      bullets={["Use 8 ou mais caracteres", "Combine letras, números e símbolos"]}
    >
      {done ? (
        <div data-testid="reset-success">
          <div className="h-12 w-12 bg-emerald-500 grid place-items-center mb-4"><CheckCircle2 className="h-6 w-6 text-white" /></div>
          <h1 className="font-display text-3xl font-black tracking-tighter text-slate-900">Senha redefinida!</h1>
          <p className="text-slate-600 mt-3">Sua nova senha foi salva com sucesso. Você será redirecionado para o login...</p>
          <Link to="/login" className="inline-flex items-center gap-2 bg-blue-700 hover:bg-blue-800 text-white font-bold px-6 py-3 mt-6 transition-colors rounded-md" data-testid="reset-go-login">Entrar agora <ArrowRight className="h-4 w-4" /></Link>
        </div>
      ) : (
        <form onSubmit={submit} noValidate data-testid="reset-form">
          <div className="h-12 w-12 bg-blue-700 grid place-items-center mb-4"><KeyRound className="h-6 w-6 text-white" /></div>
          <div className="text-xs font-mono uppercase tracking-[0.2em] text-slate-500 mb-2">Nova senha</div>
          <h1 className="font-display text-3xl font-black tracking-tighter text-slate-900">Redefinir senha</h1>
          <p className="text-slate-600 mt-2 text-sm">Enviamos um código de 6 dígitos para <strong className="text-slate-900 break-all" data-testid="reset-email-address">{email || "o seu e-mail"}</strong>.</p>

          <FormError testid="reset-error">{error}</FormError>
          {info && <div className="bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm px-4 py-3 mt-6" data-testid="reset-info">{info}</div>}

          <div className="mt-6 space-y-4">
            {!params.get("email") && (
              <div>
                <label htmlFor="reset-email" className={labelCls}>E-mail</label>
                <input id="reset-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className={inputCls} data-testid="reset-email-input" />
              </div>
            )}
            <div>
              <label className={`${labelCls} text-center`}>Código de verificação</label>
              <CodeBox value={code} onChange={setCode} testid="reset-code" disabled={loading} />
            </div>
            <PasswordField id="new-password" label="Nova senha (mín. 8 caracteres)" value={password} onChange={setPassword} testid="reset-password-input" showStrength />
            <PasswordField id="confirm-password" label="Confirmar nova senha" value={confirm} onChange={setConfirm} testid="reset-confirm-input" />
          </div>

          <button type="submit" disabled={loading} className="w-full bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white font-bold py-4 mt-6 transition-colors flex items-center justify-center gap-2 rounded-md" data-testid="reset-submit">
            {loading ? <><Loader2 className="h-4 w-4 animate-spin" /> Salvando...</> : "Salvar nova senha"}
          </button>
          <div className="text-center mt-5 text-sm text-slate-600">
            Não recebeu?{" "}
            {left > 0 ? (
              <span className="text-slate-400" data-testid="reset-resend-wait">Reenviar em {left}s</span>
            ) : (
              <button type="button" onClick={resend} className="font-bold text-slate-900 hover:text-blue-700" data-testid="reset-resend">Reenviar código</button>
            )}
          </div>
        </form>
      )}
    </AuthShell>
  );
}
