import React, { useState } from 'react';
import { X, IndianRupee } from 'lucide-react';
import { api } from '../api';
import { useApp } from '../context/AppContext';
import type { MealType, SkipReason } from '../types';

interface SkipMealModalProps {
  isOpen: boolean;
  mealType: MealType;
  messMenuId?: string | null;
  menuTitle?: string;
  onClose: () => void;
  onCompleted: (skipId: string, budgetInr: number, mealType: MealType) => void;
}

const REASONS: Array<{ value: SkipReason; label: string; desc: string }> = [
  { value: 'taste', label: 'Taste', desc: 'Not in the mood for today’s flavour' },
  { value: 'repetition', label: 'Repetition', desc: 'Had this dish too many times' },
  { value: 'preference', label: 'Preference', desc: 'Craving regional or specific food' },
  { value: 'quality', label: 'Quality', desc: 'Personal concern with meal quality' },
  { value: 'timing', label: 'Timing', desc: 'Missed or inconvenient mess hours' },
  { value: 'budget', label: 'Budget', desc: 'Looking for a better value option' }
];

const BUDGET_PRESETS = [100, 150, 200, 250];

export const SkipMealModal: React.FC<SkipMealModalProps> = ({
  isOpen,
  mealType,
  messMenuId,
  menuTitle,
  onClose,
  onCompleted
}) => {
  const { activeBudgetInr, notify } = useApp();
  const [reason, setReason] = useState<SkipReason>('taste');
  const [budgetInr, setBudgetInr] = useState<number>(activeBudgetInr || 150);
  const [customBudget, setCustomBudget] = useState<string>('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!isOpen) return null;

  const effectiveBudget = customBudget ? Number(customBudget) : budgetInr;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!Number.isFinite(effectiveBudget) || effectiveBudget < 50 || effectiveBudget > 2000) {
      notify('Please choose a budget between ₹50 and ₹2000.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.createSkip({
        messMenuId: messMenuId ?? null,
        mealType,
        reason,
        notes,
        budgetInr: Math.round(effectiveBudget),
        isDemo: true
      });
      notify(`Logged ${mealType} skip with ₹${res.skip.budgetInr} Plan B budget.`, 'success');
      onCompleted(res.skip.id, res.skip.budgetInr, mealType);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to log meal skip', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
      <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-orange-100 animate-fade-up max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-4 mb-4">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-[#EA580C]">
              Skip {mealType}
            </span>
            <h2 className="font-display text-xl font-bold text-[#0F172A] mt-0.5">
              Choose your Plan B budget
            </h2>
            {menuTitle && <p className="text-sm text-slate-500 mt-0.5">Skipping: {menuTitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label className="block text-sm font-semibold text-[#0F172A] mb-2">
              Why are you skipping? (kept private)
            </label>
            <div className="grid grid-cols-2 gap-2">
              {REASONS.map((r) => (
                <button
                  key={r.value}
                  type="button"
                  onClick={() => setReason(r.value)}
                  className={`text-left p-2.5 rounded-xl border transition-all ${
                    reason === r.value
                      ? 'border-[#FF6B2C] bg-orange-50 ring-1 ring-[#FF6B2C]'
                      : 'border-slate-200 hover:border-orange-200'
                  }`}
                >
                  <div className="text-sm font-semibold text-[#0F172A]">{r.label}</div>
                  <div className="text-xs text-slate-500">{r.desc}</div>
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-[#0F172A] mb-2">
              Plan B Budget (₹)
            </label>
            <div className="flex flex-wrap gap-2 mb-2">
              {BUDGET_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    setBudgetInr(preset);
                    setCustomBudget('');
                  }}
                  className={`px-4 py-2 rounded-xl text-sm font-semibold border transition-colors ${
                    !customBudget && budgetInr === preset
                      ? 'bg-[#0F172A] text-white border-[#0F172A]'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-orange-300'
                  }`}
                >
                  ₹{preset}
                </button>
              ))}
            </div>
            <div className="relative">
              <IndianRupee className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="number"
                min={50}
                max={2000}
                placeholder="Or enter custom amount (₹50 – ₹2000)"
                value={customBudget}
                onChange={(e) => setCustomBudget(e.target.value)}
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#FF6B2C]"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-[#0F172A] mb-1">
              Optional private note
            </label>
            <input
              type="text"
              maxLength={300}
              placeholder="e.g., Want something light and warm"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#FF6B2C]"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 rounded-xl text-sm font-semibold bg-[#FF6B2C] text-white hover:bg-[#EA580C] disabled:opacity-60 shadow-sm"
            >
              {submitting ? 'Saving...' : `Find Alternatives ≤ ₹${effectiveBudget || 150}`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
