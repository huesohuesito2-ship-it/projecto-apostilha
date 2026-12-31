import { Lock, FileText, ShieldCheck, QrCode, CreditCard, MapPin, Mail, MessageCircle, Instagram, Building2 } from "lucide-react";
import { Link } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Logo } from "@/components/Logo";
import { useSiteContact, whatsappLink, instagramLink } from "@/lib/siteContact";

const seals = [
  { icon: QrCode, label: "PIX" },
  { icon: CreditCard, label: "Cartão" },
  { icon: Lock, label: "SSL 256-bit" },
  { icon: ShieldCheck, label: "Garantia 7 dias" },
];

const linkCls = "text-slate-400 hover:text-blue-400 transition-colors inline-block py-1";

export function Footer() {
  const { user } = useAuth();
  const c = useSiteContact();
  const wa = whatsappLink(c.whatsapp);
  const ig = instagramLink(c.instagram);
  return (
    <footer className="bg-slate-950 text-slate-300 mt-0 border-t-4 border-blue-600" data-testid="site-footer">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-16 pb-8">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-12">
          <div className="md:col-span-5">
            <Logo variant="full" theme="dark" showTagline={false} className="mb-5" />
            <p className="text-slate-400 text-sm max-w-md leading-relaxed">
              Apostilas premium em PDF para concursos públicos. Conteúdo organizado por edital e banca, com teoria, questões comentadas e atualização contínua.
            </p>
            <div className="flex flex-wrap gap-2 mt-6">
              {seals.map((s) => (
                <span key={s.label} className="inline-flex items-center gap-2 border border-white/10 bg-white/[0.03] px-3 py-2 text-xs font-mono uppercase tracking-wider text-slate-300">
                  <s.icon className="h-3.5 w-3.5 text-blue-400" aria-hidden="true" /> {s.label}
                </span>
              ))}
            </div>
          </div>
          <div className="md:col-span-3">
            <h4 className="text-xs font-mono font-bold uppercase tracking-[0.2em] text-blue-400 mb-5">Navegação</h4>
            <ul className="space-y-3 text-sm">
              <li><Link to="/" className={linkCls}>Início</Link></li>
              <li><Link to="/apostilas" className={linkCls}>Catálogo de apostilas</Link></li>
              <li><Link to="/simulados" className={linkCls}>Simulados</Link></li>
              <li><Link to="/pedidos" className={linkCls}>Meus pedidos</Link></li>
              {!user && <li><Link to="/login" className={linkCls}>Entrar</Link></li>}
              {!user && <li><Link to="/cadastro" className={linkCls}>Criar conta</Link></li>}
            </ul>
          </div>
          <div className="md:col-span-4">
            <h4 className="text-xs font-mono font-bold uppercase tracking-[0.2em] text-blue-400 mb-5">Suporte e políticas</h4>
            <ul className="space-y-3 text-sm">
              <li><Link to="/bancas" className={linkCls} data-testid="footer-bancas">Guia das bancas</Link></li>
              <li><Link to="/faq" className={linkCls} data-testid="footer-faq">Perguntas frequentes</Link></li>
              <li><Link to="/saldo" className={linkCls} data-testid="footer-referral">Indique e ganhe</Link></li>
              <li><Link to="/termos" className={`${linkCls} flex items-center gap-2`} data-testid="footer-terms"><FileText className="h-4 w-4 text-slate-400" aria-hidden="true" /> Termos de uso e privacidade</Link></li>
              {c.support_email && <li className="text-slate-400 flex items-center gap-2 break-all"><Mail className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" /> <a href={`mailto:${c.support_email}`} className="hover:text-blue-400 transition-colors" data-testid="footer-support-email">{c.support_email}</a></li>}
              {wa && <li className="text-slate-400 flex items-center gap-2"><MessageCircle className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" /> <a href={wa} target="_blank" rel="noreferrer" className="hover:text-blue-400 transition-colors" data-testid="footer-whatsapp">WhatsApp: {c.whatsapp}</a></li>}
              {ig.href && <li className="text-slate-400 flex items-center gap-2"><Instagram className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" /> <a href={ig.href} target="_blank" rel="noreferrer" className="hover:text-blue-400 transition-colors" data-testid="footer-instagram">{ig.label}</a></li>}
              {c.company && <li className="text-slate-400 flex items-center gap-2" data-testid="footer-company"><Building2 className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" /> {c.company}</li>}
              <li className="text-slate-400 flex items-center gap-2"><MapPin className="h-4 w-4 text-slate-400" /> Goiânia · Goiás · Brasil</li>
            </ul>
          </div>
        </div>
        <div className="border-t border-white/10 mt-14 pt-6 text-xs text-slate-400 font-mono uppercase tracking-wider flex flex-col sm:flex-row justify-between gap-2">
          <span>© {new Date().getFullYear()} ConcursoAprova — Todos os direitos reservados</span>
          <span>Material de estudo independente · Não possui vínculo com bancas ou órgãos</span>
        </div>
      </div>
    </footer>
  );
}
