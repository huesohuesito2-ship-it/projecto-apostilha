import { Lock, FileText } from "lucide-react";
import { Link } from "react-router-dom";
import { Logo } from "@/components/Logo";

export function Footer() {
  return (
    <footer className="bg-slate-900 text-slate-300 mt-24" data-testid="site-footer">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-12">
          <div className="md:col-span-2">
            <Logo variant="full" theme="dark" showTagline={false} className="mb-4" />
            <p className="text-slate-400 text-sm max-w-md leading-relaxed">
              Apostilas premium em PDF para concursos públicos. Material atualizado, organizado e revisado por aprovados — pra você acelerar sua aprovação.
            </p>
            <div className="flex items-center gap-4 mt-6">
              <div className="flex items-center gap-2 text-xs text-slate-400 font-mono uppercase tracking-wider"><Lock className="h-4 w-4 text-emerald-400" /> Pagamento seguro</div>
              <div className="flex items-center gap-2 text-xs text-slate-400 font-mono uppercase tracking-wider"><FileText className="h-4 w-4 text-emerald-400" /> Acesso vitalício</div>
            </div>
          </div>
          <div>
            <h4 className="text-xs font-bold uppercase tracking-[0.2em] text-slate-500 mb-4">Concursos</h4>
            <ul className="space-y-2 text-sm">
              <li>PM-GO</li>
              <li>Polícia Federal</li>
              <li>INSS</li>
              <li>PRF</li>
              <li>PC-GO</li>
              <li>CBM-GO</li>
            </ul>
          </div>
          <div>
            <h4 className="text-xs font-bold uppercase tracking-[0.2em] text-slate-500 mb-4">Suporte</h4>
            <ul className="space-y-2 text-sm">
              <li><Link to="/faq" className="hover:text-amber-400 transition-colors" data-testid="footer-faq">Perguntas frequentes</Link></li>
              <li>Como receber a apostila</li>
              <li>Pagamento PIX</li>
              <li>Pagamento Cartão</li>
              <li>Política de privacidade</li>
              <li>Termos de uso</li>
            </ul>
          </div>
        </div>
        <div className="border-t border-slate-800 mt-12 pt-6 text-xs text-slate-500 font-mono uppercase tracking-wider flex flex-col sm:flex-row justify-between gap-2">
          <span>© {new Date().getFullYear()} ConcursoAprova — Todos os direitos reservados</span>
          <span>Goiânia · Goiás · Brasil</span>
        </div>
      </div>
    </footer>
  );
}
