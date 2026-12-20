import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  PlayCircle,
  ShieldCheck,
  Utensils,
  Wallet,
  Compass,
  CheckCircle2,
  Info
} from 'lucide-react';
import { api } from '../api';
import { useApp } from '../context/AppContext';

export const LandingPage: React.FC = () => {
  const navigate = useNavigate();
  const { setActiveBudgetInr, setActiveMealType, setActiveSkipId, refreshCart, notify } = useApp();
  const [runningDemo, setRunningDemo] = useState(false);

  const handleTryDemoJourney = async () => {
    setRunningDemo(true);
    try {
      await api.bootstrapSession();
      // Step 1: Log sample Dinner skip with ₹150 budget
      const skipRes = await api.createSkip({
        mealType: 'Dinner',
        reason: 'repetition',
        notes: 'Guided Demo Journey: Skipping repetitive hostel dinner',
        budgetInr: 150,
        isDemo: true
      });
      setActiveSkipId(skipRes.skip.id);
      setActiveBudgetInr(150);
      setActiveMealType('Dinner');

      // Step 2: Discover dinner alternatives within ₹150
      const discovery = await api.discoverFood({
        budget: 150,
        mealType: 'Dinner'
      });

      // Step 3: Add a popular ₹150-budget item to cart (student still confirms checkout!)
      const chosen =
        discovery.items.find((i) => i.id === 'food-paneer-bhurji-roti') || discovery.items[0];

      if (chosen) {
        await api.clearCart();
        await api.addToCart(chosen.id, 1);
        await refreshCart();
        notify(
          `Demo Journey ready: Dinner skipped (₹150 budget) and "${chosen.name}" added to cart. Review & confirm checkout!`,
          'success'
        );
        navigate('/cart?demo=1');
      } else {
        navigate('/discover?budget=150&mealType=Dinner');
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Demo journey failed to start', 'error');
    } finally {
      setRunningDemo(false);
    }
  };

  return (
    <div className="space-y-12 pb-8">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-3xl bg-[#0F172A] text-white p-8 sm:p-12 shadow-xl">
        <div className="grid lg:grid-cols-2 gap-8 items-center">
          <div className="space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-orange-500/20 border border-orange-400/30 text-orange-200 text-xs font-semibold">
              Concept prototype for Swiggy Food for Thought 2.0
            </div>

            <h1 className="font-display text-3xl sm:text-5xl font-extrabold leading-tight tracking-tight">
              Know the meal. <span className="text-[#FF6B2C]">Choose your Plan B.</span>
            </h1>

            <p className="text-slate-300 text-base sm:text-lg max-w-xl leading-relaxed">
              Mess Gap helps hostel and PG students check today’s mess menu, decide when to skip,
              set a realistic student budget, and discover affordable meal alternatives—always with
              you in full control.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                to="/onboarding"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-[#FF6B2C] hover:bg-[#EA580C] text-white font-semibold text-sm sm:text-base transition-colors shadow-md"
              >
                Get Started
                <ArrowRight className="w-4 h-4" />
              </Link>

              <button
                type="button"
                onClick={handleTryDemoJourney}
                disabled={runningDemo}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/20 font-semibold text-sm sm:text-base transition-colors disabled:opacity-60"
              >
                <PlayCircle className="w-5 h-5 text-[#FF6B2C]" />
                {runningDemo ? 'Preparing Demo Journey...' : 'Try Demo Journey'}
              </button>

              <Link
                to="/dashboard"
                className="inline-flex items-center gap-1.5 px-4 py-3.5 rounded-xl text-slate-300 hover:text-white text-sm font-medium"
              >
                Open Dashboard
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:gap-4">
            <img
              src="https://images.unsplash.com/photo-1585937421612-70a008356fbe?auto=format&fit=crop&w=600&q=80"
              alt="North Indian thali meal"
              className="rounded-2xl h-44 sm:h-52 w-full object-cover border border-white/10"
            />
            <img
              src="https://images.unsplash.com/photo-1668236543090-82eba5ee5976?auto=format&fit=crop&w=600&q=80"
              alt="Crispy Masala Dosa"
              className="rounded-2xl h-44 sm:h-52 w-full object-cover border border-white/10 mt-6"
            />
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#0F172A]">
              Your decision-first meal workflow
            </h2>
            <p className="text-slate-600 text-sm">
              Zero auto-ordering. Every skip, budget, and checkout step requires your choice.
            </p>
          </div>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            {
              icon: Utensils,
              title: '1. Check Mess Menu',
              desc: 'View today’s hostel/PG meals or customize your weekly mess timetable.'
            },
            {
              icon: Wallet,
              title: '2. Skip & Set Budget',
              desc: 'Log why you’re skipping and pick ₹100, ₹150, ₹200, ₹250, or a custom limit.'
            },
            {
              icon: Compass,
              title: '3. Discover Plan B',
              desc: 'Filter nearby student-friendly meals by budget, cuisine, dietary preference, and meal type.'
            },
            {
              icon: CheckCircle2,
              title: '4. Confirm & Track',
              desc: 'Review your cart, explicitly confirm checkout, and track your simulated or live order.'
            }
          ].map((step) => {
            const Icon = step.icon;
            return (
              <div
                key={step.title}
                className="bg-white rounded-2xl p-5 border border-orange-100 shadow-sm space-y-2.5"
              >
                <div className="w-10 h-10 rounded-xl bg-orange-50 text-[#EA580C] flex items-center justify-center">
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="font-display font-bold text-base text-[#0F172A]">{step.title}</h3>
                <p className="text-sm text-slate-600 leading-relaxed">{step.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Exploratory Campus Research Context */}
      <section className="bg-white rounded-3xl p-6 sm:p-8 border border-orange-100 shadow-sm space-y-5">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-slate-100 text-[#0F172A] flex items-center justify-center shrink-0 mt-0.5">
            <Info className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display text-xl font-bold text-[#0F172A]">
              Why students need a Plan B (Exploratory Campus Findings)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Based on 63 actual student responses. Exploratory self-reported campus findings, not
              nationally representative results. Hygiene reports are self-reported perceptions, not
              verified incidents.
            </p>
          </div>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-2xl bg-[#FFF9F2] p-4 border border-orange-100">
            <div className="text-2xl font-display font-extrabold text-[#EA580C]">49.2%</div>
            <div className="text-xs font-semibold text-[#0F172A] mt-1">31 / 63 students</div>
            <p className="text-xs text-slate-600 mt-1">
              Report skipping mess meals at least 3–4 times weekly.
            </p>
          </div>

          <div className="rounded-2xl bg-[#FFF9F2] p-4 border border-orange-100">
            <div className="text-2xl font-display font-extrabold text-[#EA580C]">77.8%</div>
            <div className="text-xs font-semibold text-[#0F172A] mt-1">49 / 63 students</div>
            <p className="text-xs text-slate-600 mt-1">
              Report moderate or definite taste/quality concerns.
            </p>
          </div>

          <div className="rounded-2xl bg-[#FFF9F2] p-4 border border-orange-100">
            <div className="text-2xl font-display font-extrabold text-[#EA580C]">54.0%</div>
            <div className="text-xs font-semibold text-[#0F172A] mt-1">34 / 63 students</div>
            <p className="text-xs text-slate-600 mt-1">
              Report minor or definite hygiene concerns (unverified self-reports).
            </p>
          </div>

          <div className="rounded-2xl bg-[#FFF9F2] p-4 border border-orange-100">
            <div className="text-2xl font-display font-extrabold text-[#EA580C]">₹135</div>
            <div className="text-xs font-semibold text-[#0F172A] mt-1">
              Median spend (Avg ~₹140.48)
            </div>
            <p className="text-xs text-slate-600 mt-1">
              Typical alternative-meal budget—informing our ₹100–₹250 presets.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-600 pt-1">
          <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>
            Privacy-first: meal feedback is kept strictly private and Mess Gap never publishes
            hostel ratings or unverified hygiene allegations.
          </span>
        </div>
      </section>
    </div>
  );
};
