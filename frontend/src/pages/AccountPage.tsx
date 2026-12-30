import {
  LogOut,
  Mail,
  MapPin,
  MessageCircle,
  Package,
  Pencil,
  Phone,
  Plus,
  Star,
  Trash2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AddressModal } from '../components/checkout/AddressModal';
import { AdminViewSwitcher } from '../components/common/AdminViewSwitcher';
import { AuthGate } from '../components/common/AuthGate';
import { EmptyState, Spinner } from '../components/common/ui';
import { hasAdminAccess, useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { addressToForm, formatAddressLine, formToAddressInput } from '../lib/address';
import { errorMessage } from '../lib/api';
import { whatsappUrl } from '../lib/config';
import { formatDate, initialsOf } from '../lib/format';
import { EMPTY_ADDRESS_FORM } from '../lib/validation';
import type { AddressFormValues } from '../lib/validation';
import { addressService } from '../services/address.service';
import type { Address } from '../types';

type AddressModalState = { mode: 'add' } | { mode: 'edit'; address: Address };

function AccountContent() {
  const { user, refreshUser, logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [modal, setModal] = useState<AddressModalState | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    refreshUser().catch(() => {
      // Keep showing cached profile details if the refresh fails.
    });
  }, [refreshUser]);

  if (!user) return null;

  const addresses = user.addresses || [];

  const handleAdd = async (values: AddressFormValues) => {
    await addressService.add(formToAddressInput(values));
    await refreshUser();
    setModal(null);
    showToast('Delivery address saved.', 'success');
  };

  const handleEdit = async (addressId: string, values: AddressFormValues) => {
    await addressService.update(addressId, formToAddressInput(values));
    await refreshUser();
    setModal(null);
    showToast('Address updated.', 'success');
  };

  const handleSetDefault = async (address: Address) => {
    setBusyId(address.id);
    try {
      await addressService.update(address.id, { isDefault: true });
      await refreshUser();
      showToast('Default address updated.', 'success');
    } catch (error) {
      showToast(errorMessage(error), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (address: Address) => {
    setBusyId(address.id);
    try {
      await addressService.remove(address.id);
      await refreshUser();
      setConfirmDeleteId(null);
      showToast('Address removed.', 'info');
    } catch (error) {
      showToast(errorMessage(error), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
      showToast('You have been signed out.', 'info');
      navigate('/');
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <div className="container-page py-8">
      <h1 className="font-display text-3xl font-bold text-plum-950 sm:text-4xl">My Account</h1>
      <p className="mt-1 text-sm text-plum-600">
        Manage your profile, saved addresses and order history.
      </p>

      <div className="mt-6 grid gap-6 lg:grid-cols-[320px_1fr]">
        <aside className="space-y-5">
          <section className="card p-6 text-center">
            <div className="mx-auto flex h-20 w-20 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-plum-700 to-plum-950 text-2xl font-bold text-white shadow-sm">
              {user.avatarUrl ? (
                <img src={user.avatarUrl} alt="" className="h-full w-full object-cover" />
              ) : (
                initialsOf(user.name)
              )}
            </div>
            <h2 className="mt-3 font-display text-xl font-bold text-plum-950">{user.name}</h2>
            <p className="mt-0.5 text-xs text-plum-500">
              Member since {formatDate(user.createdAt)}
            </p>

            <dl className="mt-5 space-y-3 text-left text-sm">
              {user.email ? (
                <div className="flex items-start gap-2.5">
                  <Mail className="mt-0.5 h-4 w-4 shrink-0 text-plum-500" aria-hidden="true" />
                  <div className="min-w-0">
                    <dt className="text-[11px] font-semibold tracking-wide text-plum-500 uppercase">
                      Email
                    </dt>
                    <dd className="font-medium break-all text-plum-900">{user.email}</dd>
                  </div>
                </div>
              ) : null}
              {user.phone ? (
                <div className="flex items-start gap-2.5">
                  <Phone className="mt-0.5 h-4 w-4 shrink-0 text-plum-500" aria-hidden="true" />
                  <div>
                    <dt className="text-[11px] font-semibold tracking-wide text-plum-500 uppercase">
                      Mobile
                    </dt>
                    <dd className="font-medium text-plum-900">+91 {user.phone}</dd>
                  </div>
                </div>
              ) : null}
            </dl>

            {hasAdminAccess(user) ? (
              <div className="mt-5 text-left">
                <AdminViewSwitcher />
              </div>
            ) : null}
            <Link to="/orders" className="btn-outline mt-5 w-full">
              <Package className="h-4 w-4" aria-hidden="true" />
              My Orders
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              className="btn-ghost mt-2 w-full text-rose-600 hover:bg-rose-50 hover:text-rose-700"
            >
              {loggingOut ? (
                <Spinner className="h-4 w-4" />
              ) : (
                <LogOut className="h-4 w-4" aria-hidden="true" />
              )}
              Sign out
            </button>
          </section>

          <section className="card p-5">
            <h2 className="font-display text-lg font-bold text-plum-950">Need help?</h2>
            <p className="mt-1 text-sm leading-relaxed text-plum-600">
              Questions about an order, a weave or blouse stitching? We&apos;re happy to help.
            </p>
            <a
              href={whatsappUrl('Hello Brundavan Fashions! I need help from my account.')}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-outline mt-4 w-full"
            >
              <MessageCircle className="h-4 w-4" aria-hidden="true" />
              WhatsApp us
            </a>
          </section>
        </aside>

        <section>
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl font-bold text-plum-950">Saved addresses</h2>
              <p className="mt-0.5 text-sm text-plum-600">
                Deliveries default to your preferred address at checkout.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setModal({ mode: 'add' })}
              className="btn-primary h-10 px-4 text-sm"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add address
            </button>
          </div>

          {addresses.length === 0 ? (
            <div className="card">
              <EmptyState
                icon={<MapPin className="h-7 w-7" aria-hidden="true" />}
                title="No saved addresses yet"
                description="Save an address to make checkout quicker next time."
                action={
                  <button
                    type="button"
                    onClick={() => setModal({ mode: 'add' })}
                    className="btn-primary"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    Add your first address
                  </button>
                }
              />
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {addresses.map((address) => {
                const isBusy = busyId === address.id;
                const confirming = confirmDeleteId === address.id;
                return (
                  <article
                    key={address.id}
                    className={`card flex flex-col p-4 ${
                      address.isDefault ? 'border-plum-700/30 bg-plum-50/30' : ''
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="chip border-plum-200 bg-plum-50 text-plum-800">
                          {address.label || 'Home'}
                        </span>
                        {address.isDefault ? (
                          <span className="chip border-gold-300 bg-gold-100 text-gold-700">
                            <Star className="h-3 w-3" aria-hidden="true" />
                            Default
                          </span>
                        ) : null}
                      </div>
                      <div className="flex shrink-0 gap-0.5">
                        <button
                          type="button"
                          onClick={() => setModal({ mode: 'edit', address })}
                          className="rounded-full p-2 text-plum-600 transition hover:bg-plum-100 hover:text-plum-950"
                          aria-label={`Edit ${address.label || 'address'}`}
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(address.id)}
                          className="rounded-full p-2 text-plum-600 transition hover:bg-rose-50 hover:text-rose-600"
                          aria-label={`Delete ${address.label || 'address'}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    <p className="mt-3 text-sm font-bold text-plum-950">{address.fullName}</p>
                    <p className="mt-0.5 text-xs font-medium text-plum-600">{address.phone}</p>
                    <p className="mt-1.5 text-xs leading-relaxed text-plum-600">
                      {formatAddressLine(address)}
                    </p>

                    <div className="mt-auto pt-4">
                      {confirming ? (
                        <div className="rounded-xl border border-rose-200 bg-rose-50 p-3">
                          <p className="text-xs font-semibold text-rose-800">
                            Remove this address?
                          </p>
                          <div className="mt-2.5 flex gap-2">
                            <button
                              type="button"
                              onClick={() => void handleDelete(address)}
                              disabled={isBusy}
                              className="btn-danger h-8 flex-1 text-xs"
                            >
                              {isBusy ? <Spinner className="h-3.5 w-3.5" /> : null}
                              Remove
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              disabled={isBusy}
                              className="btn-outline h-8 flex-1 text-xs"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : !address.isDefault ? (
                        <button
                          type="button"
                          onClick={() => void handleSetDefault(address)}
                          disabled={isBusy}
                          className="btn-outline h-9 w-full text-xs"
                        >
                          {isBusy ? (
                            <Spinner className="h-3.5 w-3.5" />
                          ) : (
                            <Star className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                          Set as default
                        </button>
                      ) : (
                        <p className="text-center text-[11px] font-medium text-plum-500">
                          Used by default at checkout
                        </p>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {modal ? (
        <AddressModal
          title={modal.mode === 'add' ? 'Add new address' : 'Edit address'}
          initialValues={
            modal.mode === 'add' ? { ...EMPTY_ADDRESS_FORM } : addressToForm(modal.address)
          }
          submitLabel={modal.mode === 'add' ? 'Save address' : 'Save changes'}
          onClose={() => setModal(null)}
          onSubmit={(values) =>
            modal.mode === 'add' ? handleAdd(values) : handleEdit(modal.address.id, values)
          }
        />
      ) : null}
    </div>
  );
}

export function AccountPage() {
  useDocumentTitle('My Account');
  return (
    <AuthGate
      title="Sign in to view your account"
      description="Sign in to manage your addresses and profile."
    >
      <AccountContent />
    </AuthGate>
  );
}
