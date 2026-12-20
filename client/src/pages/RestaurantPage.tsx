import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Star, Clock, MapPin, Plus, Tag } from 'lucide-react';
import { api } from '../api';
import { useApp } from '../context/AppContext';
import type { FoodItemSummary, RestaurantSummary } from '../types';

export const RestaurantPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { refreshCart, notify } = useApp();
  const [restaurant, setRestaurant] = useState<RestaurantSummary | null>(null);
  const [items, setItems] = useState<FoodItemSummary[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const res = await api.getRestaurantDetails(id!);
        if (!active) return;
        setRestaurant(res.restaurant);
        setItems(res.items);
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Restaurant not found', 'error');
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [id, notify]);

  const handleAdd = async (foodItemId: string, name: string) => {
    try {
      await api.addToCart(foodItemId, 1);
      await refreshCart();
      notify(`Added "${name}" to cart.`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not add item', 'error');
    }
  };

  if (loading) {
    return <div className="py-16 text-center text-sm text-slate-500">Loading restaurant menu...</div>;
  }

  if (!restaurant) {
    return (
      <div className="bg-white rounded-3xl p-8 text-center border border-orange-100 space-y-3">
        <p className="font-display font-bold text-lg">Restaurant not found</p>
        <Link to="/discover" className="text-sm font-semibold text-[#EA580C] underline">
          Back to Discover
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Link
        to="/discover"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-[#0F172A]"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Discovery
      </Link>

      <div className="bg-white rounded-3xl overflow-hidden border border-orange-100 shadow-sm">
        <div className="h-48 sm:h-60 relative bg-slate-100">
          <img
            src={restaurant.imageUrl}
            alt={restaurant.name}
            className="w-full h-full object-cover"
          />
          <span className="absolute top-4 left-4 px-3 py-1 rounded-full bg-white/95 text-xs font-bold text-[#0F172A]">
            Simulated Demo Restaurant
          </span>
        </div>

        <div className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A]">
              {restaurant.name}
            </h1>
            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 mt-1.5">
              <span>{restaurant.cuisine}</span>
              <span className="inline-flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5" />
                {restaurant.area} ({restaurant.distanceKm} km)
              </span>
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" />
                {restaurant.deliveryMins} mins
              </span>
              <span className="inline-flex items-center gap-1 font-bold text-[#0F172A]">
                <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                {restaurant.rating}
              </span>
            </div>
          </div>

          {restaurant.offerText && (
            <div className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-orange-50 text-[#EA580C] border border-orange-200 text-xs font-bold">
              <Tag className="w-4 h-4" />
              {restaurant.offerText}
            </div>
          )}
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        {items.map((item) => (
          <div
            key={item.id}
            className="bg-white rounded-2xl p-4 border border-orange-100 shadow-sm flex items-center justify-between gap-4"
          >
            <div className="space-y-1 flex-1">
              <div className="flex items-center gap-2">
                <span
                  className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                    item.isVeg ? 'bg-emerald-600' : 'bg-red-600'
                  }`}
                />
                <h3 className="font-display font-bold text-base text-[#0F172A]">{item.name}</h3>
              </div>
              <p className="text-xs text-slate-600">{item.description}</p>
              <div className="font-display font-extrabold text-base text-[#0F172A] pt-1">
                ₹{item.priceInr}
              </div>
            </div>

            <div className="flex flex-col items-center gap-2 shrink-0">
              <img
                src={item.imageUrl}
                alt={item.name}
                className="w-20 h-20 rounded-xl object-cover"
              />
              <button
                type="button"
                onClick={() => handleAdd(item.id, item.name)}
                className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-[#FF6B2C] hover:bg-[#EA580C] text-white text-xs font-bold"
              >
                <Plus className="w-3.5 h-3.5" />
                Add
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
