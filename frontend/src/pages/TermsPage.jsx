import { useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { useSiteContact } from "@/lib/siteContact";

const LAST_UPDATE = "30/12/2026";

function buildSections(company, email) {
  const co = company ? ` (${company})` : "";
  const mail = email ? <a href={`mailto:${email}`} className="font-bold text-blue-800 underline" data-testid="terms-email-link">{email}</a> : null;
  const terms = [
    { t: "Quem somos", p: <>A plataforma ConcursoAprova{co} vende apostilas e simulados em formato digital para concursos públicos. Ao criar conta ou comprar, você concorda com estes termos.</> },
    { t: "O que vendemos", p: <>Apostilas em PDF e simulados online. É material de estudo independente. Não temos vínculo com bancas organizadoras, órgãos públicos ou instituições que realizam concursos. As marcas e nomes citados pertencem aos seus titulares e aparecem apenas para identificar o concurso a que o material se refere.</> },
    { t: "Sem promessa de aprovação", p: <>O material foi organizado a partir dos editais, mas não garantimos aprovação, classificação ou nomeação. O que vale é sempre o edital oficial e suas retificações. Confira o edital antes de estudar.</> },
    { t: "Conta e acesso", p: <>Você é responsável pelos dados da sua conta e pela senha. O acesso ao material é pessoal e intransferível.</> },
    { t: "Pagamento", p: <>Os pagamentos são feitos por PIX ou cartão, processados pelo Mercado Pago. O acesso é liberado após a confirmação do pagamento. Parcelamento e condições do cartão seguem as regras do Mercado Pago.</> },
    { t: "Direito de arrependimento e garantia de 7 dias", p: <>Você pode pedir a devolução do valor pago em até 7 dias após a compra, conforme o Código de Defesa do Consumidor.{mail && <> Para pedir, escreva para {mail} informando o e-mail da compra.</>} O estorno é feito pelo mesmo meio de pagamento, e o prazo para cair depende do Mercado Pago e do seu banco ou cartão.</> },
    { t: "Propriedade intelectual", p: <>O conteúdo é protegido por direitos autorais. Cada PDF pode conter marca d'água com os dados do comprador. É proibido copiar, compartilhar, revender, publicar ou distribuir o material, no todo ou em parte. O descumprimento pode levar ao cancelamento do acesso, sem reembolso, e a medidas legais.</> },
    { t: "Atualizações", p: <>Podemos atualizar o material quando houver mudança de edital ou correção de erros. Os compradores têm acesso às versões atualizadas da apostila que compraram.</> },
    { t: "Disponibilidade", p: <>Fazemos o possível para manter o site no ar, mas podem ocorrer interrupções para manutenção ou por falhas fora do nosso controle.</> },
    { t: "Alterações nos termos", p: <>Podemos atualizar estes termos. A versão em vigor é a publicada nesta página, com a data da última atualização.</> },
    { t: "Contato e foro", p: <>{mail && <>Fale conosco em {mail}. </>}Para qualquer conflito, vale o foro do domicílio do consumidor.</> },
  ];
  const privacy = [
    { t: "Dados que coletamos", p: <>Nome, e-mail e senha (guardada de forma criptografada) ao criar a conta. Histórico de pedidos, acessos ao material e, se você enviar, avaliações. Dados técnicos básicos (como endereço IP e navegador) para segurança do site. Os dados de pagamento são tratados pelo Mercado Pago; nós não guardamos número de cartão.</> },
    { t: "Para que usamos", p: <>Para criar sua conta, processar pedidos, liberar o acesso, prestar suporte, cumprir obrigações legais, prevenir fraude e compartilhamento indevido do material, e melhorar o site.</> },
    { t: "Com quem compartilhamos", p: <>Com o Mercado Pago (pagamento), com os serviços de hospedagem e e-mail que fazem o site funcionar, e com autoridades quando a lei exigir. Não vendemos seus dados.</> },
    { t: "Cookies", p: <>Usamos cookies essenciais para manter você logado e o site funcionando.</> },
    { t: "Por quanto tempo guardamos", p: <>Enquanto sua conta existir e pelo prazo necessário para cumprir obrigações legais e resolver eventuais disputas.</> },
    { t: "Seus direitos (LGPD)", p: <>Você pode pedir confirmação de tratamento, acesso, correção, anonimização, portabilidade, eliminação dos dados e informação sobre compartilhamento, e pode revogar consentimentos.{mail && <> Escreva para {mail}.</>}</> },
    { t: "Segurança", p: <>Adotamos medidas técnicas para proteger seus dados, mas nenhum sistema é totalmente invulnerável.</> },
    { t: "Contato do responsável", p: <>{company || "ConcursoAprova"}{mail && <> — {mail}</>}</> },
  ];
  return { terms, privacy };
}

function Block({ prefix, items }) {
  return (
    <ol className="space-y-8 mt-8">
      {items.map((s, i) => (
        <li key={s.t} id={`${prefix}-${i + 1}`} className="scroll-mt-28" data-testid={`${prefix}-${i + 1}`}>
          <h3 className="font-display font-bold text-xl text-slate-900">{i + 1}. {s.t}</h3>
          <p className="mt-2 text-base leading-relaxed text-slate-700">{s.p}</p>
        </li>
      ))}
    </ol>
  );
}

function Index({ prefix, items }) {
  return (
    <ol className="space-y-1.5 text-base">
      {items.map((s, i) => (
        <li key={s.t}><a href={`#${prefix}-${i + 1}`} className="text-blue-800 hover:underline">{i + 1}. {s.t}</a></li>
      ))}
    </ol>
  );
}

export default function TermsPage() {
  const { company, support_email: email } = useSiteContact();
  const { hash } = useLocation();
  const { terms, privacy } = buildSections(company, email);

  useEffect(() => {
    if (!hash) return;
    const t = setTimeout(() => document.getElementById(hash.slice(1))?.scrollIntoView(), 80);
    return () => clearTimeout(t);
  }, [hash, company, email]);

  return (
    <div className="bg-white" data-testid="terms-page">
      <div className="mx-auto max-w-[760px] px-4 sm:px-6 py-12 sm:py-16">
        <div className="text-xs font-mono font-bold uppercase tracking-[0.2em] text-blue-800">Documentos legais</div>
        <h1 className="font-display text-4xl sm:text-5xl font-black tracking-tight text-slate-900 mt-3">Termos de uso e política de privacidade</h1>
        <p className="mt-4 text-base text-slate-600" data-testid="terms-updated">Última atualização: {LAST_UPDATE}</p>

        <nav aria-label="Índice" className="mt-10 border border-slate-200 bg-slate-50 rounded-md p-6" data-testid="terms-index">
          <div className="font-display font-bold text-lg text-slate-900">Índice</div>
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-6">
            <div>
              <a href="#termos" className="font-bold text-slate-900 hover:underline block mb-2">Termos de uso</a>
              <Index prefix="termos" items={terms} />
            </div>
            <div>
              <a href="#privacidade" className="font-bold text-slate-900 hover:underline block mb-2" data-testid="index-privacidade">Política de privacidade</a>
              <Index prefix="privacidade" items={privacy} />
            </div>
          </div>
        </nav>

        <section id="termos" className="scroll-mt-28 mt-14" data-testid="terms-section">
          <h2 className="font-display text-3xl font-black tracking-tight text-slate-900 border-b-2 border-slate-900 pb-3">Termos de uso</h2>
          <Block prefix="termos" items={terms} />
        </section>

        <section id="privacidade" className="scroll-mt-28 mt-16" data-testid="privacy-section">
          <h2 className="font-display text-3xl font-black tracking-tight text-slate-900 border-b-2 border-slate-900 pb-3">Política de privacidade</h2>
          <Block prefix="privacidade" items={privacy} />
        </section>

        <div className="mt-14 pt-6 border-t border-slate-200 text-base">
          <Link to="/" className="font-bold text-blue-800 hover:underline">← Voltar ao início</Link>
        </div>
      </div>
    </div>
  );
}
