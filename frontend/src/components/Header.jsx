import { Link, NavLink, useNavigate, useLocation } from "react-router-dom";
import { api, brl } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { User as UserIcon, LogOut, LayoutDashboard, Menu, X, ShieldCheck, Lock, BadgeCheck, Search, Wallet, ChevronDown, ShoppingBag, ListChecks, Gift } from "lucide-react";
import { SiteSearch } from "@/components/SiteSearch";
import { useEffect, useRef, useState } from "react";
import { Logo } from "@/components/Logo";

const navCls = ({ isActive }) =>
  `relative text-sm font-semibold py-2 transition-colors ${isActive ? "text-slate-900 after:absolute after:left-0 after:right-0 after:-bottom-0.5 after:h-0.5 after:bg-amber-400" : "text-slate-600 hover:text-slate-900"}`;

function WalletBadge({ compact = false, onClick }) {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const [balance, setBalance] = useState(null);

  useEffect(() => {
    if (!user) { setBalance(null); return undefined; }
    const load = () => api.get("/wallet/summary").then((r) => setBalance(r.data.balance)).catch(() => {});
    load();
    window.addEventListener("wallet-updated", load);
    return () => window.removeEventListener("wallet-updated", load);
  }, [user, pathname]);

  if (!user || balance === null) return null;
  return (
    <Link to="/saldo" onClick={onClick} className={`font-bold text-slate-900 bg-amber-100 hover:bg-amber-200 border border-amber-300 flex items-center gap-1.5 transition-colors ${compact ? "text-xs px-2 py-1.5" : "text-sm px-3 py-1.5"}`} data-testid={compact ? "header-balance-compact" : "header-balance-button"}>
      {!compact && <Wallet className="h-4 w-4" aria-hidden="true" />} {!compact && "Saldo:"} <span data-testid={compact ? "header-balance-compact-value" : "header-balance-value"}>{brl(balance)}</span>
    </Link>
  );
}

function AccountMenu({ user }) {
  const [open, setOpen] = useState(false);
  const ref = useRef();
  const { pathname } = useLocation();
  useEffect(() => { setOpen(false); }, [pathname]);
  useEffect(() => {
    const close = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);
  const item = "flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-amber-50 hover:text-slate-900";
  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen(!open)} aria-expanded={open} aria-haspopup="menu" aria-label="Minha conta" className="flex items-center gap-2 text-sm text-slate-700 hover:text-slate-900" data-testid="header-user-name">
        <span className="h-8 w-8 bg-slate-900 text-amber-400 grid place-items-center shrink-0"><UserIcon className="h-4 w-4" /></span>
        <span className="hidden xl:block max-w-[110px] truncate" title={user.name}>{user.name}</span>
        <ChevronDown className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden="true" />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-full mt-2 w-56 bg-white border border-slate-200 shadow-[0_24px_48px_-16px_rgba(15,23,42,0.35)] z-50" data-testid="account-menu">
          <div className="px-4 py-3 border-b border-slate-100 text-xs text-slate-500 break-all">{user.name}</div>
          <NavLink to="/pedidos" className={item} data-testid="nav-orders"><ShoppingBag className="h-4 w-4" aria-hidden="true" /> Meus pedidos</NavLink>
          <NavLink to="/meus-simulados" className={item} data-testid="nav-my-simulados"><ListChecks className="h-4 w-4" aria-hidden="true" /> Meus simulados</NavLink>
          <NavLink to="/saldo" className={item} data-testid="nav-referral"><Gift className="h-4 w-4" aria-hidden="true" /> Indique e ganhe</NavLink>
          {user.role === "admin" && (
            <Link to="/donaspainel" className={`${item} text-amber-700 border-t border-slate-100`} data-testid="nav-admin"><LayoutDashboard className="h-4 w-4" aria-hidden="true" /> Painel admin</Link>
          )}
        </div>
      )}
    </div>
  );
}

export function Header() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  const handleLogout = async () => {
    navigate("/", { replace: true });
    await logout();
  };

  return (
    <>
      <div className="bg-slate-950 text-slate-300 border-b border-white/5" data-testid="top-utility-bar">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 h-9 flex items-center justify-between text-[11px] font-mono uppercase tracking-[0.14em]">
          <span className="flex items-center gap-2"><BadgeCheck className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" /> Material atualizado · Editais 2026</span>
          <span className="hidden sm:flex items-center gap-5">
            <span className="flex items-center gap-1.5"><Lock className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" /> Pagamento seguro · PIX e cartão</span>
            <span className="flex items-center gap-1.5"><ShieldCheck className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" /> Garantia de 7 dias</span>
          </span>
        </div>
      </div>
      <header className="sticky top-0 z-40 w-full bg-white/95 backdrop-blur-md border-b border-slate-200 shadow-[0_1px_3px_rgba(15,23,42,0.05)]" data-testid="site-header">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between gap-2 sm:gap-4 xl:gap-6 h-16 sm:h-20">
            <Link to="/" className="flex items-center shrink-0" data-testid="brand-link">
              <Logo variant="full" theme="light" />
            </Link>

            <div className="hidden xl:block flex-1 min-w-[160px] max-w-md">
              <SiteSearch testid="header-search" />
            </div>

            <nav className="hidden lg:flex items-center gap-5 xl:gap-6 shrink-0">
              <NavLink to="/" end className={navCls} data-testid="nav-home">Início</NavLink>
              <NavLink to="/apostilas" className={navCls} data-testid="nav-catalog">Apostilas</NavLink>
              <NavLink to="/simulados" className={navCls} data-testid="nav-simulados">Simulados</NavLink>
              <NavLink to="/bancas" className={navCls} data-testid="nav-bancas">Bancas</NavLink>
              <NavLink to="/faq" className={navCls} data-testid="nav-faq">FAQ</NavLink>
              {!user && <NavLink to="/saldo" className={navCls} data-testid="nav-referral">Indique e ganhe</NavLink>}
            </nav>

            <div className="hidden lg:flex items-center gap-3 xl:gap-4 shrink-0">
              {user ? (
                <>
                  <WalletBadge />
                  <AccountMenu user={user} />
                  <button onClick={handleLogout} className="text-sm font-semibold text-slate-600 hover:text-red-600 flex items-center gap-1 transition-colors" data-testid="logout-button">
                    <LogOut className="h-4 w-4" /> Sair
                  </button>
                </>
              ) : (
                <>
                  <Link to="/login" className="text-sm font-semibold text-slate-700 hover:text-slate-900 transition-colors" data-testid="login-link">Entrar</Link>
                  <Link to="/cadastro" className="bg-slate-900 hover:bg-amber-400 text-white hover:text-slate-900 text-sm font-bold px-5 py-2.5 transition-colors focus:outline-none focus:ring-2 focus:ring-amber-400 focus:ring-offset-2" data-testid="register-link">
                    Criar conta
                  </Link>
                </>
              )}
            </div>

            <div className="flex items-center gap-1 xl:hidden">
              <span className="lg:hidden max-[379px]:hidden"><WalletBadge compact /></span>
              <button className="p-2" onClick={() => { setSearchOpen(!searchOpen); setOpen(false); }} aria-label="Buscar" data-testid="mobile-search-toggle">
                {searchOpen ? <X className="h-5 w-5" /> : <Search className="h-5 w-5" />}
              </button>
              <button className="lg:hidden p-2" onClick={() => { setOpen(!open); setSearchOpen(false); }} aria-label="Abrir menu" data-testid="mobile-menu-toggle">
                {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
              </button>
            </div>
          </div>
        </div>

        {searchOpen && (
          <div className="xl:hidden border-t border-slate-200 bg-white px-4 py-3" data-testid="mobile-search-panel">
            <SiteSearch testid="mobile-search" autoFocus onNavigate={() => setSearchOpen(false)} />
          </div>
        )}

        {open && (
          <div className="lg:hidden border-t border-slate-200 bg-white" data-testid="mobile-menu">
            <div className="px-4 py-2 flex flex-col [&>a]:py-3 [&>a]:border-b [&>a]:border-slate-100 [&>button]:py-3">
              {user && <div className="py-3 border-b border-slate-100 flex"><WalletBadge onClick={() => setOpen(false)} /></div>}
              <Link to="/" onClick={() => setOpen(false)} className="text-sm font-semibold">Início</Link>
              <Link to="/apostilas" onClick={() => setOpen(false)} className="text-sm font-semibold">Apostilas</Link>
              <Link to="/simulados" onClick={() => setOpen(false)} className="text-sm font-semibold" data-testid="mobile-nav-simulados">Simulados</Link>
              <Link to="/bancas" onClick={() => setOpen(false)} className="text-sm font-semibold" data-testid="mobile-nav-bancas">Bancas</Link>
              <Link to="/faq" onClick={() => setOpen(false)} className="text-sm font-semibold">FAQ</Link>
              {user && <Link to="/pedidos" onClick={() => setOpen(false)} className="text-sm font-semibold">Meus pedidos</Link>}
              {user && <Link to="/meus-simulados" onClick={() => setOpen(false)} className="text-sm font-semibold" data-testid="mobile-nav-my-simulados">Meus simulados</Link>}
              <Link to="/saldo" onClick={() => setOpen(false)} className="text-sm font-semibold text-amber-700" data-testid="mobile-nav-wallet">Indique e ganhe 20%</Link>
              {user?.role === "admin" && <Link to="/donaspainel" onClick={() => setOpen(false)} className="text-sm font-semibold text-amber-700">Admin</Link>}
              {user ? (
                <button onClick={() => { handleLogout(); setOpen(false); }} className="text-left text-sm font-semibold text-red-600">Sair</button>
              ) : (
                <>
                  <Link to="/login" onClick={() => setOpen(false)} className="text-sm font-semibold">Entrar</Link>
                  <Link to="/cadastro" onClick={() => setOpen(false)} className="bg-slate-900 text-white text-sm font-bold px-4 py-3 text-center">Criar conta</Link>
                </>
              )}
            </div>
          </div>
        )}
      </header>
    </>
  );
}
