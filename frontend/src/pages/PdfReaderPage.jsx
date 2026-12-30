import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { api, API } from "@/lib/api";
import { Download, ArrowLeft, ShieldCheck, Loader2 } from "lucide-react";

export default function PdfReaderPage() {
  const { apostilaId } = useParams();
  const [apostila, setApostila] = useState(null);
  const [loading, setLoading] = useState(true);
  const token = localStorage.getItem("auth_token");
  const pdfUrl = `${API}/files/pdf/${apostilaId}?token=${encodeURIComponent(token || "")}`;

  useEffect(() => {
    api.get(`/apostilas/${apostilaId}`).then((r) => setApostila(r.data)).catch(() => {}).finally(() => setLoading(false));
  }, [apostilaId]);

  const download = async () => {
    try {
      const res = await fetch(pdfUrl, { credentials: "include" });
      if (!res.ok) throw new Error("Falha ao baixar");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${apostila?.title || "apostila"}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (e) {
      alert("Erro ao baixar PDF: " + e.message);
    }
  };

  if (loading) return <div className="min-h-screen grid place-items-center"><Loader2 className="h-8 w-8 animate-spin text-slate-400" /></div>;

  return (
    <div className="bg-slate-900 min-h-screen flex flex-col" data-testid="pdf-reader">
      <header className="bg-slate-900 border-b border-white/10 text-white px-4 py-3 flex items-center justify-between gap-4">
        <Link to="/pedidos" className="text-sm text-slate-300 hover:text-white inline-flex items-center gap-1" data-testid="reader-back">
          <ArrowLeft className="h-4 w-4" /> Meus Pedidos
        </Link>
        <div className="hidden sm:flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-blue-400" />
          <span className="text-xs font-mono uppercase tracking-wider text-slate-400">PDF protegido com marca d'água</span>
        </div>
        <div className="flex items-center gap-3">
          <span className="hidden md:block font-display font-bold text-white text-sm">{apostila?.title}</span>
          <button onClick={download} className="bg-blue-700 hover:bg-blue-800 text-white font-bold px-4 py-2 text-sm inline-flex items-center gap-2 transition-colors rounded-md" data-testid="reader-download">
            <Download className="h-4 w-4" /> Baixar
          </button>
        </div>
      </header>
      <div className="flex-1 bg-slate-800">
        <iframe
          src={pdfUrl}
          title={apostila?.title || "Apostila"}
          className="w-full h-full border-0"
          style={{ minHeight: "calc(100vh - 56px)" }}
          data-testid="pdf-iframe"
        />
      </div>
    </div>
  );
}
