import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, MapPin, Search, Star, Clock, Plus } from 'lucide-react';
import { api } from '../api';
import { useApp } from '../context/AppContext';
import type { SwiggyAddress, SwiggyAddresses, SwiggyDish, SwiggyRestaurant } from '../types';

const SAVED_ADDRESS_KEY = 'mess-gap-swiggy-address';

export const DiscoverPage: React.FC = () => {
  const { swiggyStatus, cart, setCart, notify } = useApp();
  const [addresses, setAddresses] = useState<SwiggyAddress[]>([]);
  const [addressPagination, setAddressPagination] = useState<SwiggyAddresses['pagination']>();
  const [addressId, setAddressId] = useState(
    () => window.localStorage.getItem(SAVED_ADDRESS_KEY) || ''
  );
  const [query, setQuery] = useState('');
  const [restaurants, setRestaurants] = useState<SwiggyRestaurant[]>([]);
  const [dishes, setDishes] = useState<SwiggyDish[]>([]);
  const [loadingAddresses, setLoadingAddresses] = useState(false);
  const [searching, setSearching] = useState(false);
  const [addingId, setAddingId] = useState<string | null>(null);

  useEffect(() => {
    if (!swiggyStatus?.authenticated) return;
    let active = true;
    setLoadingAddresses(true);
    void api
      .getSwiggyAddresses()
      .then(({ addresses: result }) => {
        if (!active) return;
        const available = result.addresses || [];
        setAddresses(available);
        setAddressPagination(result.pagination);
        const selected = available.find((address) => address.id === addressId);
        const totalAddresses = result.pagination?.total ?? available.length;
        if (!selected && totalAddresses === 1 && available.length === 1) {
          setAddressId(available[0].id);
          window.localStorage.setItem(SAVED_ADDRESS_KEY, available[0].id);
        }
      })
      .catch((error: unknown) => {
        if (active) notify(error instanceof Error ? error.message : 'Could not load Swiggy addresses.', 'error');
      })
      .finally(() => {
        if (active) setLoadingAddresses(false);
      });
    return () => {
      active = false;
    };
  }, [swiggyStatus?.authenticated, notify]);

  const handleSearch = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!addressId) {
      notify('Select a saved Swiggy delivery address before searching.', 'error');
      return;
    }
    if (!query.trim()) {
      notify('Enter a restaurant or dish to search.', 'error');
      return;
    }

    setSearching(true);
    try {
      const result = await api.discoverFood({ query: query.trim(), addressId });
      setRestaurants(result.restaurants.restaurants || []);
      setDishes(result.dishes.items || []);
    } catch (error) {
      setRestaurants([]);
      setDishes([]);
      notify(error instanceof Error ? error.message : 'Swiggy food search failed.', 'error');
    } finally {
      setSearching(false);
    }
  };

  const handleAdd = async (dish: SwiggyDish) => {
    const itemId = dish.menu_item_id;
    const restaurantId = dish.restaurant_id || dish.restaurantId;
    const restaurantName = dish.restaurant_name || dish.restaurantName;
    if (!addressId || !itemId || !restaurantId || dish.hasVariants || dish.hasAddons) return;

    setAddingId(itemId);
    try {
      const result = await api.addToCart({
        addressId,
        restaurantId,
        restaurantName,
        cartItems: [{ menu_item_id: itemId, quantity: 1 }]
      });
      setCart(result.cart);
      notify(`Added ${dish.name} to your Swiggy cart.`, 'success');
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Could not update your Swiggy cart.', 'error');
    } finally {
      setAddingId(null);
    }
  };

  const handleLoadMoreAddresses = async () => {
    if (!addressPagination?.hasMore || loadingAddresses) return;
    setLoadingAddresses(true);
    try {
      const { addresses: result } = await api.getSwiggyAddresses(addressPagination.page + 1);
      setAddresses((current) => [...current, ...result.addresses]);
      setAddressPagination(result.pagination);
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Could not load more Swiggy addresses.', 'error');
    } finally {
      setLoadingAddresses(false);
    }
  };

  const restaurantResults = restaurants.filter(
    (restaurant) => restaurant.availabilityStatus === 'OPEN'
  );

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-[#EA580C]">
            Live Swiggy Food
          </span>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A]">
            Discover Plan B Alternatives
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Results, availability, and prices come from Swiggy. No sample catalog is shown.
          </p>
        </div>
        <Link
          to="/cart"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0F172A] text-white text-sm font-semibold"
        >
          Review Cart <ArrowRight className="w-4 h-4" />
          {cart?.data?.items?.length ? ` (${cart.data.items.length})` : ''}
        </Link>
      </header>

      {!swiggyStatus?.authenticated ? (
        <section className="rounded-3xl bg-white border border-orange-100 p-8 text-center space-y-3">
          <h2 className="font-display text-xl font-bold">Connect Swiggy to search live food</h2>
          <p className="text-sm text-slate-600">
            Search is unavailable until Swiggy production access and your account authorization are configured.
          </p>
          <Link to="/profile" className="inline-block px-4 py-2 rounded-xl bg-[#FF6B2C] text-white text-sm font-semibold">
            Swiggy connection settings
          </Link>
        </section>
      ) : (
        <>
          <section className="bg-white rounded-3xl p-5 border border-orange-100 shadow-sm space-y-4">
            {swiggyStatus.message && (
              <p role="alert" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
                {swiggyStatus.message}
              </p>
            )}
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500">
              Delivery address
              <span className="relative block mt-1">
                <MapPin className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <select
                  value={addressId}
                  disabled={loadingAddresses}
                  onChange={(event) => {
                    setAddressId(event.target.value);
                    window.localStorage.setItem(SAVED_ADDRESS_KEY, event.target.value);
                    setRestaurants([]);
                    setDishes([]);
                  }}
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 bg-white text-sm normal-case"
                >
                  <option value="">
                    {loadingAddresses ? 'Loading saved addresses...' : 'Choose a saved Swiggy address'}
                  </option>
                  {addresses.map((address) => (
                    <option value={address.id} key={address.id}>
                      {address.addressCategory ? `${address.addressCategory}: ` : ''}
                      {address.addressLine}
                    </option>
                  ))}
                </select>
              </span>
            </label>
            {addressPagination?.hasMore && (
              <button
                type="button"
                disabled={loadingAddresses}
                onClick={() => void handleLoadMoreAddresses()}
                className="text-xs font-semibold text-[#EA580C] disabled:opacity-50"
              >
                {loadingAddresses ? 'Loading addresses...' : 'Load more saved addresses'}
              </button>
            )}

            <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search restaurants or dishes"
                  className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-200 text-sm"
                  required
                />
              </div>
              <button
                type="submit"
                disabled={searching || !addressId}
                className="px-5 py-3 rounded-xl bg-[#FF6B2C] text-white text-sm font-semibold disabled:opacity-50"
              >
                {searching ? 'Searching Swiggy...' : 'Search'}
              </button>
            </form>
          </section>

          {restaurants.length === 0 && dishes.length === 0 && !searching ? (
            <p className="py-12 text-center text-sm text-slate-500">
              Choose your delivery address and search to view live Swiggy results.
            </p>
          ) : null}

          {restaurants.length > 0 && (
            <section className="space-y-3">
              <h2 className="font-display text-lg font-bold">Restaurants</h2>
              {restaurantResults.length === 0 ? (
                <p className="rounded-2xl bg-white p-4 text-sm text-slate-600">
                  Swiggy returned no restaurants marked open for this search.
                </p>
              ) : (
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {restaurantResults.map((restaurant) => (
                    <Link
                      key={restaurant.id || restaurant.name}
                      to={`/restaurants/${encodeURIComponent(restaurant.id || '')}?addressId=${encodeURIComponent(addressId)}`}
                      className="rounded-2xl bg-white p-4 border border-orange-100 hover:border-orange-300"
                    >
                      <h3 className="font-display font-bold">{restaurant.name}</h3>
                      <p className="mt-1 text-xs text-slate-600">
                        {restaurant.cuisines?.join(', ')}
                        {restaurant.areaName ? ` · ${restaurant.areaName}` : ''}
                      </p>
                      <div className="mt-3 flex flex-wrap gap-3 text-xs text-slate-600">
                        {restaurant.avgRating !== undefined && (
                          <span className="inline-flex items-center gap-1">
                            <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                            {restaurant.avgRating}
                          </span>
                        )}
                        {restaurant.distanceKm !== undefined && <span>{restaurant.distanceKm} km</span>}
                        {restaurant.deliveryTimeMinutes !== undefined && (
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5" />
                            {restaurant.deliveryTimeMinutes} min
                          </span>
                        )}
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </section>
          )}

          {dishes.length > 0 && (
            <section className="space-y-3">
              <h2 className="font-display text-lg font-bold">Dishes</h2>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {dishes.map((dish, index) => {
                  const restaurantId = dish.restaurant_id || dish.restaurantId;
                  const restaurantName = dish.restaurant_name || dish.restaurantName;
                  const hasOptions = Boolean(dish.hasVariants || dish.hasAddons);
                  return (
                    <article
                      key={dish.menu_item_id || dish.id || `${dish.name}-${index}`}
                      className="rounded-2xl bg-white p-4 border border-orange-100 space-y-2"
                    >
                      <h3 className="font-display font-bold">{dish.name}</h3>
                      {restaurantId && restaurantName && (
                        <Link
                          to={`/restaurants/${encodeURIComponent(restaurantId)}?addressId=${encodeURIComponent(addressId)}&q=${encodeURIComponent(dish.name)}`}
                          className="text-xs text-[#EA580C] hover:underline"
                        >
                          {restaurantName}
                        </Link>
                      )}
                      {dish.description && <p className="text-xs text-slate-600">{dish.description}</p>}
                      {dish.price !== undefined && (
                        <p className="font-bold text-sm">₹{dish.price}</p>
                      )}
                      {hasOptions || !dish.menu_item_id || !restaurantId ? (
                        restaurantId ? (
                          <Link
                            to={`/restaurants/${encodeURIComponent(restaurantId)}?addressId=${encodeURIComponent(addressId)}&q=${encodeURIComponent(dish.name)}`}
                            className="inline-flex items-center gap-1 rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-white"
                          >
                            View item options <ArrowRight className="h-3.5 w-3.5" />
                          </Link>
                        ) : (
                          <p className="text-xs text-slate-500">Swiggy did not return an item ID.</p>
                        )
                      ) : (
                        <button
                          type="button"
                          disabled={addingId === dish.menu_item_id}
                          onClick={() => void handleAdd(dish)}
                          className="inline-flex items-center gap-1 rounded-xl bg-[#FF6B2C] px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          {addingId === dish.menu_item_id ? 'Adding...' : 'Add to Swiggy cart'}
                        </button>
                      )}
                    </article>
                  );
                })}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
};
