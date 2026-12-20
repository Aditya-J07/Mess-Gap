import React, { useEffect, useState } from 'react';
import { User, PlugZap, Check, Shield, LogIn, LogOut } from 'lucide-react';
import { api } from '../api';
import { useApp } from '../context/AppContext';

const CUISINES = [
  'North Indian',
  'South Indian',
  'Biryani',
  'Chinese & Rolls',
  'Healthy & Bowls'
];

export const ProfilePage: React.FC = () => {
  const { profile, setProfile, swiggyStatus, setActiveBudgetInr, notify, refreshSession } = useApp();

  const [name, setName] = useState(profile?.name || '');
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
  const [cuisines, setCuisines] = useState<string[]>(profile?.preferences.cuisines || []);
  const [spiceLevel, setSpiceLevel] = useState<'Mild' | 'Medium' | 'Spicy'>(
    profile?.preferences.spiceLevel || 'Medium'
  );
  const [saving, setSaving] = useState(false);
  const [authWorking, setAuthWorking] = useState(false);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('swiggy') === 'connected') {
      void refreshSession();
    }
  }, [refreshSession]);

  const handleConnectSwiggy = async () => {
    setAuthWorking(true);
    try {
      const { authorizeUrl } = await api.startSwiggyOAuth();
      window.location.assign(authorizeUrl);
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Could not start Swiggy authorization.', 'error');
      setAuthWorking(false);
    }
  };

  const handleDisconnectSwiggy = async () => {
    setAuthWorking(true);
    try {
      await api.disconnectSwiggy();
      await refreshSession();
      notify('Swiggy account disconnected.', 'info');
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Swiggy logout could not be completed.', 'error');
    } finally {
      setAuthWorking(false);
    }
  };

  const toggleCuisine = (c: string) => {
    setCuisines((prev) => (prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c]));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.updateProfile({
        name: name.trim(),
        college: college.trim(),
        hostelType,
        location: location.trim(),
        defaultBudgetInr,
        dietaryPreference,
        cuisines,
        spiceLevel
      });
      setProfile(res.profile);
      setActiveBudgetInr(res.profile.defaultBudgetInr);
      notify('Profile updated successfully.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to update profile', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto grid lg:grid-cols-3 gap-6">
      <form
        onSubmit={handleSave}
        className="lg:col-span-2 bg-white rounded-3xl p-6 border border-orange-100 shadow-sm space-y-5"
      >
        <div className="flex items-center gap-2">
          <User className="w-5 h-5 text-[#FF6B2C]" />
          <h1 className="font-display text-2xl font-bold text-[#0F172A]">
            Student Profile & Preferences
          </h1>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Name</label>
            <input
              required
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">College</label>
            <input
              required
              type="text"
              value={college}
              onChange={(e) => setCollege(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Hostel / PG</label>
            <select
              value={hostelType}
              onChange={(e) =>
                setHostelType(e.target.value as 'Hostel' | 'PG' | 'Flat' | 'Other')
              }
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
            >
              <option value="Hostel">Hostel</option>
              <option value="PG">PG</option>
              <option value="Flat">Flat</option>
              <option value="Other">Other</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Location</label>
            <input
              required
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Dietary Preference
            </label>
            <select
              value={dietaryPreference}
              onChange={(e) =>
                setDietaryPreference(
                  e.target.value as 'Veg' | 'Non-Veg' | 'Eggetarian' | 'Vegan' | 'Jain'
                )
              }
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
            >
              <option value="Veg">Veg</option>
              <option value="Non-Veg">Non-Veg</option>
              <option value="Eggetarian">Eggetarian</option>
              <option value="Vegan">Vegan</option>
              <option value="Jain">Jain</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Default Budget (₹)
            </label>
            <input
              type="number"
              min={50}
              max={2000}
              value={defaultBudgetInr}
              onChange={(e) => setDefaultBudgetInr(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-2">
            Favorite Cuisines
          </label>
          <div className="flex flex-wrap gap-2">
            {CUISINES.map((c) => {
              const active = cuisines.includes(c);
              return (
                <button
                  key={c}
                  type="button"
                  onClick={() => toggleCuisine(c)}
                  className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-semibold border ${
                    active
                      ? 'bg-orange-50 text-[#EA580C] border-[#FF6B2C]'
                      : 'bg-white text-slate-600 border-slate-200'
                  }`}
                >
                  {active && <Check className="w-3 h-3" />}
                  {c}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">Spice Level</label>
          <div className="flex gap-2">
            {(['Mild', 'Medium', 'Spicy'] as const).map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => setSpiceLevel(lvl)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold border ${
                  spiceLevel === lvl
                    ? 'bg-[#0F172A] text-white border-[#0F172A]'
                    : 'bg-white text-slate-700 border-slate-200'
                }`}
              >
                {lvl}
              </button>
            ))}
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="px-6 py-3 rounded-xl bg-[#FF6B2C] hover:bg-[#EA580C] text-white font-semibold text-sm disabled:opacity-60"
        >
          {saving ? 'Saving...' : 'Save Changes'}
        </button>
      </form>

      {/* Swiggy MCP Boundary Status */}
      <aside className="bg-white rounded-3xl p-6 border border-orange-100 shadow-sm space-y-4 h-fit">
        <div className="flex items-center gap-2">
          <PlugZap className="w-5 h-5 text-[#FF6B2C]" />
          <h2 className="font-display text-lg font-bold text-[#0F172A]">Swiggy Food MCP</h2>
        </div>

        <div className="rounded-2xl bg-[#FFF9F2] p-4 border border-orange-100 space-y-2 text-xs">
          <div className="flex justify-between">
            <span className="text-slate-500">Active Mode</span>
            <span className="font-bold text-[#EA580C]">
              {swiggyStatus?.modeLabel ?? 'Swiggy MCP unavailable'}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">MCP Enabled</span>
            <span className="font-semibold text-[#0F172A]">
              {swiggyStatus?.configured ? 'Ready' : 'Not configured'}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">OAuth 2.1 PKCE</span>
            <span className="font-semibold text-[#0F172A]">
              {swiggyStatus?.authenticated ? 'Connected' : 'Not Connected'}
            </span>
          </div>
        </div>

        {swiggyStatus?.message && (
          <p role="alert" className="rounded-xl bg-amber-50 p-3 text-xs text-amber-900">
            {swiggyStatus.message}
          </p>
        )}

        <p className="text-xs text-slate-600 leading-relaxed">
          Food search, menus, cart, coupons, payments, orders, and tracking use Swiggy MCP production
          tools only. No sample restaurants, menu items, prices, carts, or orders are substituted.
          OAuth tokens are encrypted in the configured SQLite database and stay on the backend.
        </p>

        <div className="flex flex-col sm:flex-row gap-2">
          {!swiggyStatus?.authenticated ? (
            <button
              type="button"
              onClick={() => void handleConnectSwiggy()}
              disabled={!swiggyStatus?.configured || authWorking}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#FF6B2C] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
            >
              <LogIn className="h-4 w-4" />
              {authWorking ? 'Connecting...' : 'Connect Swiggy'}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void handleDisconnectSwiggy()}
              disabled={authWorking}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold disabled:opacity-50"
            >
              <LogOut className="h-4 w-4" />
              {authWorking ? 'Disconnecting...' : 'Disconnect Swiggy'}
            </button>
          )}
        </div>

        <div className="flex items-start gap-2 text-[11px] text-slate-500 pt-1">
          <Shield className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
          <span>
            Production Streamable HTTP endpoint: <code>https://mcp.swiggy.com/food</code>.
          </span>
        </div>
      </aside>
    </div>
  );
};
