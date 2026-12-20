import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Plus, Search } from 'lucide-react';
import { api } from '../api';
import { useApp } from '../context/AppContext';
import type { SwiggyDish } from '../types';

interface MenuItem {
  id: string;
  name: string;
  description?: string;
  price?: number;
  inStock?: number;
  isVeg?: boolean;
  hasVariants?: boolean;
  hasAddons?: boolean;
}

interface MenuCategory {
  title: string;
  items?: MenuItem[];
  subcategories?: MenuCategory[];
}

interface RestaurantMenu {
  restaurant?: {
    id?: string;
    name?: string;
    areaName?: string;
    cuisines?: string[];
    isOpen?: boolean;
  };
  categories?: MenuCategory[];
  hasMore?: boolean;
  page?: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function getMenu(value: unknown): RestaurantMenu {
  if (!isRecord(value)) return {};
  const categories = Array.isArray(value.categories)
    ? value.categories.filter(isRecord).map((category) => ({
        title: typeof category.title === 'string' ? category.title : 'Menu',
        items: Array.isArray(category.items)
          ? category.items.filter(isRecord).map((item) => ({
              id: String(item.id || ''),
              name: String(item.name || ''),
              description: typeof item.description === 'string' ? item.description : undefined,
              price: typeof item.price === 'number' ? item.price : undefined,
              inStock: typeof item.inStock === 'number' ? item.inStock : undefined,
              isVeg: typeof item.isVeg === 'boolean' ? item.isVeg : undefined,
              hasVariants: item.hasVariants === true,
              hasAddons: item.hasAddons === true
            }))
          : [],
        subcategories: Array.isArray(category.subcategories)
          ? category.subcategories.filter(isRecord).map((subcategory) => ({
              title: String(subcategory.title || 'Menu'),
              items: Array.isArray(subcategory.items)
                ? subcategory.items.filter(isRecord).map((item) => ({
                    id: String(item.id || ''),
                    name: String(item.name || ''),
                    description: typeof item.description === 'string' ? item.description : undefined,
                    price: typeof item.price === 'number' ? item.price : undefined,
                    inStock: typeof item.inStock === 'number' ? item.inStock : undefined,
                    isVeg: typeof item.isVeg === 'boolean' ? item.isVeg : undefined,
                    hasVariants: item.hasVariants === true,
                    hasAddons: item.hasAddons === true
                  }))
                : []
            }))
          : undefined
      }))
    : [];
  return {
    restaurant: isRecord(value.restaurant)
      ? {
          id: typeof value.restaurant.id === 'string' ? value.restaurant.id : undefined,
          name: typeof value.restaurant.name === 'string' ? value.restaurant.name : undefined,
          areaName: typeof value.restaurant.areaName === 'string' ? value.restaurant.areaName : undefined,
          cuisines: Array.isArray(value.restaurant.cuisines)
            ? value.restaurant.cuisines.filter((cuisine): cuisine is string => typeof cuisine === 'string')
            : [],
          isOpen: typeof value.restaurant.isOpen === 'boolean' ? value.restaurant.isOpen : undefined
        }
      : undefined,
    categories,
    hasMore: value.hasMore === true,
    page: typeof value.page === 'number' ? value.page : undefined
  };
}

export const RestaurantPage: React.FC = () => {
  const { id = '' } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const addressId = searchParams.get('addressId') || '';
  const query = searchParams.get('q') || '';
  const { setCart, notify } = useApp();
  const [menu, setMenu] = useState<RestaurantMenu | null>(null);
  const [searchedItems, setSearchedItems] = useState<SwiggyDish[]>([]);
  const [loading, setLoading] = useState(true);
  const [addingId, setAddingId] = useState<string | null>(null);

  useEffect(() => {
    if (!addressId || !id) {
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    void api
      .getRestaurantDetails(id, addressId)
      .then(({ menu: result }) => {
        if (active) setMenu(getMenu(result));
      })
      .catch((error: unknown) => {
        if (active) notify(error instanceof Error ? error.message : 'Could not load live menu.', 'error');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [addressId, id, notify]);

  useEffect(() => {
    if (!query || !addressId || !id) return;
    let active = true;
    void api
      .callSwiggyTool('search_menu', {
        query,
        restaurantIdOfAddedItem: id,
        addressId
      })
      .then(({ result }) => {
        if (!active || !isRecord(result)) return;
        const found = Array.isArray(result.items) ? result.items : [];
        setSearchedItems(found.filter(isRecord).map((item) => ({
          id: typeof item.menu_item_id === 'string' ? item.menu_item_id : '',
          menu_item_id: typeof item.menu_item_id === 'string' ? item.menu_item_id : undefined,
          name: String(item.name || ''),
          price: typeof item.price === 'number' ? item.price : undefined,
          description: typeof item.description === 'string' ? item.description : undefined,
          hasVariants: item.hasVariants === true,
          hasAddons: item.hasAddons === true,
          restaurant_id: id,
          restaurant_name: menu?.restaurant?.name
        })));
      })
      .catch((error: unknown) => {
        if (active) notify(error instanceof Error ? error.message : 'Could not search this menu.', 'error');
      });
    return () => {
      active = false;
    };
  }, [addressId, id, menu?.restaurant?.name, query, notify]);

  const menuItems = useMemo(() => {
    const categories = menu?.categories || [];
    return categories.flatMap((category) => [
      ...(category.items || []),
      ...(category.subcategories || []).flatMap((subcategory) => subcategory.items || [])
    ]);
  }, [menu]);

  const addItem = async (item: MenuItem | SwiggyDish) => {
    const itemId = 'menu_item_id' in item ? item.menu_item_id : item.id;
    if (!addressId || !id || !itemId || item.hasVariants || item.hasAddons) return;
    setAddingId(itemId);
    try {
      const { cart } = await api.addToCart({
        addressId,
        restaurantId: id,
        restaurantName: menu?.restaurant?.name,
        cartItems: [{ menu_item_id: itemId, quantity: 1 }]
      });
      setCart(cart);
      notify(`Added ${item.name} to your Swiggy cart.`, 'success');
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Could not update your Swiggy cart.', 'error');
    } finally {
      setAddingId(null);
    }
  };

  if (!addressId) {
    return (
      <section className="rounded-3xl bg-white border border-orange-100 p-8 text-center space-y-3">
        <p className="font-semibold">Select a saved Swiggy address before viewing menus.</p>
        <Link to="/discover" className="text-sm font-semibold text-[#EA580C] underline">
          Back to food search
        </Link>
      </section>
    );
  }

  if (loading) {
    return <div className="py-16 text-center text-sm text-slate-500">Loading Swiggy menu...</div>;
  }

  if (!menu) {
    return (
      <section className="rounded-3xl bg-white border border-orange-100 p-8 text-center space-y-3">
        <p className="font-semibold">Swiggy did not return this restaurant menu.</p>
        <Link to="/discover" className="text-sm font-semibold text-[#EA580C] underline">
          Back to food search
        </Link>
      </section>
    );
  }

  const restaurant = menu.restaurant;
  const shownItems = query ? searchedItems : menuItems;

  return (
    <div className="space-y-6">
      <Link to={`/discover?addressId=${encodeURIComponent(addressId)}`} className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600">
        <ArrowLeft className="w-4 h-4" /> Back to search
      </Link>
      <header className="rounded-3xl bg-white border border-orange-100 p-6">
        <p className="text-xs uppercase tracking-wide text-[#EA580C]">Live Swiggy menu</p>
        <h1 className="mt-1 font-display text-2xl font-bold">{restaurant?.name || 'Restaurant'}</h1>
        <p className="mt-2 text-sm text-slate-600">
          {restaurant?.cuisines?.join(', ')}
          {restaurant?.areaName ? ` · ${restaurant.areaName}` : ''}
        </p>
        {restaurant?.isOpen === false && (
          <p className="mt-3 text-sm font-semibold text-red-700">Swiggy reports this restaurant is closed.</p>
        )}
      </header>

      {query && (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            const form = event.currentTarget;
            const nextQuery = new FormData(form).get('query')?.toString().trim() || '';
            if (nextQuery) window.location.search = `?addressId=${encodeURIComponent(addressId)}&q=${encodeURIComponent(nextQuery)}`;
          }}
          className="flex gap-2"
        >
          <input name="query" defaultValue={query} className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-sm" />
          <button type="submit" className="rounded-xl bg-slate-900 px-4 text-white"><Search className="h-4 w-4" /></button>
        </form>
      )}

      {shownItems.length === 0 ? (
        <p className="rounded-2xl bg-white p-5 text-sm text-slate-600">
          No menu items were returned by Swiggy for this view.
        </p>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {shownItems.map((item, index) => {
            const itemId = 'menu_item_id' in item ? item.menu_item_id : item.id;
            const isAvailable = !('inStock' in item) || item.inStock !== 0;
            return (
              <article key={itemId || `${item.name}-${index}`} className="rounded-2xl bg-white p-4 border border-orange-100 flex justify-between gap-4">
                <div>
                  <h2 className="font-display font-bold">{item.name}</h2>
                  {'description' in item && item.description && (
                    <p className="mt-1 text-xs text-slate-600">{item.description}</p>
                  )}
                  {'price' in item && typeof item.price === 'number' && (
                    <p className="mt-2 text-sm font-bold">₹{item.price}</p>
                  )}
                  {(item.hasVariants || item.hasAddons) && (
                    <p className="mt-2 text-xs text-amber-800">Customization choices are required before adding this item.</p>
                  )}
                </div>
                <button
                  type="button"
                  disabled={!isAvailable || !itemId || item.hasVariants || item.hasAddons || addingId === itemId}
                  onClick={() => void addItem(item)}
                  className="self-center inline-flex items-center gap-1 rounded-xl bg-[#FF6B2C] px-3 py-2 text-xs font-semibold text-white disabled:opacity-40"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {addingId === itemId ? 'Adding...' : 'Add'}
                </button>
              </article>
            );
          })}
        </div>
      )}
      {menu.hasMore && (
        <p className="text-center text-xs text-slate-500">
          More menu categories are available. Swiggy returned page {menu.page || 1}.
        </p>
      )}
    </div>
  );
};
