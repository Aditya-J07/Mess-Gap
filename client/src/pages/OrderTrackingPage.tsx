import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CheckCircle2, ChefHat, Bike, PackageCheck, RefreshCw, ArrowLeft } from 'lucide-react';
import { api } from '../api';
import { useApp } from '../context/AppContext';
import type { OrderRecord } from '../types';

const STEPS: Array<{
  key: OrderRecord['status'];
  label: string;
  desc: string;
  icon: React.FC<{ className?: string }>;
}> = [
  {
    key: 'CONFIRMED',
    label: 'Order Confirmed',
    desc: 'Your Plan B order has been received.',
    icon: CheckCircle2
  },
  {
    key: 'PREPARING',
    label: 'Preparing Meal',
    desc: 'Kitchen is preparing your fresh order.',
    icon: ChefHat
  },
  {
    key: 'OUT_FOR_DELIVERY',
    label: 'Out for Delivery',
    desc: 'Rider is heading toward your hostel/PG gate.',
    icon: Bike
  },
  {
    key: 'DELIVERED',
    label: 'Delivered',
    desc: 'Order delivered. Enjoy your meal!',
    icon: PackageCheck
  }
];

export const OrderTrackingPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { notify } = useApp();
  const [order, setOrder] = useState<OrderRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [advancing, setAdvancing] = useState(false);

  useEffect(() => {
    if (!id) return;
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const res = await api.getOrder(id!);
        if (active) setOrder(res.order);
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Order not found', 'error');
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [id, notify]);

  const handleAdvance = async () => {
    if (!order) return;
    setAdvancing(true);
    try {
      const res = await api.advanceOrder(order.id);
      setOrder(res.order);
      notify(`Order status updated to ${res.order.status}`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not update status', 'error');
    } finally {
      setAdvancing(false);
    }
  };

  if (loading) {
    return <div className="py-16 text-center text-sm text-slate-500">Loading order status...</div>;
  }

  if (!order) {
    return (
      <div className="bg-white rounded-3xl p-8 text-center border border-orange-100 space-y-3">
        <p className="font-display font-bold text-lg">Order not found</p>
        <Link to="/history" className="text-sm font-semibold text-[#EA580C] underline">
          View Order History
        </Link>
      </div>
    );
  }

  const currentIndex = STEPS.findIndex((s) => s.key === order.status);

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <Link
        to="/history"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-[#0F172A]"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to History
      </Link>

      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-orange-100 shadow-sm space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <span className="inline-block px-2.5 py-1 rounded-full bg-orange-50 text-[#EA580C] border border-orange-200 text-xs font-bold">
              {order.isSimulated ? 'Simulated Demo Order' : 'Live Swiggy Order'}
            </span>
            <h1 className="font-display text-2xl font-bold text-[#0F172A] mt-2">
              {order.restaurantName}
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Order ID: {order.id} • Deliver to: {order.deliveryAddress}
            </p>
          </div>

          {order.isSimulated && order.status !== 'DELIVERED' && (
            <button
              type="button"
              onClick={handleAdvance}
              disabled={advancing}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0F172A] text-white text-xs font-semibold hover:bg-slate-800 disabled:opacity-60"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              {advancing ? 'Updating...' : 'Simulate Next Stage'}
            </button>
          )}
        </div>

        {/* Status Timeline */}
        <div className="grid sm:grid-cols-4 gap-3">
          {STEPS.map((step, idx) => {
            const Icon = step.icon;
            const reached = idx <= currentIndex;
            return (
              <div
                key={step.key}
                className={`rounded-2xl p-4 border transition-colors ${
                  reached
                    ? 'bg-orange-50 border-[#FF6B2C]'
                    : 'bg-slate-50 border-slate-200 opacity-60'
                }`}
              >
                <Icon
                  className={`w-5 h-5 mb-2 ${reached ? 'text-[#EA580C]' : 'text-slate-400'}`}
                />
                <div className="text-sm font-bold text-[#0F172A]">{step.label}</div>
                <div className="text-xs text-slate-600 mt-0.5">{step.desc}</div>
              </div>
            );
          })}
        </div>

        {/* Itemized Receipt */}
        <div className="rounded-2xl bg-[#FFF9F2] p-5 border border-orange-100 space-y-2 text-sm">
          <div className="font-display font-bold text-[#0F172A] mb-2">Receipt</div>
          {order.items.map((item) => (
            <div key={item.id} className="flex justify-between text-slate-700">
              <span>
                {item.quantity} × {item.name}
              </span>
              <span>₹{item.priceInr * item.quantity}</span>
            </div>
          ))}
          <div className="border-t border-orange-200 pt-2 mt-2 flex justify-between text-xs text-slate-600">
            <span>Delivery Fee</span>
            <span>₹{order.deliveryFeeInr}</span>
          </div>
          {order.discountInr > 0 && (
            <div className="flex justify-between text-xs text-emerald-700 font-semibold">
              <span>Discount</span>
              <span>-₹{order.discountInr}</span>
            </div>
          )}
          <div className="flex justify-between font-display font-extrabold text-base text-[#0F172A] pt-1">
            <span>Total Paid ({order.paymentMethod})</span>
            <span>₹{order.totalInr}</span>
          </div>
        </div>
      </div>
    </div>
  );
};
