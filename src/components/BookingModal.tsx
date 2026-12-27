import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  CheckCircle2,
  CreditCard,
  MapPin,
  MessageCircle,
  ShieldCheck,
  Store,
  Truck,
  X,
} from 'lucide-react';
import type { BookingFormData, CartItem } from '../types';

interface BookingModalProps {
  isOpen: boolean;
  onClose: () => void;
  items: CartItem[];
  onBookingSuccess: () => void;
}

const INITIAL_FORM: BookingFormData = {
  fullName: '',
  phone: '',
  deliveryMode: 'delivery',
  address: '',
  city: 'Warangal',
  pincode: '',
  storeLocation: 'Warangal — Chowrastha',
  visitDate: '',
  paymentMethod: 'COD',
  notes: '',
};

export function BookingModal({
  isOpen,
  onClose,
  items,
  onBookingSuccess,
}: BookingModalProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [form, setForm] = useState<BookingFormData>(INITIAL_FORM);
  const [bookingId, setBookingId] = useState('');
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const subtotal = items.reduce(
    (sum, item) => sum + item.product.price * item.quantity,
    0
  );

  const handleNextToReview = () => {
    if (!form.fullName.trim()) {
      setError('Please enter your full name.');
      return;
    }
    if (!/^\d{10}$/.test(form.phone.replace(/\D/g, '').slice(-10))) {
      setError('Please enter a valid 10-digit mobile number.');
      return;
    }
    if (form.deliveryMode === 'delivery' && !form.address.trim()) {
      setError('Please enter your delivery address.');
      return;
    }
    setError('');
    setStep(2);
  };

  const handleConfirmBooking = () => {
    const generated = `BF-${Math.floor(100000 + Math.random() * 900000)}`;
    setBookingId(generated);
    setStep(3);
    onBookingSuccess();
  };

  const handleCloseAndReset = () => {
    setStep(1);
    setError('');
    onClose();
  };

  const whatsappText = encodeURIComponent(
    `Hello Brundavan Fashions! I have booked:\n${items
      .map(
        (i) =>
          `• ${i.product.description} (${i.option}) x${i.quantity} = ₹${(
            i.product.price * i.quantity
          ).toLocaleString('en-IN')}`
      )
      .join('\n')}\nTotal: ₹${subtotal.toLocaleString('en-IN')}\nBooking ID: ${bookingId}\nName: ${
      form.fullName
    }\nPhone: ${form.phone}\nMode: ${
      form.deliveryMode === 'delivery'
        ? `Home Delivery (${form.address}, ${form.city})`
        : `Store Pickup (${form.storeLocation})`
    }`
  );

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 backdrop-blur-xs sm:items-center sm:p-4">
      <div className="relative flex max-h-[94vh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl">
        {/* Top Bar */}
        <div className="flex items-center justify-between bg-[#4A0E5C] px-5 py-4 text-white">
          <div>
            <p className="text-[11px] font-semibold tracking-wider text-[#F3C64F] uppercase">
              {step === 1
                ? 'Step 1 of 2 • Customer & Delivery'
                : step === 2
                  ? 'Step 2 of 2 • Review & Confirm'
                  : 'Booking Confirmed'}
            </p>
            <h2 className="font-display text-lg font-bold">
              Brundavan Fashions Booking
            </h2>
          </div>
          <button
            type="button"
            onClick={handleCloseAndReset}
            className="rounded-lg p-1.5 hover:bg-white/10"
            aria-label="Close booking modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Progress Indicator */}
        {step < 3 && (
          <div className="grid grid-cols-2 bg-[#F7EEF9] p-1.5 text-center text-xs font-bold">
            <div
              className={`rounded-lg py-1.5 ${
                step === 1 ? 'bg-white text-[#4A0E5C] shadow-2xs' : 'text-[#7D5A88]'
              }`}
            >
              1. Details &amp; Delivery
            </div>
            <div
              className={`rounded-lg py-1.5 ${
                step === 2 ? 'bg-white text-[#4A0E5C] shadow-2xs' : 'text-[#7D5A88]'
              }`}
            >
              2. Payment &amp; Confirm
            </div>
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {step === 1 && (
            <div className="space-y-4">
              {error && (
                <div className="rounded-xl bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700 ring-1 ring-red-200">
                  {error}
                </div>
              )}

              {/* Delivery vs Store Pickup */}
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setForm({ ...form, deliveryMode: 'delivery' })}
                  className={`flex flex-col items-center gap-1.5 rounded-2xl border p-3 text-center transition ${
                    form.deliveryMode === 'delivery'
                      ? 'border-[#C2185B] bg-[#FFF5F8] text-[#C2185B]'
                      : 'border-[#E6D6EB] text-[#4A0E5C]'
                  }`}
                >
                  <Truck className="h-5 w-5" />
                  <span className="text-xs font-bold">Home Delivery</span>
                  <span className="text-[10px] opacity-80">Free Across India</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setForm({
                      ...form,
                      deliveryMode: 'pickup',
                      paymentMethod: 'Pay at Store',
                    })
                  }
                  className={`flex flex-col items-center gap-1.5 rounded-2xl border p-3 text-center transition ${
                    form.deliveryMode === 'pickup'
                      ? 'border-[#C2185B] bg-[#FFF5F8] text-[#C2185B]'
                      : 'border-[#E6D6EB] text-[#4A0E5C]'
                  }`}
                >
                  <Store className="h-5 w-5" />
                  <span className="text-xs font-bold">Store Pickup &amp; Trial</span>
                  <span className="text-[10px] opacity-80">Free Visit Gift</span>
                </button>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="text-xs font-bold text-[#4A0E5C]">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    value={form.fullName}
                    onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                    placeholder="e.g. Lakshmi Devi"
                    className="mt-1 w-full rounded-xl border border-[#DFC9E6] px-3.5 py-2.5 text-sm focus:border-[#6B1D82] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-[#4A0E5C]">
                    Mobile Number *
                  </label>
                  <input
                    type="tel"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="10-digit WhatsApp number"
                    className="mt-1 w-full rounded-xl border border-[#DFC9E6] px-3.5 py-2.5 text-sm focus:border-[#6B1D82] focus:outline-none"
                  />
                </div>
              </div>

              {form.deliveryMode === 'delivery' ? (
                <div className="space-y-3">
                  <div>
                    <label className="text-xs font-bold text-[#4A0E5C]">
                      Delivery Address *
                    </label>
                    <textarea
                      rows={2}
                      value={form.address}
                      onChange={(e) => setForm({ ...form, address: e.target.value })}
                      placeholder="House No, Street, Landmark"
                      className="mt-1 w-full rounded-xl border border-[#DFC9E6] px-3.5 py-2 text-sm focus:border-[#6B1D82] focus:outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-bold text-[#4A0E5C]">
                        City / Town
                      </label>
                      <input
                        type="text"
                        value={form.city}
                        onChange={(e) => setForm({ ...form, city: e.target.value })}
                        className="mt-1 w-full rounded-xl border border-[#DFC9E6] px-3.5 py-2 text-sm focus:border-[#6B1D82] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-[#4A0E5C]">
                        Pincode
                      </label>
                      <input
                        type="text"
                        value={form.pincode}
                        onChange={(e) => setForm({ ...form, pincode: e.target.value })}
                        placeholder="506002"
                        className="mt-1 w-full rounded-xl border border-[#DFC9E6] px-3.5 py-2 text-sm focus:border-[#6B1D82] focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-3 rounded-2xl bg-[#FDF8F0] p-3.5 ring-1 ring-[#EFE3D0]">
                  <div>
                    <label className="text-xs font-bold text-[#4A0E5C]">
                      Select Showroom
                    </label>
                    <div className="mt-1.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {(
                        [
                          'Warangal — Chowrastha',
                          'Hanamkonda — Chowrastha',
                        ] as const
                      ).map((loc) => (
                        <button
                          key={loc}
                          type="button"
                          onClick={() => setForm({ ...form, storeLocation: loc })}
                          className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs font-semibold ${
                            form.storeLocation === loc
                              ? 'border-[#C2185B] bg-white text-[#C2185B]'
                              : 'border-[#DFC9E6] bg-white/60 text-[#4A0E5C]'
                          }`}
                        >
                          <MapPin className="h-4 w-4 shrink-0" />
                          <span>{loc}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="flex items-center gap-1.5 text-xs font-bold text-[#4A0E5C]">
                      <Calendar className="h-3.5 w-3.5" />
                      Preferred Visit Date (Optional)
                    </label>
                    <input
                      type="date"
                      value={form.visitDate}
                      onChange={(e) => setForm({ ...form, visitDate: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-[#DFC9E6] bg-white px-3.5 py-2 text-sm focus:border-[#6B1D82] focus:outline-none"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="text-xs font-bold text-[#4A0E5C]">
                  Blouse / Custom Note (Optional)
                </label>
                <input
                  type="text"
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="Any Maggam work or fall/pico preference..."
                  className="mt-1 w-full rounded-xl border border-[#DFC9E6] px-3.5 py-2 text-sm focus:border-[#6B1D82] focus:outline-none"
                />
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              {/* Items Summary */}
              <div className="rounded-2xl border border-[#EFE3D0] bg-[#FDF8F0] p-4">
                <p className="text-xs font-bold tracking-wide text-[#4A0E5C] uppercase">
                  Booking Summary ({items.length} item{items.length === 1 ? '' : 's'})
                </p>
                <div className="mt-2.5 space-y-2">
                  {items.map((item) => (
                    <div
                      key={`${item.product.id}-${item.option}`}
                      className="flex items-center justify-between text-xs"
                    >
                      <div>
                        <p className="font-bold text-[#2A0D35]">
                          {item.product.description} × {item.quantity}
                        </p>
                        <p className="text-[11px] text-[#7D5A88]">{item.option}</p>
                      </div>
                      <span className="font-bold text-[#4A0E5C]">
                        ₹{(item.product.price * item.quantity).toLocaleString('en-IN')}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="mt-3 flex items-center justify-between border-t border-dashed border-[#DFC9E6] pt-2.5 text-sm font-extrabold text-[#4A0E5C]">
                  <span>Total Amount</span>
                  <span>₹{subtotal.toLocaleString('en-IN')}</span>
                </div>
              </div>

              {/* Payment Preference */}
              <div>
                <p className="flex items-center gap-1.5 text-xs font-bold tracking-wide text-[#4A0E5C] uppercase">
                  <CreditCard className="h-4 w-4 text-[#C2185B]" />
                  Select Payment Preference
                </p>
                <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {(['COD', 'UPI', 'Pay at Store'] as const).map((method) => (
                    <button
                      key={method}
                      type="button"
                      onClick={() => setForm({ ...form, paymentMethod: method })}
                      className={`rounded-xl border px-3 py-2.5 text-xs font-bold transition ${
                        form.paymentMethod === method
                          ? 'border-[#C2185B] bg-[#FFF5F8] text-[#C2185B]'
                          : 'border-[#E6D6EB] text-[#4A0E5C] hover:bg-[#FDF8F0]'
                      }`}
                    >
                      {method === 'COD'
                        ? 'Cash on Delivery'
                        : method === 'UPI'
                          ? 'UPI / GPay / PhonePe'
                          : 'Pay at Store'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-2 rounded-xl bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800">
                <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
                <span>
                  UI Preview Mode: No payment is charged now. Our store team confirms
                  availability on WhatsApp/Call.
                </span>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="py-4 text-center">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
                <CheckCircle2 className="h-10 w-10" />
              </div>
              <h3 className="font-display mt-4 text-2xl font-bold text-[#4A0E5C]">
                Booking Confirmed!
              </h3>
              <p className="mt-1 text-sm text-[#7D5A88]">
                Thank you, <span className="font-bold text-[#2A0D35]">{form.fullName}</span>.
                Your saree booking request has been recorded.
              </p>

              <div className="mt-4 inline-block rounded-xl bg-[#FDF8F0] px-5 py-2.5 ring-1 ring-[#D4AF37]">
                <p className="text-[11px] font-semibold tracking-wider text-[#7D5A88] uppercase">
                  Booking Reference ID
                </p>
                <p className="text-lg font-extrabold tracking-wide text-[#4A0E5C]">
                  {bookingId}
                </p>
              </div>

              <div className="mt-5 rounded-2xl border border-[#EFE3D0] bg-white p-4 text-left text-xs text-[#5E4266]">
                <p>
                  <strong className="text-[#4A0E5C]">Mode:</strong>{' '}
                  {form.deliveryMode === 'delivery'
                    ? `Free Home Delivery (${form.address}, ${form.city})`
                    : `Store Pickup at ${form.storeLocation}`}
                </p>
                <p className="mt-1">
                  <strong className="text-[#4A0E5C]">Payment:</strong> {form.paymentMethod}
                </p>
                <p className="mt-1">
                  <strong className="text-[#4A0E5C]">Total:</strong> ₹
                  {subtotal.toLocaleString('en-IN')}
                </p>
              </div>

              <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
                <a
                  href={`https://wa.me/919985109111?text=${whatsappText}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-[#25D366] px-5 py-3 text-sm font-bold text-white shadow transition hover:brightness-95"
                >
                  <MessageCircle className="h-4 w-4" />
                  Send on WhatsApp
                </a>
                <button
                  type="button"
                  onClick={handleCloseAndReset}
                  className="inline-flex flex-1 items-center justify-center rounded-full bg-[#4A0E5C] px-5 py-3 text-sm font-bold text-white"
                >
                  Continue Shopping
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer Controls */}
        {step < 3 && (
          <div className="flex items-center justify-between border-t border-[#EFE3D0] bg-white px-5 py-3.5">
            {step === 2 ? (
              <button
                type="button"
                onClick={() => setStep(1)}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#4A0E5C]"
              >
                <ArrowLeft className="h-4 w-4" />
                Back
              </button>
            ) : (
              <span className="text-xs font-bold text-[#4A0E5C]">
                Total: ₹{subtotal.toLocaleString('en-IN')}
              </span>
            )}

            {step === 1 ? (
              <button
                type="button"
                onClick={handleNextToReview}
                className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#C2185B] to-[#6B1D82] px-6 py-2.5 text-sm font-bold text-white shadow-md transition hover:brightness-110"
              >
                Continue
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleConfirmBooking}
                className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#8E0E4F] via-[#C2185B] to-[#6B1D82] px-6 py-2.5 text-sm font-bold text-white shadow-md transition hover:brightness-110"
              >
                Confirm Booking
                <CheckCircle2 className="h-4 w-4" />
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
