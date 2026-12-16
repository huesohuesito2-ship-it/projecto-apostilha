import { Link } from "react-router-dom";
import { ChevronDown, HelpCircle } from "lucide-react";
import { useState } from "react";

const FAQS = [
  { q: "Como recebo a apostila depois do pagamento?", a: "Após o pagamento ser confirmado pelo Mercado Pago (via PIX em segundos ou cartão em até 24h), o conteúdo é liberado automaticamente. Basta acessar 'Meus Pedidos' e clicar em 'Baixar PDF'." },
  { q: "Em quanto tempo o PIX é confirmado?", a: "O PIX é confirmado em segundos. Em casos raros, pode levar até 1 minuto. Se demorar mais, atualize a página de 'Meus Pedidos' ou entre em contato com o suporte." },
  { q: "Posso parcelar no cartão?", a: "Sim! Aceitamos pagamento em até 12x no cartão de crédito via Mercado Pago Checkout Pro." },
  { q: "Por quanto tempo posso acessar a apostila?", a: "O acesso é vitalício. Uma vez liberada, você pode baixar quantas vezes quiser, sempre que precisar." },
  { q: "A apostila é atualizada quando o edital muda?", a: "Sim! Atualizamos as apostilas conforme novos editais são publicados. Compradores recebem a versão atualizada gratuitamente em 'Meus Pedidos'." },
  { q: "E se eu não gostar? Tem garantia?", a: "Oferecemos garantia incondicional de 7 dias. Se não estiver satisfeito, basta solicitar o reembolso por e-mail e devolvemos 100% do valor." },
  { q: "O PDF tem proteção contra cópia?", a: "Sim. Cada PDF é gerado com marca d'água personalizada com o e-mail do comprador, garantindo a autenticidade e desencorajando o compartilhamento indevido." },
  { q: "Posso imprimir a apostila?", a: "Sim! Você pode imprimir para uso pessoal. Apenas não é permitido revender, distribuir ou compartilhar publicamente o conteúdo." },
  { q: "Tem cupom de desconto?", a: "Sim! Use o cupom PRIMEIRO10 na primeira compra para ganhar 10% de desconto. Outros cupons podem ser anunciados em nossas redes." },
  { q: "Como entro em contato com o suporte?", a: "Envie um e-mail para suporte@concursoaprova.com.br ou pelo chat aqui no site. Respondemos em até 24h úteis." },
];

export default function FAQPage() {
  const [open, setOpen] = useState(0);
  return (
    <div className="bg-white min-h-screen" data-testid="faq-page">
      <section className="bg-slate-900 text-white py-16 border-b border-white/10 relative overflow-hidden">
        <div className="absolute inset-0 bg-grid-dark opacity-50"></div>
        <div className="relative mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <div className="text-xs font-mono uppercase tracking-[0.2em] text-amber-400 mb-3">Suporte · Central de ajuda</div>
          <h1 className="font-display text-4xl lg:text-6xl font-black tracking-tighter">Perguntas frequentes.</h1>
          <p className="text-slate-300 mt-4 max-w-2xl">Tire suas dúvidas sobre nossas apostilas, pagamento, garantia e muito mais.</p>
        </div>
      </section>
      <section className="py-16">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
          <ul className="space-y-2">
            {FAQS.map((f, i) => (
              <li key={i} className="border border-slate-200 bg-white" data-testid={`faq-${i}`}>
                <button
                  onClick={() => setOpen(open === i ? -1 : i)}
                  className="w-full flex items-center justify-between gap-4 px-5 py-4 text-left hover:bg-slate-50 transition-colors"
                  aria-expanded={open === i}
                  data-testid={`faq-toggle-${i}`}
                >
                  <span className="font-display font-bold text-slate-900">{f.q}</span>
                  <ChevronDown className={`h-5 w-5 text-slate-400 shrink-0 transition-transform ${open === i ? "rotate-180" : ""}`} aria-hidden="true" />
                </button>
                {open === i && (
                  <div className="px-5 pb-5 text-slate-700 leading-relaxed border-t border-slate-100" data-testid={`faq-answer-${i}`}>
                    <p className="pt-4">{f.a}</p>
                  </div>
                )}
              </li>
            ))}
          </ul>
          <div className="mt-12 bg-amber-50 border border-amber-200 p-6 flex items-start gap-4">
            <HelpCircle className="h-6 w-6 text-amber-600 shrink-0" aria-hidden="true" />
            <div>
              <div className="font-display font-bold text-slate-900">Não achou sua resposta?</div>
              <p className="text-sm text-slate-700 mt-1">Mande um e-mail para <a href="mailto:suporte@concursoaprova.com.br" className="font-bold underline">suporte@concursoaprova.com.br</a> que respondemos em até 24h úteis.</p>
            </div>
          </div>
          <div className="mt-8 text-center">
            <Link to="/apostilas" className="inline-flex items-center gap-2 bg-slate-900 hover:bg-black text-white font-bold px-8 py-3 transition-colors" data-testid="faq-cta-catalog">
              Ver apostilas disponíveis
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
