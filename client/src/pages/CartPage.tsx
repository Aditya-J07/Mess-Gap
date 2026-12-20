import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Minus, Plus, ShoppingBag, Tag, Trash2 } from 'lucide-react';
import { api } from '../api';
import { useApp } from '../context/AppContext';
import type {
  SwiggyAddress,
  SwiggyAddresses,
  SwiggyCartItem,
  SwiggyFoodCart
} from '../types';

const SAVED_ADDRESS_KEY = 'mess-gap-swiggy-address';

interface PaymentChoice {
  label: string;
  paymentMethod: string;
  intentApp?: string;
  generateUPIQR?: boolean;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function getPaymentData(value: unknown): Record<string, unknown> | null {
  if (!isRecord(value)) return null;
  return isRecord(value.data) ? value.data : value;
}

function getSafePaymentUrl(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'upi:' ? url.toString() : null;
  } catch {
    return null;
  }
}

function getPaymentChoices(value: Record<string, unknown>): PaymentChoice[] {
  const choices: PaymentChoice[] = [];
  const cod = isRecord(value.cod) ? value.cod : null;
  if (cod?.available === true && typeof cod.id === 'string') {
    choices.push({
      label: typeof cod.displayName === 'string' ? cod.displayName : cod.id,
      paymentMethod: cod.id
    });
  }

  const wallet = isRecord(value.swiggyMoney) ? value.swiggyMoney : null;
  if (wallet?.available === true && typeof wallet.id === 'string') {
    choices.push({
      label: typeof wallet.displayName === 'string' ? wallet.displayName : 'Swiggy Money',
      paymentMethod: wallet.id
    });
  }

  const platforms = isRecord(value.platforms) ? value.platforms : null;
  const mobile = platforms && isRecord(platforms.mobile) ? platforms.mobile : null;
  const mobileMethods = mobile && Array.isArray(mobile.methods) ? mobile.methods : [];
  for (const method of mobileMethods) {
    if (!isRecord(method) || typeof method.id !== 'string') continue;
    choices.push({
      label: typeof method.displayName === 'string' ? method.displayName : method.id,
      paymentMethod: 'UPI',
      intentApp: method.id
    });
  }

  const desktop = platforms && isRecord(platforms.desktop) ? platforms.desktop : null;
  const desktopMethods = desktop && Array.isArray(desktop.methods) ? desktop.methods : [];
  if (desktopMethods.some((method) => isRecord(method) && method.kind === 'qr')) {
    choices.push({ label: 'UPI scan QR', paymentMethod: 'UPI', generateUPIQR: true });
  }
  return choices;
}

function cartItemsForUpdate(items: SwiggyCartItem[], omitId?: string, quantityChange?: { id: string; quantity: number }) {
  return items
    .map((item) => {
      if (item.menu_item_id === omitId) return null;
      const quantity =
        quantityChange?.id === item.menu_item_id ? quantityChange.quantity : item.quantity;
      if (quantity <= 0) return null;
      return {
        menu_item_id: item.menu_item_id,
        quantity,
        ...(item.variants?.length ? { variants: item.variants } : {}),
        ...(item.addons?.length ? { addons: item.addons } : {})
      };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);
}

export const CartPage: React.FC = () => {
  const navigate = useNavigate();
  const { cart, setCart, swiggyStatus, notify } = useApp();
  const [addresses, setAddresses] = useState<SwiggyAddress[]>([]);
  const [addressPagination, setAddressPagination] = useState<SwiggyAddresses['pagination']>();
  const [addressId, setAddressId] = useState(
    () => window.localStorage.getItem(SAVED_ADDRESS_KEY) || ''
  );
  const [loading, setLoading] = useState(true);
  const [couponCode, setCouponCode] = useState('');
  const [coupons, setCoupons] = useState<Array<Record<string, unknown>>>([]);
  const [confirmationId, setConfirmationId] = useState('');
  const [paymentChoices, setPaymentChoices] = useState<PaymentChoice[]>([]);
  const [selectedPayment, setSelectedPayment] = useState<PaymentChoice | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [working, setWorking] = useState(false);
  const [orderNotice, setOrderNotice] = useState('');
  const [pendingPayment, setPendingPayment] = useState<Record<string, unknown> | null>(null);
  const [clock, setClock] = useState(Date.now());

  const liveCart = cart as SwiggyFoodCart | null;
  const cartData = liveCart?.data;
  const items = cartData?.items || [];
  const pricing = cartData?.pricing;
  const total = pricing?.to_pay;
  const restaurantId = cartData?.restaurant?.id || '';
  const restaurantName = cartData?.restaurant?.name || '';

  const address = useMemo(
    () => addresses.find((candidate) => candidate.id === addressId),
    [addresses, addressId]
  );

  useEffect(() => {
    if (!swiggyStatus?.authenticated) {
      setLoading(false);
      return;
    }
    let active = true;
    void api
      .getSwiggyAddresses()
      .then(({ addresses: result }) => {
        if (!active) return;
        const available = result.addresses || [];
        setAddresses(available);
        setAddressPagination(result.pagination);
        const totalAddresses = result.pagination?.total ?? available.length;
        if (
          totalAddresses === 1 &&
          available.length === 1 &&
          !available.some((candidate) => candidate.id === addressId)
        ) {
          setAddressId(available[0].id);
          window.localStorage.setItem(SAVED_ADDRESS_KEY, available[0].id);
        }
      })
      .catch((error: unknown) => {
        if (active) notify(error instanceof Error ? error.message : 'Could not load saved addresses.', 'error');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [addressId, notify, swiggyStatus?.authenticated]);

  useEffect(() => {
    if (!swiggyStatus?.authenticated) return;
    let active = true;
    void api
      .getPendingPayments()
      .then(({ payments }) => {
        if (active && payments.length > 0) setPendingPayment(payments[0]);
      })
      .catch((error: unknown) => {
        if (active) notify(error instanceof Error ? error.message : 'Could not load pending Swiggy payments.', 'error');
      });
    return () => {
      active = false;
    };
  }, [notify, swiggyStatus?.authenticated]);

  useEffect(() => {
    if (!pendingPayment) return;
    const timer = window.setInterval(() => setClock(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [pendingPayment]);

  useEffect(() => {
    if (!addressId) {
      setCart(null);
      return;
    }
    let active = true;
    setLoading(true);
    void api
      .getCart(addressId)
      .then(({ cart: nextCart }) => {
        if (active) setCart(nextCart);
      })
      .catch((error: unknown) => {
        if (active) notify(error instanceof Error ? error.message : 'Could not load Swiggy cart.', 'error');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [addressId, notify, setCart]);

  const resetReview = () => {
    setConfirmationId('');
    setPaymentChoices([]);
    setSelectedPayment(null);
    setConfirmed(false);
    setOrderNotice('');
  };

  const handleUpdateQuantity = async (item: SwiggyCartItem, quantity: number) => {
    if (!addressId || !restaurantId) return;
    if ((item.variants?.length || item.addons?.length) && quantity > item.quantity) {
      const reuse = window.confirm(
        'This item has customizations. Add another with the same variants and add-ons? Choose Cancel to leave the cart unchanged.'
      );
      if (!reuse) return;
    }
    setWorking(true);
    resetReview();
    try {
      const result = await api.updateCart({
        addressId,
        restaurantId,
        restaurantName,
        cartItems: cartItemsForUpdate(items, undefined, { id: item.menu_item_id, quantity })
      });
      setCart(result.cart);
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Could not update Swiggy cart.', 'error');
    } finally {
      setWorking(false);
    }
  };

  const handleClear = async () => {
    if (!window.confirm('Clear the live Swiggy cart?')) return;
    setWorking(true);
    resetReview();
    try {
      await api.clearCart();
      setCart(null);
      notify('Swiggy cart cleared.', 'info');
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Could not clear Swiggy cart.', 'error');
    } finally {
      setWorking(false);
    }
  };

  const handleApplyCoupon = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!addressId || !couponCode.trim()) return;
    setWorking(true);
    resetReview();
    try {
      const { cart: nextCart } = await api.applyCoupon(
        addressId,
        couponCode.trim(),
        cartData?.cart_id
      );
      setCart(nextCart);
      notify('Swiggy returned the updated cart. Check the live discount before checkout.', 'info');
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Swiggy could not apply this coupon.', 'error');
    } finally {
      setWorking(false);
    }
  };

  const handleListCoupons = async () => {
    if (!addressId || !restaurantId) return;
    setWorking(true);
    try {
      const { result } = await api.callSwiggyTool('fetch_food_coupons', {
        addressId,
        restaurantId
      });
      if (isRecord(result) && Array.isArray(result.coupon_sections)) {
        const entries = result.coupon_sections
          .filter(isRecord)
          .flatMap((section) => (Array.isArray(section.coupons) ? section.coupons : []))
          .filter(isRecord);
        setCoupons(entries);
      } else {
        setCoupons([]);
      }
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Could not load live Swiggy coupons.', 'error');
    } finally {
      setWorking(false);
    }
  };

  const handleLoadMoreAddresses = async () => {
    if (!addressPagination?.hasMore || working) return;
    setWorking(true);
    try {
      const { addresses: result } = await api.getSwiggyAddresses(addressPagination.page + 1);
      setAddresses((current) => [...current, ...result.addresses]);
      setAddressPagination(result.pagination);
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Could not load more Swiggy addresses.', 'error');
    } finally {
      setWorking(false);
    }
  };

  const handlePrepareOrder = async () => {
    if (!addressId) return;
    setWorking(true);
    resetReview();
    try {
      const prepared = await api.prepareOrder(addressId);
      const choices = getPaymentChoices(prepared.paymentOptions);
      if (!choices.length) {
        notify('Swiggy returned no available payment methods for this cart.', 'error');
        return;
      }
      setConfirmationId(prepared.confirmationId);
      setPaymentChoices(choices);
      setSelectedPayment(choices[0]);
      setCart(prepared.cart);
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Could not prepare Swiggy checkout.', 'error');
    } finally {
      setWorking(false);
    }
  };

  const handlePlaceOrder = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!addressId || !confirmationId || !selectedPayment || !confirmed) return;
    setWorking(true);
    try {
      const { order } = await api.placeOrder({
        addressId,
        confirmationId,
        paymentMethod: selectedPayment.paymentMethod,
        intentApp: selectedPayment.intentApp,
        generateUPIQR: selectedPayment.generateUPIQR,
        confirmedByUser: true
      });
      const orderData = getPaymentData(order) || {};
      if (orderData.status === 'PENDING_PAYMENT') {
        const interval = typeof orderData.pollingIntervalInMs === 'number'
          ? orderData.pollingIntervalInMs
          : 0;
        setPendingPayment({
          ...orderData,
          nextPollAt: Date.now() + interval
        });
        setOrderNotice('Payment is pending. This order is not confirmed until Swiggy reports successful payment.');
        return;
      }
      if (orderData.normalizedStatus === 'success' || orderData.status === 'CONFIRMED') {
        const orderId = typeof orderData.orderId === 'string' ? orderData.orderId : '';
        if (orderId) {
          setCart(null);
          notify('Swiggy confirmed your order.', 'success');
          navigate(`/orders/${encodeURIComponent(orderId)}`);
          return;
        }
      }
      setOrderNotice('Swiggy returned an order response without a confirmed status. Check your Swiggy app before trying again.');
      resetReview();
    } catch (error) {
      notify(
        error instanceof Error
          ? `${error.message} Do not retry if Swiggy may have received the order; check your Swiggy app first.`
          : 'Swiggy checkout failed. Check your Swiggy app before retrying.',
        'error'
      );
    } finally {
      setWorking(false);
    }
  };

  const handleCheckPaymentStatus = async () => {
    if (!pendingPayment || typeof pendingPayment.orderId !== 'string') return;
    setWorking(true);
    try {
      const result = await api.checkPaymentStatus(pendingPayment.orderId);
      const paymentStatus = getPaymentData(result.paymentStatus);
      const confirmation = result.confirmedOrder
        ? getPaymentData(result.confirmedOrder)
        : null;
      if (paymentStatus?.confirmed === true || confirmation?.result === 'success') {
        const orderId = typeof pendingPayment.orderId === 'string'
          ? pendingPayment.orderId
          : '';
        setPendingPayment(null);
        setCart(null);
        notify('Swiggy confirmed your paid order.', 'success');
        navigate(`/orders/${encodeURIComponent(orderId)}`);
        return;
      }

      if (paymentStatus?.terminal === true) {
        setPendingPayment(null);
        const status = typeof paymentStatus.status === 'string'
          ? paymentStatus.status
          : 'terminal';
        setOrderNotice(`Swiggy reports this payment as ${status}. Check your Swiggy app before attempting another order.`);
        return;
      }

      const interval = typeof pendingPayment.pollingIntervalInMs === 'number'
        ? pendingPayment.pollingIntervalInMs
        : 0;
      setPendingPayment({
        ...pendingPayment,
        nextPollAt: Date.now() + interval
      });
      setOrderNotice('Swiggy still reports payment as pending. Complete payment in your UPI app and check again after the indicated wait.');
    } catch (error) {
      const interval = typeof pendingPayment.pollingIntervalInMs === 'number'
        ? pendingPayment.pollingIntervalInMs
        : 0;
      setPendingPayment({
        ...pendingPayment,
        nextPollAt: Date.now() + interval
      });
      notify(
        error instanceof Error ? error.message : 'Could not check Swiggy payment status.',
        'error'
      );
    } finally {
      setWorking(false);
    }
  };

  const paymentLaunchUrl = getSafePaymentUrl(pendingPayment?.bridgeUrl);
  const upiIntentUrl = getSafePaymentUrl(pendingPayment?.upiIntentUrl);
  const nextPaymentCheckAt = typeof pendingPayment?.nextPollAt === 'number'
    ? pendingPayment.nextPollAt
    : 0;

  if (!swiggyStatus?.authenticated) {
    return (
      <section className="max-w-xl mx-auto rounded-3xl bg-white p-8 border border-orange-100 text-center space-y-3">
        <ShoppingBag className="w-10 h-10 mx-auto text-orange-400" />
        <h1 className="font-display text-xl font-bold">Live Swiggy cart unavailable</h1>
        <p className="text-sm text-slate-600">{swiggyStatus?.message || 'Connect your Swiggy account first.'}</p>
        <Link to="/profile" className="inline-block px-4 py-2 rounded-xl bg-[#FF6B2C] text-white text-sm font-semibold">Connect Swiggy</Link>
      </section>
    );
  }

  if (!loading && !addressId) {
    return (
      <section className="max-w-xl mx-auto rounded-3xl bg-white p-8 border border-orange-100 text-center space-y-3">
        <h1 className="font-display text-xl font-bold">Choose a delivery address</h1>
        <select
          value={addressId}
          onChange={(event) => {
            setAddressId(event.target.value);
            window.localStorage.setItem(SAVED_ADDRESS_KEY, event.target.value);
          }}
          className="w-full rounded-xl border border-slate-200 bg-white p-3 text-sm"
        >
          <option value="">Select a saved Swiggy address</option>
          {addresses.map((saved) => <option key={saved.id} value={saved.id}>{saved.addressLine}</option>)}
        </select>
        {addresses.length === 0 && (
          <p className="text-sm text-slate-600">Add a delivery address to your Swiggy account, then refresh this page.</p>
        )}
        {addressPagination?.hasMore && (
          <button
            type="button"
            disabled={working}
            onClick={() => void handleLoadMoreAddresses()}
            className="text-xs font-semibold text-[#EA580C] disabled:opacity-50"
          >
            {working ? 'Loading addresses...' : 'Load more saved addresses'}
          </button>
        )}
        <Link to="/discover" className="inline-flex items-center gap-1 text-sm font-semibold text-[#EA580C]">Search food <ArrowRight className="h-4 w-4" /></Link>
      </section>
    );
  }

  if (loading) return <p className="py-16 text-center text-sm text-slate-500">Loading live Swiggy cart...</p>;

  if (!items.length) {
    return (
      <section className="max-w-xl mx-auto rounded-3xl bg-white p-8 border border-orange-100 text-center space-y-3">
        <ShoppingBag className="w-10 h-10 mx-auto text-orange-400" />
        <h1 className="font-display text-xl font-bold">Your Swiggy cart is empty</h1>
        <p className="text-sm text-slate-600">No sample items or prices are used. Search Swiggy to add live menu items.</p>
        <Link to="/discover" className="inline-flex items-center gap-1 rounded-xl bg-[#FF6B2C] px-4 py-2 text-sm font-semibold text-white">Discover food <ArrowRight className="h-4 w-4" /></Link>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      <header className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-[#EA580C]">Live Swiggy cart</p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold">Review before checkout</h1>
          <p className="mt-1 text-sm text-slate-600">{restaurantName} · Deliver to {address?.addressLine}</p>
        </div>
        <button type="button" disabled={working} onClick={() => void handleClear()} className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 disabled:opacity-50">
          <Trash2 className="h-4 w-4" /> Clear cart
        </button>
      </header>

      <div className="grid lg:grid-cols-3 gap-6">
        <section className="lg:col-span-2 space-y-4">
          <div className="rounded-3xl bg-white p-5 border border-orange-100">
            {items.map((item) => (
              <div key={item.menu_item_id} className="flex items-center justify-between gap-4 py-3 border-b last:border-0 border-slate-100">
                <div>
                  <p className="font-semibold">{item.name}</p>
                  <p className="text-xs text-slate-500">Quantity {item.quantity}</p>
                  {typeof item.total === 'number' && <p className="text-sm font-bold mt-1">₹{item.total}</p>}
                </div>
                <div className="flex items-center gap-2">
                  <button type="button" disabled={working} aria-label={`Decrease ${item.name}`} onClick={() => void handleUpdateQuantity(item, item.quantity - 1)} className="rounded-lg border p-2 disabled:opacity-50"><Minus className="h-3.5 w-3.5" /></button>
                  <span className="min-w-5 text-center text-sm font-bold">{item.quantity}</span>
                  <button type="button" disabled={working} aria-label={`Increase ${item.name}`} onClick={() => void handleUpdateQuantity(item, item.quantity + 1)} className="rounded-lg border p-2 disabled:opacity-50"><Plus className="h-3.5 w-3.5" /></button>
                </div>
              </div>
            ))}
          </div>

          <form onSubmit={(event) => void handleApplyCoupon(event)} className="rounded-3xl bg-white p-5 border border-orange-100 flex flex-col sm:flex-row gap-3">
            <label className="flex-1 text-xs font-semibold text-slate-600">
              <span className="inline-flex items-center gap-1 mb-1"><Tag className="h-3.5 w-3.5" /> Swiggy coupon</span>
              <input value={couponCode} onChange={(event) => setCouponCode(event.target.value)} placeholder="Enter coupon code" className="w-full rounded-xl border border-slate-200 p-2.5 text-sm uppercase" />
            </label>
            <button type="submit" disabled={working || !couponCode.trim()} className="self-end rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">Apply</button>
            <button type="button" disabled={working} onClick={() => void handleListCoupons()} className="self-end rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold disabled:opacity-50">Available coupons</button>
          </form>
          {coupons.length > 0 && (
            <section className="rounded-2xl bg-white p-4 border border-orange-100 space-y-2">
              {coupons.map((coupon, index) => (
                <div key={String(coupon.id || index)} className="flex items-center justify-between gap-3 text-sm">
                  <span>{String(coupon.title || coupon.id || 'Swiggy offer')} {coupon.applicable === false && '(not applicable)'}</span>
                  {typeof coupon.id === 'string' && coupon.applicable === true && (
                    <button type="button" onClick={() => { setCouponCode(coupon.id as string); }} className="text-xs font-semibold text-[#EA580C]">Use code</button>
                  )}
                </div>
              ))}
            </section>
          )}
        </section>

        <form onSubmit={(event) => void handlePlaceOrder(event)} className="rounded-3xl bg-white p-6 border border-orange-100 shadow-sm space-y-4 h-fit">
          <h2 className="font-display text-lg font-bold">Live order total</h2>
          <div className="space-y-2 text-sm border-b border-slate-100 pb-3">
            {pricing?.item_total !== undefined && <div className="flex justify-between"><span>Items</span><span>₹{pricing.item_total}</span></div>}
            {pricing?.delivery_charge !== undefined && <div className="flex justify-between"><span>Delivery</span><span>₹{pricing.delivery_charge}</span></div>}
            {pricing?.taxes_and_charges !== undefined && <div className="flex justify-between"><span>Taxes and charges</span><span>₹{pricing.taxes_and_charges}</span></div>}
            {(cartData?.offers?.coupon_discount || 0) > 0 && <div className="flex justify-between text-emerald-700"><span>Coupon discount</span><span>-₹{cartData?.offers?.coupon_discount}</span></div>}
            {total !== undefined && <div className="flex justify-between text-base font-extrabold"><span>To pay</span><span>₹{total}</span></div>}
          </div>
          {cartData?.offers?.coupon_applied && <p className="text-xs text-emerald-700">Swiggy reports coupon {cartData.offers.coupon_applied}; verify the discount shown above.</p>}

          {pendingPayment ? (
            <section className="space-y-3 rounded-2xl bg-amber-50 p-4" aria-live="polite">
              <p className="text-sm font-bold text-amber-950">Payment pending — order not confirmed</p>
              <p className="text-xs text-amber-900">
                Complete payment using the Swiggy payment link. This app checks status only when you request it and will not place the order again.
              </p>
              {paymentLaunchUrl && (
                <a
                  href={paymentLaunchUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white"
                >
                  Open Swiggy payment
                </a>
              )}
              {upiIntentUrl && upiIntentUrl !== paymentLaunchUrl && (
                <a href={upiIntentUrl} className="ml-2 inline-flex rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold">
                  Open UPI app
                </a>
              )}
              {!paymentLaunchUrl && !upiIntentUrl && (
                <p className="text-xs text-amber-900">Swiggy did not return a payment link. Check your Swiggy app.</p>
              )}
              <button
                type="button"
                disabled={working || clock < nextPaymentCheckAt}
                onClick={() => void handleCheckPaymentStatus()}
                className="w-full rounded-xl bg-[#FF6B2C] py-3 text-sm font-semibold text-white disabled:opacity-50"
              >
                {working
                  ? 'Checking with Swiggy...'
                  : clock < nextPaymentCheckAt
                    ? `Check payment in ${Math.ceil((nextPaymentCheckAt - clock) / 1000)}s`
                    : 'Check payment status'}
              </button>
            </section>
          ) : !confirmationId ? (
            <button type="button" disabled={working || !addressId} onClick={() => void handlePrepareOrder()} className="w-full rounded-xl bg-[#FF6B2C] py-3 text-sm font-semibold text-white disabled:opacity-50">
              {working ? 'Refreshing cart...' : 'Review payment options'}
            </button>
          ) : (
            <>
              <fieldset className="space-y-2">
                <legend className="text-xs font-semibold text-slate-600 mb-2">Payment methods returned by Swiggy</legend>
                {paymentChoices.map((choice, index) => (
                  <label key={`${choice.paymentMethod}-${choice.intentApp || choice.generateUPIQR}-${index}`} className="flex items-center gap-2 text-sm">
                    <input type="radio" name="payment" checked={selectedPayment === choice} onChange={() => { setSelectedPayment(choice); setConfirmed(false); }} />
                    {choice.label}
                  </label>
                ))}
              </fieldset>
              <label className="flex items-start gap-2 rounded-2xl bg-amber-50 p-3 text-xs text-amber-950">
                <input type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} className="mt-0.5" />
                <span>
                  I reviewed the live items and total{total !== undefined ? ` of ₹${total}` : ''}, the payment method, and the delivery address above. I explicitly confirm that Swiggy may place this real order.
                </span>
              </label>
              <button type="submit" disabled={working || !confirmed || !selectedPayment} className="w-full rounded-xl bg-[#FF6B2C] py-3 text-sm font-semibold text-white disabled:opacity-50">
                {working ? 'Submitting to Swiggy...' : 'Confirm and place real order'}
              </button>
            </>
          )}
          {orderNotice && <p role="status" className="text-sm text-amber-900">{orderNotice}</p>}
          <p className="text-[11px] leading-relaxed text-slate-500">
            Swiggy order placement is not automatically retried after an unclear result. Check the Swiggy app before attempting another order.
          </p>
        </form>
      </div>
    </div>
  );
};
