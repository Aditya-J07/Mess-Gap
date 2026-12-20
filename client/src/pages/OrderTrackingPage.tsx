import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ExternalLink, RefreshCw } from 'lucide-react';
import { api } from '../api';
import { useApp } from '../context/AppContext';
import type { SwiggyOrderSummary } from '../types';

interface TrackingResult {
  orders?: SwiggyOrderSummary[];
  statusMessage?: string;
}

function isTrackingResult(value: unknown): value is TrackingResult {
  return typeof value === 'object' && value !== null;
}

export const OrderTrackingPage: React.FC = () => {
  const { id = '' } = useParams<{ id: string }>();
  const { notify } = useApp();
  const [tracking, setTracking] = useState<TrackingResult | null>(null);
  const [loading, setLoading] = useState(true);

  const loadTracking = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const { order } = await api.getOrder(id);
      if (!isTrackingResult(order)) throw new Error('Swiggy returned an invalid tracking response.');
      setTracking(order);
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Could not load live order tracking.', 'error');
    } finally {
      setLoading(false);
    }
  }, [id, notify]);

  useEffect(() => {
    void loadTracking();
  }, [loadTracking]);

  const order = tracking?.orders?.[0];

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <Link to="/history" className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600">
        <ArrowLeft className="w-4 h-4" /> Back to order history
      </Link>
      {loading ? (
        <p className="py-12 text-center text-sm text-slate-500">Loading live Swiggy tracking...</p>
      ) : !order ? (
        <section className="rounded-3xl bg-white p-8 border border-orange-100 text-center space-y-3">
          <h1 className="font-display text-xl font-bold">No live tracking details returned</h1>
          <p className="text-sm text-slate-600">{tracking?.statusMessage || 'Swiggy did not return a tracking record for this order.'}</p>
          <button type="button" onClick={() => void loadTracking()} className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white">
            <RefreshCw className="h-4 w-4" /> Refresh from Swiggy
          </button>
        </section>
      ) : (
        <section className="rounded-3xl bg-white p-6 sm:p-8 border border-orange-100 shadow-sm space-y-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-[#EA580C]">Live Swiggy tracking</p>
              <h1 className="mt-1 font-display text-2xl font-bold">{order.title || 'Food order'}</h1>
              <p className="mt-1 text-sm text-slate-600">{order.subtitle || `Order ${id}`}</p>
            </div>
            <button type="button" onClick={() => void loadTracking()} disabled={loading} aria-label="Refresh tracking" className="rounded-xl border p-2 disabled:opacity-50">
              <RefreshCw className="h-4 w-4" />
            </button>
          </div>
          <div className="rounded-2xl bg-orange-50 p-5 space-y-2">
            <p className="font-semibold">{order.orderStatus || tracking.statusMessage || 'Status not provided'}</p>
            {order.etaText && <p className="text-sm text-slate-700">Estimated delivery: {order.etaText}</p>}
            {order.progressPercentage && <p className="text-xs text-slate-600">Progress: {order.progressPercentage}</p>}
          </div>
          {order.trackUrl && (
            <a href={order.trackUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 text-sm font-semibold text-[#EA580C] underline">
              Open Swiggy tracking <ExternalLink className="h-4 w-4" />
            </a>
          )}
          <p className="text-xs text-slate-500">Tracking information is refreshed from Swiggy and is not simulated.</p>
        </section>
      )}
    </div>
  );
};
