import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ShoppingBag,
  Minus,
  Plus,
  Trash2,
  Tag,
  CheckCircle2,
  ShieldAlert,
  ArrowRight
} from 'lucide-react';
import { api } from '../api';
import { useApp } from '../context/AppContext';

export const CartPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const isDemoJourney = searchParams.get('demo') === '1';

  const { profile, cart, setCart, swiggyStatus, activeSkipId, notify } = useApp();
  const [couponInput, setCouponInput] = useState(cart?.couponCode || '');
  const [deliveryAddress, setDeliveryAddress] = useState(
    profile ? `${profile.hostelType} Gate, ${profile.location}` : 'Hostel Main Gate, Campus'
  );
  const [paymentMethod, setPaymentMethod] = useState<
    'Demo UPI' | 'Demo Cash on Delivery' | 'Demo Student Wallet'
  >('Demo UPI');
  const [confirmedByUser, setConfirmedByUser] = useState(false);
  const [placing, setPlacing] = useState(false);

  const handleQuantity = async (itemId: string, nextQty: number) => {
    try {
      const res = await api.updateCartItem(itemId, nextQty);
      setCart(res.cart);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to update cart', 'error');
    }
  };

  const handleApplyCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await api.applyCoupon(couponInput || null);
      setCart(res.cart);
      if (res.cart.discountInr > 0) {
        notify(`Applied ${res.cart.couponCode}: ₹${res.cart.discountInr} off!`, 'success');
      } else {
        notify('Coupon not applicable (try MESSGAP25 above ₹100 or HOSTEL20 above ₹120).', 'info');
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to apply coupon', 'error');
    }
  };

  const handleClear = async () => {
    try {
      const res = await api.clearCart();
      setCart(res.cart);
      notify('Cart cleared.', 'info');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to clear cart', 'error');
    }
  };

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirmedByUser) {
      notify('Please tick the confirmation box before placing your order.', 'error');
      return;
    }

    setPlacing(true);
    try {
      const res = await api.placeOrder({
        deliveryAddress: deliveryAddress.trim(),
        paymentMethod,
        skipId: activeSkipId,
        confirmedByUser: true
      });
      setCart((prev) =>
        prev
          ? {
              ...prev,
              restaurantId: null,
              restaurantName: null,
              couponCode: null,
              discountInr: 0,
              subtotalInr: 0,
              deliveryFeeInr: 0,
              totalInr: 0,
              items: []
            }
          : null
      );
      notify('Simulated order placed! Redirecting to order tracking...', 'success');
      navigate(`/orders/${res.order.id}`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Order failed', 'error');
    } finally {
      setPlacing(false);
    }
  };

  if (!cart || cart.items.length === 0) {
    return (
      <div className="max-w-xl mx-auto bg-white rounded-3xl p-10 border border-orange-100 text-center space-y-4">
        <ShoppingBag className="w-12 h-12 text-orange-400 mx-auto" />
        <h1 className="font-display text-2xl font-bold text-[#0F172A]">Your Plan B Cart is Empty</h1>
        <p className="text-sm text-slate-600">
          Browse affordable meals near your hostel or PG and add items to review your total.
        </p>
        <Link
          to="/discover"
          className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#FF6B2C] hover:bg-[#EA580C] text-white font-semibold text-sm"
        >
          Discover Food
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {isDemoJourney && (
        <div className="rounded-2xl bg-[#0F172A] text-white p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="text-sm">
            <span className="font-bold text-[#FF6B2C]">Guided Demo Journey:</span> Dinner skip
            logged with ₹150 budget and item added. Review your total and tick the confirmation box
            to complete the simulated order.
          </div>
        </div>
      )}

      <div className="flex items-center justify-between">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-[#EA580C]">
            {swiggyStatus?.modeLabel ?? 'Demo Mode (Simulated)'}
          </span>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A]">
            Cart & Checkout
          </h1>
          <p className="text-sm text-slate-600">Ordering from {cart.restaurantName}</p>
        </div>

        <button
          type="button"
          onClick={handleClear}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-600 hover:underline"
        >
          <Trash2 className="w-3.5 h-3.5" />
          Clear Cart
        </button>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Cart Items */}
        <div className="lg:col-span-2 space-y-4">
          <div className="bg-white rounded-3xl p-5 border border-orange-100 shadow-sm space-y-3">
            {cart.items.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-4 py-3 border-b border-slate-100 last:border-b-0"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={item.imageUrl}
                    alt={item.name}
                    className="w-14 h-14 rounded-xl object-cover shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${
                          item.isVeg ? 'bg-emerald-600' : 'bg-red-600'
                        }`}
                      />
                      <span className="font-display font-bold text-sm text-[#0F172A] truncate">
                        {item.name}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">₹{item.priceInr} each</div>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <div className="flex items-center border border-slate-200 rounded-xl bg-[#FFF9F2]">
                    <button
                      type="button"
                      onClick={() => handleQuantity(item.id, item.quantity - 1)}
                      aria-label={`Decrease ${item.name}`}
                      className="p-2 text-slate-700 hover:text-[#EA580C]"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="px-2.5 text-sm font-bold">{item.quantity}</span>
                    <button
                      type="button"
                      onClick={() => handleQuantity(item.id, item.quantity + 1)}
                      aria-label={`Increase ${item.name}`}
                      className="p-2 text-slate-700 hover:text-[#EA580C]"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="w-16 text-right font-display font-bold text-sm text-[#0F172A]">
                    ₹{item.priceInr * item.quantity}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Demo Coupon */}
          <form
            onSubmit={handleApplyCoupon}
            className="bg-white rounded-3xl p-5 border border-orange-100 shadow-sm flex flex-col sm:flex-row gap-3 items-stretch sm:items-center"
          >
            <div className="flex items-center gap-2 text-sm font-semibold text-[#0F172A] shrink-0">
              <Tag className="w-4 h-4 text-[#FF6B2C]" />
              Demo Promo:
            </div>
            <input
              type="text"
              placeholder="Try MESSGAP25 or HOSTEL20"
              value={couponInput}
              onChange={(e) => setCouponInput(e.target.value)}
              className="flex-1 px-3.5 py-2 rounded-xl border border-slate-200 text-sm uppercase"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-[#0F172A] text-white text-sm font-semibold"
            >
              Apply
            </button>
          </form>
        </div>

        {/* Checkout Form */}
        <form
          onSubmit={handleCheckout}
          className="bg-white rounded-3xl p-6 border border-orange-100 shadow-sm space-y-4 h-fit"
        >
          <h2 className="font-display text-lg font-bold text-[#0F172A]">Order Summary</h2>

          <div className="space-y-2 text-sm border-b border-slate-100 pb-3">
            <div className="flex justify-between text-slate-600">
              <span>Item Subtotal</span>
              <span>₹{cart.subtotalInr}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Simulated Delivery Fee</span>
              <span>₹{cart.deliveryFeeInr}</span>
            </div>
            {cart.discountInr > 0 && (
              <div className="flex justify-between text-emerald-700 font-semibold">
                <span>Promo ({cart.couponCode})</span>
                <span>-₹{cart.discountInr}</span>
              </div>
            )}
            <div className="flex justify-between text-base font-display font-extrabold text-[#0F172A] pt-1">
              <span>Total</span>
              <span>₹{cart.totalInr}</span>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Delivery Address
            </label>
            <input
              required
              type="text"
              value={deliveryAddress}
              onChange={(e) => setDeliveryAddress(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Payment Method (Simulated)
            </label>
            <select
              value={paymentMethod}
              onChange={(e) =>
                setPaymentMethod(
                  e.target.value as 'Demo UPI' | 'Demo Cash on Delivery' | 'Demo Student Wallet'
                )
              }
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
            >
              <option value="Demo UPI">Demo UPI</option>
              <option value="Demo Cash on Delivery">Demo Cash on Delivery</option>
              <option value="Demo Student Wallet">Demo Student Wallet</option>
            </select>
          </div>

          <div className="rounded-2xl bg-[#FFF9F2] p-3.5 border border-orange-200 text-xs text-slate-700 space-y-2">
            <div className="flex items-start gap-2">
              <ShieldAlert className="w-4 h-4 text-[#EA580C] shrink-0 mt-0.5" />
              <span>
                This is a simulated demo order. No real payment or Swiggy order will be placed
                unless Live Swiggy MCP is enabled and authenticated.
              </span>
            </div>
            <label className="flex items-start gap-2 cursor-pointer font-semibold text-[#0F172A]">
              <input
                type="checkbox"
                checked={confirmedByUser}
                onChange={(e) => setConfirmedByUser(e.target.checked)}
                className="mt-0.5 accent-[#FF6B2C]"
              />
              <span>I confirm I want to place this demo order for ₹{cart.totalInr}.</span>
            </label>
          </div>

          <button
            type="submit"
            disabled={placing || !confirmedByUser}
            className="w-full inline-flex items-center justify-center gap-2 py-3.5 rounded-xl bg-[#FF6B2C] hover:bg-[#EA580C] text-white font-semibold text-sm disabled:opacity-50"
          >
            <CheckCircle2 className="w-4 h-4" />
            {placing ? 'Placing Demo Order...' : `Confirm & Place Demo Order (₹${cart.totalInr})`}
          </button>
        </form>
      </div>
    </div>
  );
};
