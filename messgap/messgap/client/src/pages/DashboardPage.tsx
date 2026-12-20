import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  CalendarDays,
  SkipForward,
  Compass,
  Clock,
  IndianRupee,
  ArrowRight,
  UtensilsCrossed
} from 'lucide-react';
import { api } from '../api';
import { useApp } from '../context/AppContext';
import { SkipMealModal } from '../components/SkipMealModal';
import type { MealSkip, MealType, MessMenu, OrderRecord } from '../types';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MEAL_TYPES: MealType[] = ['Breakfast', 'Lunch', 'Snacks', 'Dinner'];

export const DashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    profile,
    activeBudgetInr,
    setActiveBudgetInr,
    activeMealType,
    setActiveMealType,
    setActiveSkipId
  } = useApp();

  const todayName = DAYS[new Date().getDay()] || 'Monday';
  const [selectedDay, setSelectedDay] = useState(todayName);
  const [menus, setMenus] = useState<MessMenu[]>([]);
  const [skips, setSkips] = useState<MealSkip[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [skipModalOpen, setSkipModalOpen] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const [menuRes, skipRes, orderRes] = await Promise.all([
          api.getMessMenus(selectedDay),
          api.getSkips(),
          api.getOrders()
        ]);
        if (!active) return;
        setMenus(menuRes.menus);
        setSkips(skipRes.skips);
        setOrders(orderRes.orders);
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [selectedDay]);

  const selectedMenu = menus.find((m) => m.mealType === activeMealType);

  return (
    <div className="space-y-6">
      {/* Welcome & Budget Bar */}
      <section className="bg-white rounded-3xl p-6 border border-orange-100 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-[#EA580C]">
            {profile?.hostelType || 'Hostel'} • {profile?.location || 'Campus'}
          </span>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A] mt-0.5">
            Hey {profile?.name || 'Student'}, what’s the plan for {activeMealType}?
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Review today’s mess menu first. Skip only when you want a better alternative.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="bg-[#FFF9F2] rounded-2xl px-4 py-2.5 border border-orange-100">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Active Plan B Budget
            </div>
            <div className="flex items-center gap-1.5 mt-1">
              {[100, 150, 200, 250].map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => setActiveBudgetInr(amt)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors ${
                    activeBudgetInr === amt
                      ? 'bg-[#0F172A] text-white'
                      : 'bg-white text-slate-700 border border-slate-200 hover:border-orange-300'
                  }`}
                >
                  ₹{amt}
                </button>
              ))}
            </div>
          </div>

          <Link
            to={`/discover?budget=${activeBudgetInr}&mealType=${activeMealType}`}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#FF6B2C] hover:bg-[#EA580C] text-white font-semibold text-sm shadow-sm"
          >
            <Compass className="w-4 h-4" />
            Discover Plan B
          </Link>
        </div>
      </section>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Today's Mess Menu Card */}
        <section className="lg:col-span-2 bg-white rounded-3xl p-6 border border-orange-100 shadow-sm space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <CalendarDays className="w-5 h-5 text-[#FF6B2C]" />
              <h2 className="font-display text-lg font-bold text-[#0F172A]">Today’s Mess Menu</h2>
            </div>

            <div className="flex items-center gap-2">
              <select
                aria-label="Select day of week"
                value={selectedDay}
                onChange={(e) => setSelectedDay(e.target.value)}
                className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold bg-white"
              >
                {['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map(
                  (d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  )
                )}
              </select>
              <Link
                to="/mess-menu"
                className="text-xs font-semibold text-[#EA580C] hover:underline"
              >
                Edit Menu
              </Link>
            </div>
          </div>

          {/* Meal Selector Tabs */}
          <div className="grid grid-cols-4 gap-2">
            {MEAL_TYPES.map((meal) => (
              <button
                key={meal}
                type="button"
                onClick={() => setActiveMealType(meal)}
                className={`py-2.5 px-3 rounded-xl text-xs sm:text-sm font-semibold border transition-colors ${
                  activeMealType === meal
                    ? 'bg-[#0F172A] text-white border-[#0F172A]'
                    : 'bg-[#FFF9F2] text-slate-700 border-orange-100 hover:border-orange-300'
                }`}
              >
                {meal}
              </button>
            ))}
          </div>

          {loading ? (
            <div className="py-12 text-center text-sm text-slate-500">Loading mess menu...</div>
          ) : selectedMenu ? (
            <div className="rounded-2xl bg-[#FFF9F2] p-5 border border-orange-100 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="font-display text-xl font-bold text-[#0F172A]">
                    {selectedMenu.title}
                  </h3>
                  <p className="text-xs text-slate-500 flex items-center gap-1 mt-1">
                    <Clock className="w-3.5 h-3.5" />
                    {selectedMenu.timingLabel}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setSkipModalOpen(true)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#FF6B2C] hover:bg-[#EA580C] text-white text-sm font-semibold shadow-sm"
                >
                  <SkipForward className="w-4 h-4" />
                  Skip {activeMealType}
                </button>
              </div>

              <div className="grid sm:grid-cols-2 gap-2.5">
                {selectedMenu.items.map((item) => (
                  <div
                    key={item.id}
                    className="bg-white rounded-xl px-3.5 py-2.5 border border-orange-100 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                          item.isVeg ? 'bg-emerald-600' : 'bg-red-600'
                        }`}
                        title={item.isVeg ? 'Veg' : 'Non-Veg'}
                      />
                      <div>
                        <div className="text-sm font-semibold text-[#0F172A]">{item.name}</div>
                        <div className="text-[11px] text-slate-500">{item.category}</div>
                      </div>
                    </div>
                    {item.caloriesEst && (
                      <span className="text-[11px] font-medium text-slate-500">
                        ~{item.caloriesEst} kcal
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="rounded-2xl bg-[#FFF9F2] p-8 border border-dashed border-orange-200 text-center space-y-3">
              <UtensilsCrossed className="w-8 h-8 text-orange-400 mx-auto" />
              <div className="text-sm font-semibold text-[#0F172A]">
                No {activeMealType} menu added for {selectedDay} yet.
              </div>
              <div className="flex justify-center gap-3">
                <Link
                  to="/mess-menu"
                  className="px-4 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-[#0F172A]"
                >
                  Add Menu Items
                </Link>
                <button
                  type="button"
                  onClick={() => setSkipModalOpen(true)}
                  className="px-4 py-2 rounded-xl bg-[#FF6B2C] text-white text-xs font-semibold"
                >
                  Skip {activeMealType} Anyway
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Recent Activity */}
        <section className="bg-white rounded-3xl p-6 border border-orange-100 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-[#0F172A]">Recent Activity</h2>
            <Link to="/history" className="text-xs font-semibold text-[#EA580C] hover:underline">
              View All
            </Link>
          </div>

          {skips.length === 0 && orders.length === 0 ? (
            <div className="rounded-2xl bg-[#FFF9F2] p-5 border border-orange-100 text-sm text-slate-600">
              No skips or orders yet. Skip a meal or try the Guided Demo Journey to see your
              activity here.
            </div>
          ) : (
            <div className="space-y-3">
              {orders.slice(0, 3).map((ord) => (
                <Link
                  key={ord.id}
                  to={`/orders/${ord.id}`}
                  className="block rounded-2xl p-3.5 bg-[#FFF9F2] border border-orange-100 hover:border-orange-300 transition-colors"
                >
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="text-[#EA580C]">
                      {ord.isSimulated ? 'Simulated Order' : 'Order'} • {ord.status}
                    </span>
                    <span className="text-[#0F172A]">₹{ord.totalInr}</span>
                  </div>
                  <div className="text-sm font-bold text-[#0F172A] mt-1">{ord.restaurantName}</div>
                  <div className="text-xs text-slate-500 flex items-center justify-between mt-1">
                    <span>{ord.items.length} item(s)</span>
                    <span className="inline-flex items-center gap-1 text-[#0F172A] font-medium">
                      Track <ArrowRight className="w-3 h-3" />
                    </span>
                  </div>
                </Link>
              ))}

              {skips.slice(0, 3).map((sk) => (
                <div
                  key={sk.id}
                  className="rounded-2xl p-3.5 bg-slate-50 border border-slate-200/70"
                >
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="text-slate-700">Skipped {sk.mealType}</span>
                    <span className="inline-flex items-center gap-0.5 text-[#0F172A]">
                      <IndianRupee className="w-3 h-3" />
                      {sk.budgetInr}
                    </span>
                  </div>
                  <div className="text-xs text-slate-500 mt-1 capitalize">
                    Reason: {sk.reason} • {sk.mealDate}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <SkipMealModal
        isOpen={skipModalOpen}
        mealType={activeMealType}
        messMenuId={selectedMenu?.id}
        menuTitle={selectedMenu?.title}
        onClose={() => setSkipModalOpen(false)}
        onCompleted={(skipId, budgetInr, mealType) => {
          setSkipModalOpen(false);
          setActiveSkipId(skipId);
          setActiveBudgetInr(budgetInr);
          navigate(`/discover?budget=${budgetInr}&mealType=${mealType}`);
        }}
      />
    </div>
  );
};
