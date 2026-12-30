import { Link } from "react-router-dom";
import { ChevronDown, HelpCircle, Search, CreditCard, BookOpen, ShieldCheck, Mail, X } from "lucide-react";
import { useMemo, useState } from "react";
import { useSiteContact } from "@/lib/siteContact";

const CATEGORIES = [
  { id: "all", label: "Todas", icon: HelpCircle },
  { id: "pagamento", label: "Pagamento", icon: CreditCard },
  { id: "material", label: "Material", icon: BookOpen },
  { id: "garantia", label: "Garantia e suporte", icon: ShieldCheck },
];

const FAQS = [
  { cat: "pagamento", q: "Como recebo a apostila depois do pagamento?", a: "Após o pagamento ser confirmado pelo Mercado Pago (via PIX em segundos ou cartão em até 24h), o conteúdo é liberado automaticamente. Basta acessar 'Meus Pedidos' e clicar em 'Ler online' ou 'Baixar'." },
  { cat: "pagamento", q: "Em quanto tempo o PIX é confirmado?", a: "O PIX é confirmado em segundos. Em casos raros, pode levar até 1 minuto. Se demorar mais, atualize a página de 'Meus Pedidos' ou entre em contato com o suporte." },
  { cat: "pagamento", q: "Posso parcelar no cartão?", a: "Sim! Aceitamos cartão de crédito via Mercado Pago Checkout Pro: parcele no cartão (condições do Mercado Pago)." },
  { cat: "pagamento", q: "Tem cupom de desconto?", a: "Quando houver cupom ativo, digite o código no campo de cupom da página da apostila antes de pagar." },
  { cat: "material", q: "Por quanto tempo posso acessar a apostila?", a: "O acesso é vitalício. Uma vez liberada, você pode ler e baixar quantas vezes quiser, sempre que precisar." },
  { cat: "material", q: "A apostila é atualizada quando o edital muda?", a: "Sim! Atualizamos as apostilas conforme novos editais são publicados. Compradores recebem a versão atualizada gratuitamente em 'Meus Pedidos'." },
  { cat: "material", q: "O PDF tem proteção contra cópia?", a: "Sim. Cada PDF é gerado com marca d'água personalizada com o e-mail do comprador, garantindo a autenticidade e desencorajando o compartilhamento indevido." },
  { cat: "material", q: "Posso imprimir a apostila?", a: "Sim! Você pode imprimir para uso pessoal. Apenas não é permitido revender, distribuir ou compartilhar publicamente o conteúdo." },
  { cat: "garantia", q: "E se eu não gostar? Tem garantia?", a: "Oferecemos garantia incondicional de 7 dias. Se não estiver satisfeito, basta solicitar o reembolso por e-mail e devolvemos 100% do valor." },
];

const supportFaq = (email) => ({ cat: "garantia", q: "Como entro em contato com o suporte?", a: `Envie um e-mail para ${email}. Respondemos em até 24h úteis.` });

const norm = (s) => (s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

export default function FAQPage() {
  const [open, setOpen] = useState(null);
  const [cat, setCat] = useState("all");
  const [q, setQ] = useState("");
  const { support_email: email } = useSiteContact();

  const items = useMemo(() => {
    const term = norm(q.trim());
    return (email ? [...FAQS, supportFaq(email)] : FAQS).filter((f) => (cat === "all" || f.cat === cat) && (term.length < 2 || norm(f.q + " " + f.a).includes(term)));
  }, [cat, q, email]);

  return (
    <div className="bg-white min-h-screen" data-testid="faq-page">
      <section className="bg-slate-900 text-white py-16 border-b border-white/10 relative overflow-hidden">
        <div className="absolute inset-0 bg-grid-dark opacity-50"></div>
        <div className="relative mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <div className="text-xs font-mono uppercase tracking-[0.2em] text-blue-400 mb-3">Suporte · Central de ajuda</div>
          <h1 className="font-display text-4xl lg:text-6xl font-black tracking-tighter">Como podemos ajudar?</h1>
          <p className="text-slate-300 mt-4 max-w-2xl">Dúvidas sobre apostilas, pagamento, acesso e garantia, respondidas num só lugar.</p>
          <div className="relative mt-8 max-w-xl">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" aria-hidden="true" />
            <label htmlFor="faq-search" className="sr-only">Buscar nas perguntas frequentes</label>
            <input
              id="faq-search"
              value={q}
              onChange={(e) => { setQ(e.target.value); setOpen(null); }}
              placeholder="Busque por PIX, garantia, cupom…"
              className="w-full h-12 pl-11 pr-10 bg-white text-slate-900 text-sm outline-none focus:ring-4 focus:ring-blue-600/40"
              data-testid="faq-search-input"
            />
            {q && (
              <button onClick={() => setQ("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-900" aria-label="Limpar busca" data-testid="faq-search-clear">
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </section>

      <section className="py-12">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap gap-2 mb-8" role="tablist" aria-label="Categorias">
            {CATEGORIES.map((c) => (
              <button
                key={c.id}
                role="tab"
                aria-selected={cat === c.id}
                onClick={() => { setCat(c.id); setOpen(null); }}
                className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-bold uppercase tracking-wider transition-colors ${cat === c.id ? "bg-blue-700 text-white" : "bg-white border border-slate-200 text-slate-700 hover:border-blue-700"} rounded-md`}
                data-testid={`faq-cat-${c.id}`}
              >
                <c.icon className="h-3.5 w-3.5" aria-hidden="true" /> {c.label}
              </button>
            ))}
          </div>

          {items.length === 0 ? (
            <div className="text-center py-12 border border-dashed border-slate-300 text-slate-600" data-testid="faq-empty">
              Nenhuma pergunta encontrada para “{q}”. {email && <a href={`mailto:${email}`} className="font-bold underline">Fale com o suporte</a>}
            </div>
          ) : (
            <ul className="space-y-2">
              {items.map((f, i) => (
                <li key={f.q} className={`border bg-white transition-colors ${open === i ? "border-slate-900" : "border-slate-200"} rounded-md`} data-testid={`faq-${i}`}>
                  <button
                    onClick={() => setOpen(open === i ? null : i)}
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
          )}

          {email && (
          <div className="mt-12 bg-slate-900 text-white p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-5" data-testid="faq-contact">
            <div className="flex items-start gap-4">
              <Mail className="h-6 w-6 text-blue-400 shrink-0" aria-hidden="true" />
              <div>
                <div className="font-display font-bold text-lg">Não achou sua resposta?</div>
                <p className="text-sm text-slate-300 mt-1">Escreva para <a href={`mailto:${email}`} className="font-bold text-blue-400 underline">{email}</a>. Respondemos em até 24h úteis.</p>
              </div>
            </div>
            <a href={`mailto:${email}`} className="inline-flex items-center justify-center gap-2 bg-blue-700 hover:bg-blue-800 text-white font-bold px-6 py-3 transition-colors whitespace-nowrap rounded-md" data-testid="faq-cta-support">
              Falar com o suporte
            </a>
          </div>
          )}
        </div>
      </section>
    </div>
  );
}
