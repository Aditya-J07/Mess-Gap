import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { History as HistoryIcon, ArrowRight, SkipForward, ShoppingBag } from 'lucide-react';
import { api } from '../api';
import { useApp } from '../context/AppContext';
import type { MealSkip, SwiggyAddress } from '../types';

const SAVED_ADDRESS_KEY = 'mess-gap-swiggy-address';

export const HistoryPage: React.FC = () => {
  const { swiggyStatus, notify } = useApp();
  const [skips, setSkips] = useState<MealSkip[]>([]);
  const [addresses, setAddresses] = useState<SwiggyAddress[]>([]);
  const [orders, setOrders] = useState<Array<Record<string, unknown>>>([]);
  const [addressId, setAddressId] = useState(
    () => window.localStorage.getItem(SAVED_ADDRESS_KEY) || ''
  );
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    void Promise.all([
      api.getSkips(),
      swiggyStatus?.authenticated ? api.getSwiggyAddresses() : Promise.resolve(null)
    ])
      .then(([skipResult, addressResult]) => {
        if (!active) return;
        setSkips(skipResult.skips);
        const saved = addressResult?.addresses.addresses || [];
        setAddresses(saved);
        if (saved.length === 1 && !addressId) {
          setAddressId(saved[0].id);
          window.localStorage.setItem(SAVED_ADDRESS_KEY, saved[0].id);
        }
      })
      .catch((error: unknown) => {
        if (active) notify(error instanceof Error ? error.message : 'Could not load history.', 'error');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [addressId, notify, swiggyStatus?.authenticated]);

  useEffect(() => {
    if (!addressId || !swiggyStatus?.authenticated) {
      setOrders([]);
      return;
    }
    let active = true;
    void api
      .getOrders(addressId)
      .then(({ orders: result }) => {
        if (!active) return;
        setOrders(Array.isArray(result.orders) ? result.orders : []);
      })
      .catch((error: unknown) => {
        if (active) notify(error instanceof Error ? error.message : 'Could not load Swiggy order history.', 'error');
      });
    return () => {
      active = false;
    };
  }, [addressId, notify, swiggyStatus?.authenticated]);

  if (loading) return <p className="py-12 text-center text-sm text-slate-500">Loading history...</p>;

  return (
    <div className="space-y-6">
      <header>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A] flex items-center gap-2">
          <HistoryIcon className="w-7 h-7 text-[#FF6B2C]" />
          Skip & Order History
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Swiggy order history is fetched live and is not stored as invented local orders.
        </p>
      </header>

      <div className="grid lg:grid-cols-2 gap-6">
        <section className="bg-white rounded-3xl p-6 border border-orange-100 shadow-sm space-y-4">
          <h2 className="font-display text-lg font-bold flex items-center gap-2">
            <ShoppingBag className="w-5 h-5 text-[#FF6B2C]" />
            Swiggy Orders
          </h2>
          {swiggyStatus?.authenticated && (
            <label className="block text-xs font-semibold text-slate-600">
              Address for Swiggy order history
              <select
                value={addressId}
                onChange={(event) => {
                  setAddressId(event.target.value);
                  window.localStorage.setItem(SAVED_ADDRESS_KEY, event.target.value);
                }}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white p-2.5 text-sm"
              >
                <option value="">Select a saved address</option>
                {addresses.map((saved) => <option key={saved.id} value={saved.id}>{saved.addressLine}</option>)}
              </select>
            </label>
          )}
          {!swiggyStatus?.authenticated ? (
            <p className="rounded-2xl bg-slate-50 p-5 text-sm text-slate-600">
              Connect your Swiggy account to view live order history.
            </p>
          ) : !addressId ? (
            <p className="rounded-2xl bg-slate-50 p-5 text-sm text-slate-600">
              Select an address to request your Swiggy order history.
            </p>
          ) : orders.length === 0 ? (
            <p className="rounded-2xl bg-slate-50 p-5 text-sm text-slate-600">
              Swiggy returned no orders for this history query.
            </p>
          ) : (
            <div className="space-y-3">
              {orders.map((order, index) => {
                const id = typeof order.orderId === 'string' ? order.orderId : '';
                return (
                  <Link key={id || index} to={`/orders/${encodeURIComponent(id)}`} className="block rounded-2xl p-4 bg-[#FFF9F2] border border-orange-100">
                    <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[#EA580C]">
                      <span>{String(order.orderStatus || order.orderDeliveryStatus || 'Status unavailable')}</span>
                      <span>{String(order.orderTotal || '')}</span>
                    </div>
                    <p className="mt-1 font-display font-bold">{String(order.restaurantName || 'Swiggy order')}</p>
                    <p className="mt-1 text-xs text-slate-500">{String(order.orderedTime || '')}</p>
                    {id && <span className="mt-2 inline-flex items-center gap-1 text-xs font-semibold">Track <ArrowRight className="h-3.5 w-3.5" /></span>}
                  </Link>
                );
              })}
            </div>
          )}
        </section>

        <section className="bg-white rounded-3xl p-6 border border-orange-100 shadow-sm space-y-4">
          <h2 className="font-display text-lg font-bold flex items-center gap-2">
            <SkipForward className="w-5 h-5 text-[#FF6B2C]" />
            Skipped Mess Meals ({skips.length})
          </h2>
          {skips.length === 0 ? (
            <p className="text-sm text-slate-500 bg-[#FFF9F2] p-5 rounded-2xl">No mess meals skipped yet.</p>
          ) : (
            <div className="space-y-3">
              {skips.map((skip) => (
                <article key={skip.id} className="rounded-2xl p-4 bg-[#FFF9F2] border border-orange-100">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span>{skip.mealType}</span>
                    <span className="text-[#EA580C]">Budget: ₹{skip.budgetInr}</span>
                  </div>
                  <p className="mt-1 text-sm font-medium text-slate-700 capitalize">Reason: {skip.reason}</p>
                  {skip.notes && <p className="mt-1 text-xs text-slate-500">{skip.notes}</p>}
                  <p className="mt-1 text-[11px] text-slate-400">{skip.mealDate}</p>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
