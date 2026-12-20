import React, { useEffect, useState } from 'react';
import { ShieldCheck, Download, Trash2, Lock, MessageSquareHeart } from 'lucide-react';
import { api } from '../api';
import { useApp } from '../context/AppContext';

export const PrivacyPage: React.FC = () => {
  const { refreshSession, notify } = useApp();
  const [analyticsConsent, setAnalyticsConsent] = useState(false);
  const [feedbackConsent, setFeedbackConsent] = useState(false);
  const [counts, setCounts] = useState({ menus: 0, skips: 0, orders: 0 });
  const [mealRating, setMealRating] = useState(4);
  const [privateNote, setPrivateNote] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const res = await api.getPrivacySummary();
        if (!active) return;
        setAnalyticsConsent(res.consent.analyticsConsent);
        setFeedbackConsent(res.consent.feedbackConsent);
        setCounts(res.counts);
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  const handleSaveConsent = async () => {
    try {
      await api.updateConsent({ analyticsConsent, feedbackConsent });
      notify('Consent preferences updated.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to update consent', 'error');
    }
  };

  const handleFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.submitPrivateFeedback({ mealRating, privateNote });
      setPrivateNote('');
      notify('Private feedback saved. It is never published or shared.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save feedback', 'error');
    }
  };

  const handleDeleteAll = async () => {
    try {
      await api.deleteAccount();
      setConfirmDelete(false);
      notify('All your personal data has been permanently deleted.', 'info');
      await refreshSession();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to delete data', 'error');
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A] flex items-center gap-2">
          <ShieldCheck className="w-7 h-7 text-[#FF6B2C]" />
          Privacy & Data Governance
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          View, export, or delete your personal data at any time. Meal feedback is strictly private.
        </p>
      </div>

      {loading ? (
        <div className="py-12 text-center text-sm text-slate-500">Loading privacy settings...</div>
      ) : (
        <div className="grid md:grid-cols-2 gap-6">
          {/* Data Inventory & Consent */}
          <section className="bg-white rounded-3xl p-6 border border-orange-100 shadow-sm space-y-4">
            <h2 className="font-display text-lg font-bold text-[#0F172A] flex items-center gap-2">
              <Lock className="w-5 h-5 text-[#FF6B2C]" />
              Stored Data & Consent
            </h2>

            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-2xl bg-[#FFF9F2] p-3 border border-orange-100">
                <div className="font-display font-extrabold text-xl text-[#0F172A]">
                  {counts.menus}
                </div>
                <div className="text-[11px] text-slate-500">Mess Menus</div>
              </div>
              <div className="rounded-2xl bg-[#FFF9F2] p-3 border border-orange-100">
                <div className="font-display font-extrabold text-xl text-[#0F172A]">
                  {counts.skips}
                </div>
                <div className="text-[11px] text-slate-500">Meal Skips</div>
              </div>
              <div className="rounded-2xl bg-[#FFF9F2] p-3 border border-orange-100">
                <div className="font-display font-extrabold text-xl text-[#0F172A]">
                  {counts.orders}
                </div>
                <div className="text-[11px] text-slate-500">Orders</div>
              </div>
            </div>

            <div className="space-y-3 text-sm pt-2">
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={analyticsConsent}
                  onChange={(e) => setAnalyticsConsent(e.target.checked)}
                  className="mt-1 accent-[#FF6B2C]"
                />
                <span className="text-slate-700 text-xs">
                  Allow optional aggregated skip-trend analytics (no personal identifiers).
                </span>
              </label>

              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={feedbackConsent}
                  onChange={(e) => setFeedbackConsent(e.target.checked)}
                  className="mt-1 accent-[#FF6B2C]"
                />
                <span className="text-slate-700 text-xs">
                  Save my private meal ratings in my personal exportable log.
                </span>
              </label>
            </div>

            <button
              type="button"
              onClick={handleSaveConsent}
              className="px-4 py-2 rounded-xl bg-[#0F172A] text-white text-xs font-semibold"
            >
              Save Consent Preferences
            </button>
          </section>

          {/* Private Meal Feedback */}
          <form
            onSubmit={handleFeedback}
            className="bg-white rounded-3xl p-6 border border-orange-100 shadow-sm space-y-4"
          >
            <h2 className="font-display text-lg font-bold text-[#0F172A] flex items-center gap-2">
              <MessageSquareHeart className="w-5 h-5 text-[#FF6B2C]" />
              Private Meal Reflection
            </h2>
            <p className="text-xs text-slate-600">
              Kept strictly private to your session. Mess Gap never publishes hostel ratings or
              unverified hygiene allegations.
            </p>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Personal Meal Rating (1–5)
              </label>
              <div className="flex gap-2">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setMealRating(n)}
                    className={`w-9 h-9 rounded-xl text-sm font-bold border ${
                      mealRating === n
                        ? 'bg-[#FF6B2C] text-white border-[#FF6B2C]'
                        : 'bg-white text-slate-700 border-slate-200'
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Private Note
              </label>
              <textarea
                rows={3}
                maxLength={400}
                placeholder="Note for yourself (e.g., Monday dinner was too oily for me)"
                value={privateNote}
                onChange={(e) => setPrivateNote(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>

            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-[#FF6B2C] hover:bg-[#EA580C] text-white text-xs font-semibold"
            >
              Save Private Note
            </button>
          </form>
        </div>
      )}

      {/* Export & Deletion */}
      <section className="bg-white rounded-3xl p-6 border border-orange-100 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-bold text-[#0F172A]">
            Your Data Rights (Export & Deletion)
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Download a complete JSON copy of your profile, menus, skips, orders & feedback, or
            permanently erase everything.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <a
            href="/api/privacy/export"
            download="mess-gap-data-export.json"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0F172A] text-white text-xs font-semibold hover:bg-slate-800"
          >
            <Download className="w-4 h-4" />
            Export JSON
          </a>

          {!confirmDelete ? (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-red-50 text-red-700 border border-red-200 text-xs font-semibold hover:bg-red-100"
            >
              <Trash2 className="w-4 h-4" />
              Delete My Data
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleDeleteAll}
                className="px-4 py-2.5 rounded-xl bg-red-600 text-white text-xs font-bold"
              >
                Confirm Permanent Delete
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="px-3 py-2.5 rounded-xl bg-slate-100 text-slate-700 text-xs font-semibold"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
