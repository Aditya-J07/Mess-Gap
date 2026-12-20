import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { History as HistoryIcon, ArrowRight, SkipForward, ShoppingBag } from 'lucide-react';
import { api } from '../api';
import type { MealSkip, OrderRecord } from '../types';

export const HistoryPage: React.FC = () => {
  const [skips, setSkips] = useState<MealSkip[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const [s, o] = await Promise.all([api.getSkips(), api.getOrders()]);
        if (!active) return;
        setSkips(s.skips);
        setOrders(o.orders);
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A] flex items-center gap-2">
          <HistoryIcon className="w-7 h-7 text-[#FF6B2C]" />
          Skip & Order History
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Your private record of skipped mess meals and Plan B orders.
        </p>
      </div>

      {loading ? (
        <div className="py-12 text-center text-sm text-slate-500">Loading history...</div>
      ) : (
        <div className="grid lg:grid-cols-2 gap-6">
          <section className="bg-white rounded-3xl p-6 border border-orange-100 shadow-sm space-y-4">
            <h2 className="font-display text-lg font-bold text-[#0F172A] flex items-center gap-2">
              <ShoppingBag className="w-5 h-5 text-[#FF6B2C]" />
              Plan B Orders ({orders.length})
            </h2>

            {orders.length === 0 ? (
              <p className="text-sm text-slate-500 bg-[#FFF9F2] p-5 rounded-2xl">
                No orders placed yet.
              </p>
            ) : (
              <div className="space-y-3">
                {orders.map((ord) => (
                  <Link
                    key={ord.id}
                    to={`/orders/${ord.id}`}
                    className="block rounded-2xl p-4 bg-[#FFF9F2] border border-orange-100 hover:border-orange-300"
                  >
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span className="text-[#EA580C]">
                        {ord.isSimulated ? 'Simulated' : 'Live'} • {ord.status}
                      </span>
                      <span>₹{ord.totalInr}</span>
                    </div>
                    <div className="font-display font-bold text-base text-[#0F172A] mt-1">
                      {ord.restaurantName}
                    </div>
                    <div className="text-xs text-slate-500 flex items-center justify-between mt-1">
                      <span>{new Date(ord.createdAt).toLocaleString()}</span>
                      <span className="inline-flex items-center gap-1 font-semibold text-[#0F172A]">
                        Track <ArrowRight className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </section>

          <section className="bg-white rounded-3xl p-6 border border-orange-100 shadow-sm space-y-4">
            <h2 className="font-display text-lg font-bold text-[#0F172A] flex items-center gap-2">
              <SkipForward className="w-5 h-5 text-[#FF6B2C]" />
              Skipped Mess Meals ({skips.length})
            </h2>

            {skips.length === 0 ? (
              <p className="text-sm text-slate-500 bg-[#FFF9F2] p-5 rounded-2xl">
                No mess meals skipped yet.
              </p>
            ) : (
              <div className="space-y-3">
                {skips.map((sk) => (
                  <div
                    key={sk.id}
                    className="rounded-2xl p-4 bg-[#FFF9F2] border border-orange-100"
                  >
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span className="text-[#0F172A]">{sk.mealType}</span>
                      <span className="text-[#EA580C]">Budget: ₹{sk.budgetInr}</span>
                    </div>
                    <div className="text-sm font-medium text-slate-700 mt-1 capitalize">
                      Reason: {sk.reason}
                    </div>
                    {sk.notes && <p className="text-xs text-slate-500 mt-0.5">{sk.notes}</p>}
                    <div className="text-[11px] text-slate-400 mt-1">
                      {sk.mealDate} • {sk.isDemo ? 'Demo Session' : 'Standard'}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
};
