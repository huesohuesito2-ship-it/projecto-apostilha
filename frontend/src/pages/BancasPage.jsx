import { Link } from "react-router-dom";
import { ArrowRight, Target, Gauge, MapPin, Lightbulb, Info } from "lucide-react";
import { BANCAS, COMO_USAR } from "@/data/bancas";

export default function BancasPage() {
  return (
    <div className="bg-white min-h-screen" data-testid="bancas-page">
      <section className="bg-slate-900 text-white py-14 sm:py-16 border-b border-white/10 relative overflow-hidden">
        <div className="absolute inset-0 bg-grid-dark opacity-50"></div>
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-xs font-mono uppercase tracking-[0.2em] text-blue-400 mb-3">Guia · Bancas organizadoras</div>
          <h1 className="font-display text-4xl lg:text-6xl font-black tracking-tighter max-w-3xl">Conheça as principais bancas de concursos do Brasil.</h1>
          <p className="text-slate-300 mt-5 max-w-3xl leading-relaxed">
            Duas pessoas com o mesmo conteúdo na cabeça podem ter resultados bem diferentes numa prova, e o motivo costuma ser a banca. Cada organizadora tem um jeito próprio de montar as questões, de pontuar, de testar a lei e de interpretar um texto. Conhecer esse jeito antes de estudar economiza tempo e evita erro de desatenção.
          </p>
          <div className="flex flex-wrap gap-2 mt-8" role="navigation" aria-label="Ir para a banca" data-testid="bancas-index">
            {BANCAS.map((b) => (
              <a key={b.id} href={`#${b.id}`} className="px-3.5 py-2 text-xs font-bold uppercase tracking-wider bg-white/10 hover:bg-blue-800 hover:text-white transition-colors rounded-md" data-testid={`banca-chip-${b.id}`}>
                {b.nome}
              </a>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 lg:grid-cols-2 gap-6">
        {BANCAS.map((b) => (
          <article key={b.id} id={b.id} className="border border-slate-200 bg-white p-6 sm:p-7 scroll-mt-28 flex flex-col" data-testid={`banca-${b.id}`}>
            <header>
              <div className="text-[10px] font-mono uppercase tracking-[0.2em] text-slate-500">{b.sub}</div>
              <h2 className="font-display text-3xl font-black tracking-tight text-slate-900 mt-1">{b.nome}</h2>
              <p className="text-slate-700 mt-3 leading-relaxed">{b.resumo}</p>
            </header>
            <dl className="mt-5 space-y-4 text-sm">
              <Item icon={Target} label="Como é a prova" text={b.prova} />
              <Item icon={Gauge} label="Nível" text={b.nivel} />
              {b.onde && <Item icon={MapPin} label="Onde aparece" text={b.onde} />}
              <Item icon={Lightbulb} label="Dica" text={b.dica} highlight />
            </dl>
            <div className="mt-auto pt-6">
              <Link to={`/apostilas?q=${encodeURIComponent(b.busca)}`} className="inline-flex items-center gap-2 text-sm font-bold text-slate-900 hover:text-blue-700 transition-colors" data-testid={`banca-apostilas-${b.id}`}>
                Ver apostilas para provas da {b.nome} <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </article>
        ))}
      </section>

      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pb-12" data-testid="bancas-compare">
        <div className="text-[11px] font-mono uppercase tracking-[0.2em] text-blue-700">Comparativo rápido</div>
        <h2 className="font-display text-2xl sm:text-3xl font-black tracking-tight text-slate-900 mt-2 mb-6">Lado a lado</h2>
        <div className="hidden md:block border border-slate-200 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                {["Banca", "Formato típico", "Nível geral", "Característica marcante"].map((h) => (
                  <th key={h} className="text-left px-4 py-3 font-mono text-[10px] uppercase tracking-wider text-slate-500">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {BANCAS.map((b) => (
                <tr key={b.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-4 py-3 font-bold text-slate-900"><a href={`#${b.id}`} className="hover:text-blue-700">{b.nome}</a></td>
                  <td className="px-4 py-3 text-slate-700">{b.formato}</td>
                  <td className="px-4 py-3 text-slate-700">{b.nivelCurto}</td>
                  <td className="px-4 py-3 text-slate-700">{b.marca}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="md:hidden space-y-3">
          {BANCAS.map((b) => (
            <div key={b.id} className="border border-slate-200 p-4 text-sm">
              <a href={`#${b.id}`} className="font-display font-black text-lg text-slate-900">{b.nome}</a>
              <div className="mt-2 space-y-1 text-slate-700">
                <div><span className="text-slate-500">Formato:</span> {b.formato}</div>
                <div><span className="text-slate-500">Nível:</span> {b.nivelCurto}</div>
                <div><span className="text-slate-600">Característica:</span> {b.marca}</div>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-slate-50 border-y border-slate-200 py-12" data-testid="bancas-how-to">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <div className="text-[11px] font-mono uppercase tracking-[0.2em] text-blue-700">Passo a passo</div>
          <h2 className="font-display text-2xl sm:text-3xl font-black tracking-tight text-slate-900 mt-2 mb-6">Como usar este guia nos seus estudos</h2>
          <ol className="space-y-3">
            {COMO_USAR.map((t, i) => (
              <li key={i} className="flex items-start gap-4 bg-white border border-slate-200 p-4 rounded-md">
                <span className="h-8 w-8 bg-slate-900 text-blue-400 grid place-items-center font-mono text-xs font-bold shrink-0">{i + 1}</span>
                <span className="text-slate-800 leading-relaxed">{t}</span>
              </li>
            ))}
          </ol>
          <div className="mt-8 flex items-start gap-3 text-xs text-slate-600 leading-relaxed" data-testid="bancas-disclaimer">
            <Info className="h-4 w-4 shrink-0 mt-0.5 text-slate-500" aria-hidden="true" />
            <p><strong>Aviso:</strong> este guia é informativo e independente. As bancas citadas são organizações próprias, e seus nomes pertencem a elas. As características descritas são tendências observadas em provas anteriores e podem mudar de um concurso para outro. O nível de dificuldade é uma tendência geral e pode variar conforme o cargo, o órgão e o edital. Confirme sempre no edital oficial.</p>
          </div>
          <div className="mt-8">
            <Link to="/apostilas" className="inline-flex items-center gap-2 bg-blue-700 hover:bg-blue-800 text-white font-bold px-6 py-3 transition-colors rounded-md" data-testid="bancas-cta-catalog">
              Ver todas as apostilas <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}

function Item({ icon: Icon, label, text, highlight }) {
  return (
    <div className={`flex gap-3 ${highlight ? "bg-blue-50 border border-blue-200 p-3" : ""}`}>
      <Icon className={`h-4 w-4 mt-0.5 shrink-0 ${highlight ? "text-blue-800" : "text-slate-500"}`} aria-hidden="true" />
      <div>
        <dt className="text-[10px] font-mono uppercase tracking-[0.18em] text-slate-500">{label}</dt>
        <dd className="text-slate-800 leading-relaxed mt-0.5">{text}</dd>
      </div>
    </div>
  );
}
