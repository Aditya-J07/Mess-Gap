import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Sparkles, Check } from 'lucide-react';
import { api } from '../api';
import { useApp } from '../context/AppContext';

const CUISINE_OPTIONS = [
  'North Indian',
  'South Indian',
  'Biryani',
  'Chinese & Rolls',
  'Healthy & Bowls'
];

export const OnboardingPage: React.FC = () => {
  const navigate = useNavigate();
  const { profile, setProfile, setActiveBudgetInr, notify } = useApp();

  const [name, setName] = useState(profile?.isDemoProfile ? '' : profile?.name || '');
  const [college, setCollege] = useState(profile?.college || '');
  const [hostelType, setHostelType] = useState<'Hostel' | 'PG' | 'Flat' | 'Other'>(
    profile?.hostelType || 'Hostel'
  );
  const [location, setLocation] = useState(profile?.location || '');
  const [defaultBudgetInr, setDefaultBudgetInr] = useState<number>(
    profile?.defaultBudgetInr || 150
  );
  const [dietaryPreference, setDietaryPreference] = useState<
    'Veg' | 'Non-Veg' | 'Eggetarian' | 'Vegan' | 'Jain'
  >(profile?.dietaryPreference || 'Veg');
  const [cuisines, setCuisines] = useState<string[]>(
    profile?.preferences.cuisines.length ? profile.preferences.cuisines : ['North Indian', 'South Indian']
  );
  const [spiceLevel, setSpiceLevel] = useState<'Mild' | 'Medium' | 'Spicy'>(
    profile?.preferences.spiceLevel || 'Medium'
  );
  const [analyticsConsent, setAnalyticsConsent] = useState(false);
  const [feedbackConsent, setFeedbackConsent] = useState(false);
  const [saving, setSaving] = useState(false);

  const toggleCuisine = (c: string) => {
    setCuisines((prev) => (prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c]));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.completeOnboarding({
        name: name.trim(),
        college: college.trim(),
        hostelType,
        location: location.trim(),
        defaultBudgetInr,
        dietaryPreference,
        cuisines,
        spiceLevel,
        analyticsConsent,
        feedbackConsent
      });
      setProfile(res.profile);
      setActiveBudgetInr(res.profile.defaultBudgetInr);
      notify('Profile saved! Welcome to Mess Gap.', 'success');
      navigate('/dashboard');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save onboarding details', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto">
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-orange-100 shadow-sm">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#EA580C] mb-2">
          <Sparkles className="w-4 h-4" />
          Student Onboarding
        </div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A]">
          Set up your campus Plan B profile
        </h1>
        <p className="text-sm text-slate-600 mt-1 mb-6">
          Minimal data collected. Your preferences stay in your private session and can be exported
          or deleted anytime.
        </p>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-[#0F172A] mb-1">Your Name</label>
              <input
                required
                type="text"
                placeholder="e.g., Aarav Sharma"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#FF6B2C]"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-[#0F172A] mb-1">
                College / University
              </label>
              <input
                required
                type="text"
                placeholder="e.g., NIT / Delhi University"
                value={college}
                onChange={(e) => setCollege(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#FF6B2C]"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-[#0F172A] mb-1">
                Accommodation Type
              </label>
              <select
                value={hostelType}
                onChange={(e) =>
                  setHostelType(e.target.value as 'Hostel' | 'PG' | 'Flat' | 'Other')
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#FF6B2C]"
              >
                <option value="Hostel">College Hostel</option>
                <option value="PG">PG / Paying Guest</option>
                <option value="Flat">Student Flat</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-semibold text-[#0F172A] mb-1">
                Campus Area / Location
              </label>
              <input
                required
                type="text"
                placeholder="e.g., Knowledge Park, Gate 2"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#FF6B2C]"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-[#0F172A] mb-1">
                Dietary Preference
              </label>
              <select
                value={dietaryPreference}
                onChange={(e) =>
                  setDietaryPreference(
                    e.target.value as 'Veg' | 'Non-Veg' | 'Eggetarian' | 'Vegan' | 'Jain'
                  )
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#FF6B2C]"
              >
                <option value="Veg">Veg</option>
                <option value="Non-Veg">Non-Veg</option>
                <option value="Eggetarian">Eggetarian</option>
                <option value="Vegan">Vegan</option>
                <option value="Jain">Jain</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-semibold text-[#0F172A] mb-1">
                Default Plan B Budget (₹)
              </label>
              <div className="flex gap-1.5">
                {[100, 150, 200, 250].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setDefaultBudgetInr(preset)}
                    className={`flex-1 py-2 rounded-xl text-xs font-semibold border ${
                      defaultBudgetInr === preset
                        ? 'bg-[#0F172A] text-white border-[#0F172A]'
                        : 'bg-white text-slate-700 border-slate-200'
                    }`}
                  >
                    ₹{preset}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-[#0F172A] mb-2">
              Preferred Cuisines
            </label>
            <div className="flex flex-wrap gap-2">
              {CUISINE_OPTIONS.map((c) => {
                const selected = cuisines.includes(c);
                return (
                  <button
                    key={c}
                    type="button"
                    onClick={() => toggleCuisine(c)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                      selected
                        ? 'bg-orange-50 text-[#EA580C] border-[#FF6B2C]'
                        : 'bg-white text-slate-600 border-slate-200'
                    }`}
                  >
                    {selected && <Check className="w-3.5 h-3.5" />}
                    {c}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-[#0F172A] mb-1">Spice Level</label>
            <div className="flex gap-2">
              {(['Mild', 'Medium', 'Spicy'] as const).map((level) => (
                <button
                  key={level}
                  type="button"
                  onClick={() => setSpiceLevel(level)}
                  className={`px-4 py-2 rounded-xl text-xs font-semibold border ${
                    spiceLevel === level
                      ? 'bg-[#0F172A] text-white border-[#0F172A]'
                      : 'bg-white text-slate-700 border-slate-200'
                  }`}
                >
                  {level}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-2xl bg-[#FFF9F2] p-4 border border-orange-100 space-y-2.5 text-xs text-slate-700">
            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={analyticsConsent}
                onChange={(e) => setAnalyticsConsent(e.target.checked)}
                className="mt-0.5 rounded accent-[#FF6B2C]"
              />
              <span>
                (Optional) Allow anonymous, aggregated skip-pattern insights to improve campus
                recommendations.
              </span>
            </label>
            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={feedbackConsent}
                onChange={(e) => setFeedbackConsent(e.target.checked)}
                className="mt-0.5 rounded accent-[#FF6B2C]"
              />
              <span>
                (Optional) Store my private meal ratings so I can review my own dining history.
              </span>
            </label>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full py-3.5 rounded-xl bg-[#FF6B2C] hover:bg-[#EA580C] text-white font-semibold text-sm shadow-sm disabled:opacity-60"
          >
            {saving ? 'Saving Profile...' : 'Save & Open Dashboard'}
          </button>
        </form>
      </div>
    </div>
  );
};
