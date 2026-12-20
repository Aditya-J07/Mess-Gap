import React, { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import {
  UtensilsCrossed,
  LayoutDashboard,
  CalendarDays,
  Compass,
  ShoppingBag,
  History,
  User,
  ShieldCheck,
  Menu,
  X,
  Sparkles
} from 'lucide-react';
import { useApp } from '../context/AppContext';

export const Layout: React.FC = () => {
  const { cart, swiggyStatus } = useApp();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const cartCount = cart?.data?.items?.reduce((sum, item) => sum + item.quantity, 0) ?? 0;

  const navItems = [
    { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/mess-menu', label: 'Mess Menu', icon: CalendarDays },
    { to: '/discover', label: 'Discover', icon: Compass },
    { to: '/history', label: 'History', icon: History },
    { to: '/profile', label: 'Profile', icon: User },
    { to: '/privacy', label: 'Privacy', icon: ShieldCheck }
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#FFF9F2] text-[#0F172A]">
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-orange-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2.5 shrink-0">
            <div className="w-9 h-9 rounded-xl bg-[#FF6B2C] text-white flex items-center justify-center shadow-sm">
              <UtensilsCrossed className="w-5 h-5" />
            </div>
            <div>
              <span className="font-display font-extrabold text-lg tracking-tight text-[#0F172A]">
                Mess Gap
              </span>
              <span className="hidden sm:inline-block ml-2 text-[11px] font-medium px-2 py-0.5 rounded-full bg-orange-50 text-[#EA580C] border border-orange-200">
                {swiggyStatus?.modeLabel ?? 'Swiggy MCP unavailable'}
              </span>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-orange-50 text-[#EA580C]'
                        : 'text-slate-600 hover:text-[#0F172A] hover:bg-slate-50'
                    }`
                  }
                >
                  <Icon className="w-4 h-4" />
                  {item.label}
                </NavLink>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            <a
              href="/demo/"
              className="inline-flex items-center gap-1.5 rounded-xl border border-orange-200 bg-orange-50 px-3 py-2 text-sm font-semibold text-[#EA580C] hover:bg-orange-100"
            >
              <Sparkles className="h-4 w-4" />
              Demo Mode
            </a>
            <Link
              to="/cart"
              className="relative flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#0F172A] text-white text-sm font-semibold hover:bg-slate-800 transition-colors"
            >
              <ShoppingBag className="w-4 h-4 text-[#FF6B2C]" />
              <span className="hidden sm:inline">Cart</span>
              {cartCount > 0 && (
                <span className="inline-flex items-center justify-center min-w-5 h-5 px-1.5 text-xs font-bold rounded-full bg-[#FF6B2C] text-white">
                  {cartCount}
                </span>
              )}
            </Link>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              className="md:hidden p-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="md:hidden border-t border-orange-100 bg-white px-4 py-3 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium ${
                      isActive
                        ? 'bg-orange-50 text-[#EA580C]'
                        : 'text-slate-700 hover:bg-slate-50'
                    }`
                  }
                >
                  <Icon className="w-4 h-4" />
                  {item.label}
                </NavLink>
              );
            })}
          </div>
        )}
      </header>

      {swiggyStatus && !swiggyStatus.authenticated && (
        <a
          href="/demo/"
          role="status"
          className="fixed bottom-5 right-4 z-50 max-w-xs rounded-xl border border-orange-200 bg-white p-3 text-sm shadow-lg hover:border-orange-400"
        >
          <span className="block font-semibold text-slate-900">
            MCP is not connected. Try Demo Mode.
          </span>
          <span className="mt-1 block text-xs text-[#EA580C]">Click to open the existing demo</span>
        </a>
      )}

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8">
        <Outlet />
      </main>

      <footer className="border-t border-orange-100 bg-white mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-500">
          <div className="space-y-1">
            <p className="font-semibold text-[#0F172A] flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#FF6B2C]" />
              Mess Gap — Know the meal. Choose your Plan B.
            </p>
            <p>
              Mess Gap is an independent student meal-planning app. Orders and food data are provided
              by Swiggy MCP when production access is configured.
            </p>
          </div>
          <div className="flex items-center gap-4">
            <Link to="/privacy" className="hover:text-[#0F172A] underline">
              Privacy & Data Rights
            </Link>
            <Link to="/profile" className="hover:text-[#0F172A] underline">
              Swiggy MCP Status
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
};
