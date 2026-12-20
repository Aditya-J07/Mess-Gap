import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search, Star, Clock, Plus, Tag, SlidersHorizontal, ArrowRight } from 'lucide-react';
import { api } from '../api';
import { useApp } from '../context/AppContext';
import type { FoodItemSummary, RestaurantSummary } from '../types';

const BUDGET_PRESETS = [100, 150, 200, 250];
const CUISINES = ['All', 'North Indian', 'South Indian', 'Biryani', 'Chinese & Rolls', 'Healthy & Bowls'];
const DIETARY_OPTIONS = ['All', 'Veg', 'Non-Veg'];
const MEAL_TYPES = ['All', 'Breakfast', 'Lunch', 'Snacks', 'Dinner'];

export const DiscoverPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const { activeBudgetInr, setActiveBudgetInr, refreshCart, notify } = useApp();

  const initialBudget = Number(searchParams.get('budget')) || activeBudgetInr || 150;
  const initialMealType = searchParams.get('mealType') || 'All';

  const [budget, setBudget] = useState<number>(initialBudget);
  const [customBudget, setCustomBudget] = useState<string>('');
  const [cuisine, setCuisine] = useState<string>('All');
  const [dietary, setDietary] = useState<string>('All');
  const [mealType, setMealType] = useState<string>(initialMealType);
  const [query, setQuery] = useState<string>('');

  const [items, setItems] = useState<FoodItemSummary[]>([]);
  const [restaurants, setRestaurants] = useState<RestaurantSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [addingId, setAddingId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const res = await api.discoverFood({
          budget,
          cuisine,
          dietary,
          mealType,
          q: query
        });
        if (!active) return;
        setItems(res.items);
        setRestaurants(res.restaurants);
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to load food options', 'error');
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [budget, cuisine, dietary, mealType, query, notify]);

  const handleAdd = async (foodItemId: string, name: string) => {
    setAddingId(foodItemId);
    try {
      await api.addToCart(foodItemId, 1);
      await refreshCart();
      notify(`Added "${name}" to cart.`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not add item to cart', 'error');
    } finally {
      setAddingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-[#EA580C]">
            Demo Catalog (Simulated Data)
          </span>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A]">
            Discover Plan B Alternatives
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Showing simulated campus-area meals under ₹{budget}. Connect Live Swiggy MCP in Profile
            when enabled.
          </p>
        </div>

        <Link
          to="/cart"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0F172A] text-white text-sm font-semibold self-start sm:self-auto"
        >
          Go to Cart
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>

      {/* Filters Panel */}
      <section className="bg-white rounded-3xl p-5 border border-orange-100 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search dishes, dosa, rajma, biryani, or restaurants..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#FF6B2C]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-slate-500 flex items-center gap-1 mr-1">
              <SlidersHorizontal className="w-3.5 h-3.5" /> Budget:
            </span>
            {BUDGET_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => {
                  setBudget(preset);
                  setActiveBudgetInr(preset);
                  setCustomBudget('');
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${
                  !customBudget && budget === preset
                    ? 'bg-[#0F172A] text-white border-[#0F172A]'
                    : 'bg-white text-slate-700 border-slate-200'
                }`}
              >
                ≤ ₹{preset}
              </button>
            ))}
            <input
              type="number"
              min={50}
              max={2000}
              placeholder="Custom ₹"
              value={customBudget}
              onChange={(e) => {
                setCustomBudget(e.target.value);
                const val = Number(e.target.value);
                if (val >= 50) {
                  setBudget(val);
                  setActiveBudgetInr(val);
                }
              }}
              className="w-24 px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs"
            />
          </div>
        </div>

        <div className="grid sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
              Cuisine
            </label>
            <select
              value={cuisine}
              onChange={(e) => setCuisine(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
            >
              {CUISINES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
              Dietary Preference
            </label>
            <select
              value={dietary}
              onChange={(e) => setDietary(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
            >
              {DIETARY_OPTIONS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
              Meal Type
            </label>
            <select
              value={mealType}
              onChange={(e) => setMealType(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
            >
              {MEAL_TYPES.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {/* Food Items Grid */}
      {loading ? (
        <div className="py-16 text-center text-sm text-slate-500">
          Finding meals within ₹{budget}...
        </div>
      ) : items.length === 0 ? (
        <div className="bg-white rounded-3xl p-10 border border-orange-100 text-center space-y-3">
          <p className="font-display font-bold text-lg text-[#0F172A]">
            No dishes matched ≤ ₹{budget} with these filters.
          </p>
          <p className="text-sm text-slate-600">
            Try increasing your budget preset or resetting cuisine/dietary filters.
          </p>
          <button
            type="button"
            onClick={() => {
              setBudget(250);
              setCuisine('All');
              setDietary('All');
              setMealType('All');
              setQuery('');
              setCustomBudget('');
            }}
            className="px-4 py-2 rounded-xl bg-[#FF6B2C] text-white text-sm font-semibold"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {items.map((item) => (
            <div
              key={item.id}
              className="bg-white rounded-3xl overflow-hidden border border-orange-100 shadow-sm hover:shadow-md transition-shadow flex flex-col"
            >
              <div className="relative h-44 bg-slate-100">
                <img
                  src={item.imageUrl}
                  alt={item.name}
                  className="w-full h-full object-cover"
                  loading="lazy"
                />
                <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-white/95 text-[11px] font-bold text-[#0F172A] shadow-sm">
                  Simulated
                </span>
                {item.offerText && (
                  <span className="absolute bottom-3 left-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0F172A]/90 text-white text-[11px] font-semibold">
                    <Tag className="w-3 h-3 text-[#FF6B2C]" />
                    {item.offerText}
                  </span>
                )}
              </div>

              <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <Link
                      to={`/restaurants/${item.restaurantId}`}
                      className="text-xs font-semibold text-[#EA580C] hover:underline truncate"
                    >
                      {item.restaurantName}
                    </Link>
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-[#0F172A] shrink-0">
                      <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                      {item.restaurantRating}
                    </span>
                  </div>

                  <div className="flex items-start gap-2">
                    <span
                      className={`w-2.5 h-2.5 rounded-full mt-1.5 shrink-0 ${
                        item.isVeg ? 'bg-emerald-600' : 'bg-red-600'
                      }`}
                    />
                    <h3 className="font-display font-bold text-base text-[#0F172A] leading-snug">
                      {item.name}
                    </h3>
                  </div>

                  <p className="text-xs text-slate-600 line-clamp-2">{item.description}</p>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                  <div>
                    <div className="font-display font-extrabold text-lg text-[#0F172A]">
                      ₹{item.priceInr}
                    </div>
                    <div className="text-[11px] text-slate-500 flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {item.deliveryMins} mins • {item.cuisine}
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={addingId === item.id}
                    onClick={() => handleAdd(item.id, item.name)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#FF6B2C] hover:bg-[#EA580C] text-white text-xs font-bold transition-colors disabled:opacity-60"
                  >
                    <Plus className="w-4 h-4" />
                    {addingId === item.id ? 'Adding...' : 'Add'}
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Nearby Demo Restaurants Strip */}
      {restaurants.length > 0 && (
        <section className="space-y-3 pt-2">
          <h2 className="font-display text-lg font-bold text-[#0F172A]">
            Browse Demo Campus Restaurants
          </h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {restaurants.map((r) => (
              <Link
                key={r.id}
                to={`/restaurants/${r.id}`}
                className="bg-white rounded-2xl p-4 border border-orange-100 hover:border-orange-300 flex items-center gap-3.5 transition-colors"
              >
                <img
                  src={r.imageUrl}
                  alt={r.name}
                  className="w-16 h-16 rounded-xl object-cover shrink-0"
                />
                <div className="min-w-0">
                  <div className="font-display font-bold text-sm text-[#0F172A] truncate">
                    {r.name}
                  </div>
                  <div className="text-xs text-slate-500">
                    {r.cuisine} • {r.area} ({r.distanceKm} km)
                  </div>
                  <div className="text-xs font-semibold text-[#EA580C] mt-0.5">
                    ★ {r.rating} • ~₹{r.avgCostForOne} for one
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
