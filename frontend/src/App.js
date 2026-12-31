import { useEffect } from "react";
import { BrowserRouter, Routes, Route, Outlet, useLocation } from "react-router-dom";
import "@/App.css";

import { api } from "@/lib/api";
import { AuthProvider } from "@/contexts/AuthContext";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { ProtectedRoute } from "@/components/ProtectedRoute";

import LandingPage from "@/pages/LandingPage";
import CatalogPage from "@/pages/CatalogPage";
import ApostilaDetailPage from "@/pages/ApostilaDetailPage";
import LoginPage from "@/pages/LoginPage";
import RegisterPage from "@/pages/RegisterPage";
import PaymentPixPage from "@/pages/PaymentPixPage";
import MyOrdersPage from "@/pages/MyOrdersPage";
import AdminGate from "@/pages/AdminGate";
import FAQPage from "@/pages/FAQPage";
import TermsPage from "@/pages/TermsPage";
import BancasPage from "@/pages/BancasPage";
import ForgotPasswordPage from "@/pages/ForgotPasswordPage";
import ResetPasswordPage from "@/pages/ResetPasswordPage";
import VerifyEmailPage from "@/pages/VerifyEmailPage";
import PdfReaderPage from "@/pages/PdfReaderPage";
import SimuladosPage from "@/pages/SimuladosPage";
import SimuladoDetailPage from "@/pages/SimuladoDetailPage";
import SimuladoExamPage from "@/pages/SimuladoExamPage";
import SimuladoResultPage from "@/pages/SimuladoResultPage";
import MySimuladosPage from "@/pages/MySimuladosPage";
import WalletPage from "@/pages/WalletPage";
import ConcursoPage from "@/pages/ConcursoPage";
import RefundRequestPage from "@/pages/RefundRequestPage";

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, [pathname]);
  return null;
}

function RefCapture() {
  const { search } = useLocation();
  useEffect(() => {
    const ref = new URLSearchParams(search).get("ref");
    if (ref) localStorage.setItem("ref_code", ref.toUpperCase().slice(0, 16));
  }, [search]);
  return null;
}

function VisitTracker() {
  const { pathname } = useLocation();
  const ping = () => {
    if (pathname.startsWith("/donaspainel")) return;
    let vid = localStorage.getItem("visitor_id");
    if (!vid) {
      vid = crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2) + Date.now();
      localStorage.setItem("visitor_id", vid);
    }
    api.post("/track/visit", { sid: vid }).catch(() => {});
  };
  useEffect(() => {
    ping();
    const t = setInterval(() => { if (document.visibilityState === "visible") ping(); }, 5 * 60 * 1000);
    return () => clearInterval(t);
    // eslint-disable-next-line
  }, [pathname]);
  return null;
}

function PublicLayout() {
  const loc = useLocation();
  const hideChrome = ["/login", "/cadastro", "/donaspainel", "/esqueci-senha", "/redefinir-senha", "/verificar-email", "/ler", "/prova"]
    .some((p) => loc.pathname.startsWith(p));
  return (
    <>
      {!hideChrome && <Header />}
      <Outlet />
      {!hideChrome && <Footer />}
    </>
  );
}

function App() {
  return (
    <div className="App">
      <AuthProvider>
        <BrowserRouter>
          <ScrollToTop />
          <RefCapture />
          <VisitTracker />
          <Routes>
            <Route element={<PublicLayout />}>
              <Route path="/" element={<LandingPage />} />
              <Route path="/apostilas" element={<CatalogPage />} />
              <Route path="/apostilas/:id" element={<ApostilaDetailPage />} />
              <Route path="/concurso/:slug" element={<ConcursoPage />} />
              <Route path="/concurso/:org/:role" element={<ApostilaDetailPage />} />
              <Route path="/bancas" element={<BancasPage />} />
              <Route path="/faq" element={<FAQPage />} />
              <Route path="/termos" element={<TermsPage />} />
              <Route path="/simulados" element={<SimuladosPage />} />
              <Route path="/simulados/:id" element={<SimuladoDetailPage />} />
              <Route path="/prova/:attemptId" element={<ProtectedRoute><SimuladoExamPage /></ProtectedRoute>} />
              <Route path="/resultado/:attemptId" element={<ProtectedRoute><SimuladoResultPage /></ProtectedRoute>} />
              <Route path="/meus-simulados" element={<ProtectedRoute><MySimuladosPage /></ProtectedRoute>} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/cadastro" element={<RegisterPage />} />
              <Route path="/esqueci-senha" element={<ForgotPasswordPage />} />
              <Route path="/verificar-email" element={<VerifyEmailPage />} />
              <Route path="/redefinir-senha" element={<ResetPasswordPage />} />
              <Route path="/pagamento/:orderId" element={<ProtectedRoute><PaymentPixPage /></ProtectedRoute>} />
              <Route path="/saldo" element={<ProtectedRoute><WalletPage /></ProtectedRoute>} />
              <Route path="/pedidos" element={<ProtectedRoute><MyOrdersPage /></ProtectedRoute>} />
              <Route path="/reembolso/:orderId" element={<ProtectedRoute><RefundRequestPage /></ProtectedRoute>} />
              <Route path="/ler/:apostilaId" element={<ProtectedRoute><PdfReaderPage /></ProtectedRoute>} />
              <Route path="/donaspainel" element={<AdminGate />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </div>
  );
}

export default App;
