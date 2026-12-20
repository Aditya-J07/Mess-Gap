import React, { useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, Check, X, CalendarDays } from 'lucide-react';
import { api } from '../api';
import { useApp } from '../context/AppContext';
import type { MealType, MessMenu, MessMenuItem } from '../types';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const MEALS: MealType[] = ['Breakfast', 'Lunch', 'Snacks', 'Dinner'];

export const MessMenuPage: React.FC = () => {
  const { notify } = useApp();
  const [menus, setMenus] = useState<MessMenu[]>([]);
  const [selectedDay, setSelectedDay] = useState('Monday');
  const [loading, setLoading] = useState(true);

  // Add item form
  const [newMealType, setNewMealType] = useState<MealType>('Dinner');
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState('Main');
  const [newIsVeg, setNewIsVeg] = useState(true);
  const [newCalories, setNewCalories] = useState('');

  // Inline edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editCategory, setEditCategory] = useState('');
  const [editIsVeg, setEditIsVeg] = useState(true);

  const loadMenus = async (day: string) => {
    setLoading(true);
    try {
      const res = await api.getMessMenus(day);
      setMenus(res.menus);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to load mess menu', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadMenus(selectedDay);
  }, [selectedDay]);

  const handleAddItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    try {
      await api.addMessMenuItem({
        dayOfWeek: selectedDay,
        mealType: newMealType,
        name: newName.trim(),
        category: newCategory.trim() || 'Main',
        isVeg: newIsVeg,
        caloriesEst: newCalories ? Number(newCalories) : null
      });
      setNewName('');
      setNewCalories('');
      notify('Menu item added.', 'success');
      await loadMenus(selectedDay);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to add item', 'error');
    }
  };

  const startEdit = (item: MessMenuItem) => {
    setEditingId(item.id);
    setEditName(item.name);
    setEditCategory(item.category);
    setEditIsVeg(item.isVeg);
  };

  const saveEdit = async (itemId: string) => {
    try {
      await api.updateMessMenuItem(itemId, {
        name: editName.trim(),
        category: editCategory.trim(),
        isVeg: editIsVeg
      });
      setEditingId(null);
      notify('Menu item updated.', 'success');
      await loadMenus(selectedDay);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to update item', 'error');
    }
  };

  const deleteItem = async (itemId: string) => {
    try {
      await api.deleteMessMenuItem(itemId);
      notify('Menu item deleted.', 'info');
      await loadMenus(selectedDay);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to delete item', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A] flex items-center gap-2">
            <CalendarDays className="w-7 h-7 text-[#FF6B2C]" />
            Mess Menu Manager
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Add, edit, or delete dishes in your weekly hostel/PG timetable.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {DAYS.map((day) => (
            <button
              key={day}
              type="button"
              onClick={() => setSelectedDay(day)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                selectedDay === day
                  ? 'bg-[#0F172A] text-white border-[#0F172A]'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-orange-300'
              }`}
            >
              {day.slice(0, 3)}
            </button>
          ))}
        </div>
      </div>

      {/* Add New Item Form */}
      <form
        onSubmit={handleAddItem}
        className="bg-white rounded-3xl p-5 border border-orange-100 shadow-sm grid sm:grid-cols-6 gap-3 items-end"
      >
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">Meal</label>
          <select
            value={newMealType}
            onChange={(e) => setNewMealType(e.target.value as MealType)}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
          >
            {MEALS.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </div>

        <div className="sm:col-span-2">
          <label className="block text-xs font-semibold text-slate-600 mb-1">Dish Name</label>
          <input
            required
            type="text"
            placeholder="e.g., Paneer Bhurji"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">Category</label>
          <input
            type="text"
            placeholder="Main / Side"
            value={newCategory}
            onChange={(e) => setNewCategory(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">Type & kcal</label>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setNewIsVeg((v) => !v)}
              className={`px-2.5 py-2 rounded-xl text-xs font-semibold border ${
                newIsVeg
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-red-50 text-red-700 border-red-200'
              }`}
            >
              {newIsVeg ? 'Veg' : 'Non-Veg'}
            </button>
            <input
              type="number"
              placeholder="kcal"
              value={newCalories}
              onChange={(e) => setNewCalories(e.target.value)}
              className="w-full px-2.5 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
        </div>

        <button
          type="submit"
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#FF6B2C] hover:bg-[#EA580C] text-white text-sm font-semibold"
        >
          <Plus className="w-4 h-4" />
          Add Item
        </button>
      </form>

      {/* Meals List */}
      {loading ? (
        <div className="py-12 text-center text-sm text-slate-500">Loading {selectedDay} menu...</div>
      ) : (
        <div className="grid md:grid-cols-2 gap-5">
          {MEALS.map((mealType) => {
            const menu = menus.find((m) => m.mealType === mealType);
            return (
              <div
                key={mealType}
                className="bg-white rounded-3xl p-5 border border-orange-100 shadow-sm space-y-3"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="font-display text-lg font-bold text-[#0F172A]">{mealType}</h2>
                    <p className="text-xs text-slate-500">
                      {menu?.timingLabel || 'Standard mess hours'}
                    </p>
                  </div>
                  <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-[#FFF9F2] text-slate-700 border border-orange-100">
                    {menu?.items.length ?? 0} items
                  </span>
                </div>

                {!menu || menu.items.length === 0 ? (
                  <p className="text-xs text-slate-500 py-4 text-center bg-[#FFF9F2] rounded-2xl">
                    No items listed for {selectedDay} {mealType}.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {menu.items.map((item) => (
                      <div
                        key={item.id}
                        className="rounded-xl bg-[#FFF9F2] px-3.5 py-2.5 border border-orange-100 flex items-center justify-between gap-2"
                      >
                        {editingId === item.id ? (
                          <div className="flex-1 flex flex-wrap items-center gap-2">
                            <input
                              type="text"
                              value={editName}
                              onChange={(e) => setEditName(e.target.value)}
                              className="flex-1 min-w-32 px-2.5 py-1 rounded-lg border border-slate-300 text-sm bg-white"
                            />
                            <input
                              type="text"
                              value={editCategory}
                              onChange={(e) => setEditCategory(e.target.value)}
                              className="w-24 px-2.5 py-1 rounded-lg border border-slate-300 text-sm bg-white"
                            />
                            <button
                              type="button"
                              onClick={() => setEditIsVeg((v) => !v)}
                              className="px-2 py-1 rounded-lg text-xs font-semibold bg-white border border-slate-300"
                            >
                              {editIsVeg ? 'Veg' : 'Non-Veg'}
                            </button>
                            <button
                              type="button"
                              onClick={() => saveEdit(item.id)}
                              aria-label="Save item"
                              className="p-1.5 rounded-lg bg-emerald-600 text-white"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              aria-label="Cancel edit"
                              className="p-1.5 rounded-lg bg-slate-200 text-slate-700"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <>
                            <div className="flex items-center gap-2.5">
                              <span
                                className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                                  item.isVeg ? 'bg-emerald-600' : 'bg-red-600'
                                }`}
                              />
                              <div>
                                <div className="text-sm font-semibold text-[#0F172A]">
                                  {item.name}
                                </div>
                                <div className="text-[11px] text-slate-500">
                                  {item.category}
                                  {item.caloriesEst ? ` • ~${item.caloriesEst} kcal` : ''}
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => startEdit(item)}
                                aria-label={`Edit ${item.name}`}
                                className="p-1.5 rounded-lg text-slate-500 hover:text-[#0F172A] hover:bg-white"
                              >
                                <Pencil className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => deleteItem(item.id)}
                                aria-label={`Delete ${item.name}`}
                                className="p-1.5 rounded-lg text-slate-500 hover:text-red-600 hover:bg-white"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
