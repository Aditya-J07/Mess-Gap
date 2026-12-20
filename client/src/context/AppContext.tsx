import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from '../api';
import type { CartSummary, MealType, StudentProfile, SwiggyStatus } from '../types';

interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  text: string;
}

interface AppContextValue {
  profile: StudentProfile | null;
  cart: CartSummary | null;
  swiggyStatus: SwiggyStatus | null;
  loading: boolean;
  activeSkipId: string | null;
  activeBudgetInr: number;
  activeMealType: MealType;
  setActiveSkipId: (id: string | null) => void;
  setActiveBudgetInr: (budget: number) => void;
  setActiveMealType: (meal: MealType) => void;
  refreshSession: () => Promise<void>;
  refreshCart: () => Promise<void>;
  setProfile: React.Dispatch<React.SetStateAction<StudentProfile | null>>;
  setCart: React.Dispatch<React.SetStateAction<CartSummary | null>>;
  notify: (text: string, type?: 'success' | 'error' | 'info') => void;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [cart, setCart] = useState<CartSummary | null>(null);
  const [swiggyStatus, setSwiggyStatus] = useState<SwiggyStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeSkipId, setActiveSkipId] = useState<string | null>(null);
  const [activeBudgetInr, setActiveBudgetInr] = useState(150);
  const [activeMealType, setActiveMealType] = useState<MealType>('Dinner');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const notify = useCallback((text: string, type: 'success' | 'error' | 'info' = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev, { id, type, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3500);
  }, []);

  const refreshCart = useCallback(async () => {
    try {
      const { cart: nextCart } = await api.getCart();
      setCart(nextCart);
    } catch {
      // ignore if session deleted
    }
  }, []);

  const refreshSession = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.bootstrapSession();
      setProfile(res.profile);
      setSwiggyStatus(res.swiggyStatus);
      setActiveBudgetInr(res.profile.defaultBudgetInr || 150);
      const cartRes = await api.getCart();
      setCart(cartRes.cart);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to initialize session', 'error');
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    void refreshSession();
  }, [refreshSession]);

  return (
    <AppContext.Provider
      value={{
        profile,
        cart,
        swiggyStatus,
        loading,
        activeSkipId,
        activeBudgetInr,
        activeMealType,
        setActiveSkipId,
        setActiveBudgetInr,
        setActiveMealType,
        refreshSession,
        refreshCart,
        setProfile,
        setCart,
        notify
      }}
    >
      {children}
      <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full px-4 sm:px-0 pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            role="status"
            className={`pointer-events-auto rounded-xl px-4 py-3 text-sm font-medium shadow-lg border animate-fade-up ${
              t.type === 'success'
                ? 'bg-emerald-950 text-emerald-50 border-emerald-700'
                : t.type === 'error'
                  ? 'bg-red-950 text-red-50 border-red-700'
                  : 'bg-[#0F172A] text-white border-slate-700'
            }`}
          >
            {t.text}
          </div>
        ))}
      </div>
    </AppContext.Provider>
  );
};

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
