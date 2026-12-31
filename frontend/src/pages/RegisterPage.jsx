import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { api, formatApiError } from "@/lib/api";
import { Loader2 } from "lucide-react";
import { AuthShell, FormError, inputCls, labelCls } from "@/components/auth/AuthShell";
import { PasswordField } from "@/components/auth/PasswordField";

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [accepted, setAccepted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [referrer, setReferrer] = useState("");
  const ref = localStorage.getItem("ref_code") || "";

  useEffect(() => {
    if (!ref) return;
    api.get(`/referrals/${ref}`).then((r) => setReferrer(r.data.referrer_first_name)).catch(() => localStorage.removeItem("ref_code"));
  }, [ref]);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) { setError("Informe um e-mail válido."); return; }
    if (name.trim().split(/\s+/).length < 2) { setError("Informe seu nome completo (nome e sobrenome)."); return; }
    if (password.length < 8) { setError("A senha deve ter no mínimo 8 caracteres."); return; }
    if (password !== confirm) { setError("As senhas não conferem."); return; }
    if (!accepted) { setError("Aceite os termos de uso para continuar."); return; }
    setLoading(true);
    try {
      const res = await register(name, email, password, ref);
      localStorage.removeItem("ref_code");
      navigate(`/verificar-email?email=${encodeURIComponent(res.email)}`);
    } catch (err) {
      setError(formatApiError(err.response?.data?.detail) || err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      testid="register-page"
      title="Sua aprovação começa aqui."
      subtitle="Crie sua conta e tenha acesso às apostilas premium dos principais concursos do Brasil."
      bullets={["Acesso imediato após a confirmação do pagamento", "Leitor online e download protegido", "Suporte e garantia de 7 dias"]}
    >
      <form onSubmit={submit} data-testid="register-form" noValidate>
        <div className="text-xs font-mono uppercase tracking-[0.2em] text-slate-500 mb-2">Nova conta · Etapa 1 de 2</div>
        <h1 className="font-display text-3xl lg:text-4xl font-black tracking-tighter text-slate-900">Criar conta</h1>
        <p className="text-slate-600 mt-2 text-sm">Já tem conta? <Link to="/login" className="font-bold text-slate-900 hover:text-blue-700" data-testid="goto-login">Entrar</Link></p>

        {referrer && (
          <div className="mt-4 bg-blue-50 border border-blue-200 text-blue-900 text-sm px-4 py-3" data-testid="register-referral-banner">
            Você foi indicado por <strong>{referrer}</strong>. Boa sorte nos estudos!
          </div>
        )}
        <FormError testid="register-error">{error}</FormError>

        <div className="mt-6 space-y-4">
          <div>
            <label htmlFor="reg-name" className={labelCls}>Nome completo</label>
            <input id="reg-name" type="text" required autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} className={inputCls} data-testid="register-name" />
          </div>
          <div>
            <label htmlFor="reg-email" className={labelCls}>E-mail</label>
            <input id="reg-email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputCls} data-testid="register-email" />
            <p className="text-xs text-slate-500 mt-1">Enviaremos um código de 6 dígitos para confirmar este e-mail.</p>
          </div>
          <PasswordField id="reg-password" label="Senha (mín. 8 caracteres)" value={password} onChange={setPassword} testid="register-password" showStrength />
          <PasswordField id="reg-confirm" label="Confirmar senha" value={confirm} onChange={setConfirm} testid="register-confirm" />
          <label className="flex items-start gap-3 text-xs text-slate-600 cursor-pointer">
            <input type="checkbox" checked={accepted} onChange={(e) => setAccepted(e.target.checked)} className="mt-0.5 h-4 w-4 accent-slate-900" data-testid="register-terms" />
            <span>Li e concordo com os <Link to="/termos" target="_blank" className="font-bold underline" data-testid="register-terms-link">termos de uso</Link> e a <Link to="/termos#privacidade" target="_blank" className="font-bold underline" data-testid="register-privacy-link">política de privacidade</Link> da ConcursoAprova.</span>
          </label>
        </div>

        <button type="submit" disabled={loading} className="w-full bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white font-bold py-4 mt-6 transition-colors flex items-center justify-center gap-2 rounded-md" data-testid="register-submit">
          {loading ? <><Loader2 className="h-4 w-4 animate-spin" /> Enviando código...</> : "Criar conta e enviar código"}
        </button>
        <p className="mt-3 text-xs text-slate-600 text-center" data-testid="register-terms-note">
          Ao criar sua conta, você concorda com os <Link to="/termos" target="_blank" rel="noreferrer" className="font-bold underline" data-testid="register-note-terms">Termos de uso</Link> e a <Link to="/termos#privacidade" target="_blank" rel="noreferrer" className="font-bold underline" data-testid="register-note-privacy">Política de Privacidade</Link>.
        </p>
      </form>
    </AuthShell>
  );
}
