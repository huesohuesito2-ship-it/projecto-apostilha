import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { User as UserIcon, LogOut, LayoutDashboard, Menu, X } from "lucide-react";
import { useState } from "react";
import { Logo } from "@/components/Logo";

export function Header() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate("/");
  };

  return (
    <header className="sticky top-0 z-40 w-full bg-white border-b border-slate-200" data-testid="site-header">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-20">
          <Link to="/" className="flex items-center" data-testid="brand-link">
            <Logo variant="full" theme="light" />
          </Link>

          <nav className="hidden md:flex items-center gap-8">
            <Link to="/" className="text-sm font-semibold text-slate-700 hover:text-slate-900" data-testid="nav-home">Início</Link>
            <Link to="/apostilas" className="text-sm font-semibold text-slate-700 hover:text-slate-900" data-testid="nav-catalog">Apostilas</Link>
            <Link to="/faq" className="text-sm font-semibold text-slate-700 hover:text-slate-900" data-testid="nav-faq">FAQ</Link>
            {user && (
              <Link to="/pedidos" className="text-sm font-semibold text-slate-700 hover:text-slate-900" data-testid="nav-orders">Meus Pedidos</Link>
            )}
            {user?.role === "admin" && (
              <Link to="/donaspainel" className="text-sm font-semibold text-amber-600 hover:text-amber-700 flex items-center gap-1" data-testid="nav-admin">
                <LayoutDashboard className="h-4 w-4" /> Admin
              </Link>
            )}
          </nav>

          <div className="hidden md:flex items-center gap-3">
            {user ? (
              <>
                <span className="text-sm text-slate-600 flex items-center gap-2" data-testid="header-user-name">
                  <UserIcon className="h-4 w-4" /> {user.name}
                </span>
                <button onClick={handleLogout} className="text-sm font-semibold text-slate-700 hover:text-red-600 flex items-center gap-1" data-testid="logout-button">
                  <LogOut className="h-4 w-4" /> Sair
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className="text-sm font-semibold text-slate-700 hover:text-slate-900" data-testid="login-link">Entrar</Link>
                <Link to="/cadastro" className="bg-slate-900 hover:bg-black text-white text-sm font-bold px-4 py-2 transition-colors" data-testid="register-link">
                  Criar conta
                </Link>
              </>
            )}
          </div>

          <button className="md:hidden" onClick={() => setOpen(!open)} data-testid="mobile-menu-toggle">
            {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </div>
      </div>

      {open && (
        <div className="md:hidden border-t border-slate-200 bg-white" data-testid="mobile-menu">
          <div className="px-4 py-4 flex flex-col gap-3">
            <Link to="/" onClick={() => setOpen(false)} className="text-sm font-semibold">Início</Link>
            <Link to="/apostilas" onClick={() => setOpen(false)} className="text-sm font-semibold">Apostilas</Link>
            {user && <Link to="/pedidos" onClick={() => setOpen(false)} className="text-sm font-semibold">Meus Pedidos</Link>}
            {user?.role === "admin" && <Link to="/donaspainel" onClick={() => setOpen(false)} className="text-sm font-semibold text-amber-600">Admin</Link>}
            {user ? (
              <button onClick={() => { handleLogout(); setOpen(false); }} className="text-left text-sm font-semibold text-red-600">Sair</button>
            ) : (
              <>
                <Link to="/login" onClick={() => setOpen(false)} className="text-sm font-semibold">Entrar</Link>
                <Link to="/cadastro" onClick={() => setOpen(false)} className="text-sm font-semibold text-amber-600">Criar conta</Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
