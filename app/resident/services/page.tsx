'use client';

import { useState, useEffect, useTransition } from 'react';
import ServiceProviderCard from '@/components/resident/ServiceProviderCard';
import ServiceBookingModal from '@/components/resident/ServiceBookingModal';
import { getServiceProviders, getMyServicesSocietyId, getResidentServiceBookings } from '@/app/actions/services';
import { useServiceProvidersRealtime } from '@/lib/realtime/useServiceProvidersRealtime';
import { useResidentBookingsRealtime } from '@/lib/realtime/useServiceBookingsRealtime';
import { ServiceProvider, ServiceBooking } from '@/lib/types';
import { ServiceBookingStatus } from '@/lib/supabase/types';
import { LocationCoordinates } from '@/lib/maps';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { useToast } from '@/components/ui/Toast';
import {
  Search, Loader2, Navigation, CheckCircle2, X, Clock,
  User, IndianRupee, MapPin, Briefcase, XCircle
} from 'lucide-react';

const CATEGORIES = [
  'All',
  'Cleaning',
  'Plumbing',
  'Electrical',
  'AC Service',
  'Painting',
  'Beauty',
  'Appliances',
];

const bookingStatusConfig: Record<string, { label: string; variant: 'warning' | 'info' | 'success' | 'error' | 'neutral' }> = {
  pending:   { label: 'Pending',   variant: 'warning' },
  accepted:  { label: 'Accepted',  variant: 'info' },
  confirmed: { label: 'Accepted',  variant: 'info' },
  completed: { label: 'Completed', variant: 'success' },
  rejected:  { label: 'Rejected',  variant: 'error' },
  declined:  { label: 'Rejected',  variant: 'error' },
  cancelled: { label: 'Cancelled', variant: 'neutral' },
};

export default function ResidentServicesPage() {
  const [activeTab, setActiveTab] = useState<'providers' | 'bookings'>('providers');
  const [providers, setProviders] = useState<ServiceProvider[]>([]);
  const [bookings, setBookings] = useState<ServiceBooking[]>([]);
  const [societyId, setSocietyId] = useState<string | null>(null);
  const [residentId, setResidentId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [bookingsLoading, setBookingsLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedProvider, setSelectedProvider] = useState<ServiceProvider | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [, startTransition] = useTransition();
  const { showToast } = useToast();

  // Explicit, client-only geolocation state (never stored in database)
  const [userCoords, setUserCoords] = useState<LocationCoordinates | null>(null);
  const [locating, setLocating] = useState(false);
  const [locationMessage, setLocationMessage] = useState<string | null>(null);

  function loadProviders(showSpinner = true) {
    startTransition(async () => {
      if (showSpinner) setLoading(true);
      const res = await getServiceProviders();
      if (res.data) {
        setProviders(res.data);
      }
      if (showSpinner) setLoading(false);
    });
  }

  function loadBookings(showSpinner = true) {
    startTransition(async () => {
      if (showSpinner) setBookingsLoading(true);
      const res = await getResidentServiceBookings();
      if (res.data) {
        setBookings(res.data);
      }
      if (res.residentId) {
        setResidentId(res.residentId);
      }
      if (showSpinner) setBookingsLoading(false);
    });
  }

  useEffect(() => {
    loadProviders(true);
    loadBookings(true);
    getMyServicesSocietyId().then((id) => {
      if (id) setSocietyId(id);
    });
  }, []);

  // Realtime subscription: updates providers automatically when they sign up or change status
  useServiceProvidersRealtime({
    societyId,
    onChanged: () => {
      loadProviders(false);
    },
  });

  // Realtime subscription: updates resident bookings automatically when provider accepts/rejects/completes
  useResidentBookingsRealtime({
    residentId,
    onUpdate: (updatedRow) => {
      setBookings((prev) => {
        const existing = prev.find((b) => b.id === updatedRow.id);
        const pName = existing?.providerName || 'The service provider';
        const newStatus = updatedRow.status as ServiceBookingStatus;

        if (newStatus === 'accepted') {
          showToast(`Booking Accepted: Your service request has been accepted by ${pName}.`, 'success');
        } else if (newStatus === 'rejected' || newStatus === 'declined') {
          showToast(`Booking Rejected: ${pName} declined your service request. You can choose another provider.`, 'error');
        } else if (newStatus === 'completed') {
          showToast(`Booking Completed: Your service request has been completed by ${pName}.`, 'success');
        }

        return prev.map((b) =>
          b.id === updatedRow.id ? { ...b, status: newStatus } : b
        );
      });
    },
    onInsert: () => {
      loadBookings(false);
    },
  });

  function handleRequestLocation() {
    if (typeof window === 'undefined' || !navigator.geolocation) {
      setLocationMessage('Geolocation is not supported by your browser.');
      return;
    }
    setLocating(true);
    setLocationMessage(null);

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserCoords({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
        });
        setLocating(false);
        setLocationMessage('Device location active. Showing distances to available providers.');
      },
      (err) => {
        setLocating(false);
        if (err.code === err.PERMISSION_DENIED) {
          setLocationMessage('Location permission denied. Continuing without distance calculation.');
        } else {
          setLocationMessage('Unable to retrieve device position.');
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  }

  function handleClearLocation() {
    setUserCoords(null);
    setLocationMessage(null);
  }

  const filtered = providers.filter((p) => {
    const matchesCategory =
      activeCategory === 'All' || p.category.toLowerCase() === activeCategory.toLowerCase();
    const matchesSearch =
      p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.category.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.bio.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  return (
    <div className="max-w-7xl space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-neutral-900 dark:text-neutral-100">Home Services</h2>
          <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-0.5">
            Trusted, verified professionals for every home need.
          </p>
        </div>

        {/* Optional browser distance calculation button */}
        {activeTab === 'providers' && (
          <div className="flex items-center gap-2">
            {userCoords ? (
              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-green-50 dark:bg-green-950/50 border border-green-200 dark:border-green-800 text-xs font-medium text-green-700 dark:text-green-300">
                <CheckCircle2 className="w-3.5 h-3.5 text-green-600 dark:text-green-400" />
                <span>Distance enabled</span>
                <button
                  type="button"
                  onClick={handleClearLocation}
                  className="ml-1 p-0.5 rounded hover:bg-green-200 dark:hover:bg-green-900 text-green-800 dark:text-green-200 cursor-pointer"
                  title="Clear device location"
                  aria-label="Clear device location"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleRequestLocation}
                disabled={locating}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-neutral-200 dark:border-[#2a3547] bg-white dark:bg-[#1a2232] text-xs font-medium text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-[#20293a] transition-colors cursor-pointer disabled:opacity-60"
                title="Calculates straight-line distance to providers with valid coordinates. Coordinates stay in your browser."
              >
                {locating ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-primary-600" />
                    <span>Locating…</span>
                  </>
                ) : (
                  <>
                    <Navigation className="w-3.5 h-3.5 text-primary-600 dark:text-primary-400" />
                    <span>Calculate Distance</span>
                  </>
                )}
              </button>
            )}
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-neutral-200 dark:border-[#222b3d] pb-2">
        <button
          onClick={() => setActiveTab('providers')}
          className={`px-4 py-2 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
            activeTab === 'providers'
              ? 'bg-primary-600 text-white'
              : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800'
          }`}
        >
          Browse Professionals
        </button>
        <button
          onClick={() => setActiveTab('bookings')}
          className={`px-4 py-2 rounded-lg text-sm font-semibold transition-colors cursor-pointer flex items-center gap-2 ${
            activeTab === 'bookings'
              ? 'bg-primary-600 text-white'
              : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100 hover:bg-neutral-100 dark:hover:bg-neutral-800'
          }`}
        >
          <span>My Bookings</span>
          {bookings.length > 0 && (
            <span
              className={`px-2 py-0.5 text-xs rounded-full font-bold ${
                activeTab === 'bookings'
                  ? 'bg-white text-primary-700'
                  : 'bg-primary-100 text-primary-700 dark:bg-primary-950 dark:text-primary-300'
              }`}
            >
              {bookings.length}
            </span>
          )}
        </button>
      </div>

      {/* TAB 1: BROWSE PROVIDERS */}
      {activeTab === 'providers' && (
        <div className="space-y-6">
          {/* Geolocation feedback note */}
          {locationMessage && (
            <div className="text-xs px-3.5 py-2 rounded-lg bg-neutral-100 dark:bg-[#131924] border border-neutral-200 dark:border-[#222b3d] text-neutral-600 dark:text-neutral-400 flex items-center justify-between">
              <span>{locationMessage}</span>
              <button
                type="button"
                onClick={() => setLocationMessage(null)}
                className="p-1 hover:text-neutral-900 dark:hover:text-neutral-100"
                aria-label="Dismiss note"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          )}

          {/* Search */}
          <div className="relative max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400 dark:text-neutral-500" />
            <input
              type="text"
              placeholder="Search services or professionals..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2.5 rounded-lg border border-neutral-200 dark:border-[#2a3547] bg-white dark:bg-[#1a2232] text-sm text-neutral-800 dark:text-neutral-100 placeholder:text-neutral-400 dark:placeholder:text-neutral-500 focus:outline-none focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600 transition"
            />
          </div>

          {/* Category pills */}
          <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                onClick={() => setActiveCategory(cat)}
                className={`shrink-0 px-4 py-2 rounded-full text-sm font-medium transition-colors cursor-pointer ${
                  activeCategory === cat
                    ? 'bg-primary-600 text-white'
                    : 'bg-white dark:bg-[#1a2232] border border-neutral-200 dark:border-[#2a3547] text-neutral-600 dark:text-neutral-300 hover:border-primary-300 dark:hover:border-primary-500 hover:text-primary-600 dark:hover:text-primary-400'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Provider grid */}
          {loading ? (
            <div className="py-20 flex flex-col items-center justify-center text-neutral-400 dark:text-neutral-500 gap-2">
              <Loader2 className="w-6 h-6 animate-spin text-primary-600" />
              <p className="text-sm">Loading verified service partners...</p>
            </div>
          ) : filtered.length === 0 ? (
            <div className="py-16 text-center text-neutral-400 dark:text-neutral-500 text-sm">
              {providers.length === 0
                ? 'No service providers are currently registered for your society. When new professionals join, they will appear here automatically in real time.'
                : 'No providers found matching your search or category filter.'}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {filtered.map((provider) => (
                <ServiceProviderCard
                  key={provider.id}
                  provider={provider}
                  userCoords={userCoords}
                  onBook={(p) => {
                    setSelectedProvider(p);
                    setIsModalOpen(true);
                  }}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: MY BOOKINGS */}
      {activeTab === 'bookings' && (
        <div className="space-y-4">
          {bookingsLoading ? (
            <div className="py-20 flex flex-col items-center justify-center text-neutral-400 dark:text-neutral-500 gap-2">
              <Loader2 className="w-6 h-6 animate-spin text-primary-600" />
              <p className="text-sm">Loading your service bookings...</p>
            </div>
          ) : bookings.length === 0 ? (
            <Card padding="lg">
              <div className="text-center py-10 space-y-3">
                <div className="w-12 h-12 mx-auto rounded-full bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center text-neutral-400">
                  <Briefcase className="w-6 h-6" />
                </div>
                <h3 className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
                  No service bookings yet
                </h3>
                <p className="text-sm text-neutral-500 dark:text-neutral-400 max-w-sm mx-auto">
                  Browse our verified home service partners to book plumbers, electricians, cleaners, and more.
                </p>
                <button
                  onClick={() => setActiveTab('providers')}
                  className="mt-2 inline-flex items-center gap-1.5 px-4 py-2 bg-primary-600 hover:bg-primary-700 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                >
                  Browse Professionals
                </button>
              </div>
            </Card>
          ) : (
            <div className="space-y-4">
              {bookings.map((booking) => {
                const sc = bookingStatusConfig[booking.status] || { label: booking.status, variant: 'neutral' as const };
                const scheduled = new Date(booking.scheduledAt);

                return (
                  <Card key={booking.id} padding="md" hover>
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-4 flex-wrap">
                        <div className="flex items-start gap-3">
                          <div className="w-10 h-10 bg-primary-50 dark:bg-primary-950/40 border border-primary-100 dark:border-primary-900/60 rounded-xl flex items-center justify-center shrink-0">
                            <Briefcase className="w-5 h-5 text-primary-600 dark:text-primary-400" />
                          </div>
                          <div>
                            <div className="flex items-center gap-2 flex-wrap mb-1">
                              <h3 className="text-sm font-bold text-neutral-900 dark:text-neutral-100">
                                {booking.service}
                              </h3>
                              <Badge variant={sc.variant} size="sm">
                                {sc.label}
                              </Badge>
                            </div>
                            <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-neutral-500 dark:text-neutral-400">
                              <span className="flex items-center gap-1">
                                <User className="w-3.5 h-3.5 text-neutral-400" />
                                {booking.providerName ?? 'Assigned Partner'}
                              </span>
                              <span className="flex items-center gap-1">
                                <Clock className="w-3.5 h-3.5 text-neutral-400" />
                                {scheduled.toLocaleDateString('en-IN', {
                                  day: 'numeric',
                                  month: 'short',
                                  year: 'numeric',
                                })}{' '}
                                at{' '}
                                {scheduled.toLocaleTimeString('en-IN', {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </span>
                              <span className="flex items-center gap-1 font-semibold text-neutral-700 dark:text-neutral-300">
                                <IndianRupee className="w-3.5 h-3.5 text-neutral-400" />
                                ₹{booking.amount}
                              </span>
                              <span className="flex items-center gap-1">
                                <MapPin className="w-3.5 h-3.5 text-neutral-400" />
                                {booking.flat}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Notes / Description */}
                      {booking.notes && (
                        <p className="text-xs text-neutral-600 dark:text-neutral-300 bg-neutral-50 dark:bg-neutral-850/60 rounded-lg px-3 py-2 border border-neutral-100 dark:border-neutral-800">
                          {booking.notes}
                        </p>
                      )}

                      {/* Status Info Banner */}
                      {booking.status === 'pending' && (
                        <div className="flex items-center gap-2 text-xs text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 px-3 py-2 rounded-lg border border-amber-200 dark:border-amber-900/50">
                          <Clock className="w-3.5 h-3.5 shrink-0" />
                          <span>Request sent to {booking.providerName || 'provider'}. Awaiting confirmation.</span>
                        </div>
                      )}
                      {(booking.status === 'accepted' || booking.status === 'confirmed') && (
                        <div className="flex items-center gap-2 text-xs text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/30 px-3 py-2 rounded-lg border border-blue-200 dark:border-blue-900/50">
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-blue-600" />
                          <span>Request accepted! The provider is scheduled to visit at the booked time.</span>
                        </div>
                      )}
                      {booking.status === 'completed' && (
                        <div className="flex items-center gap-2 text-xs text-green-700 dark:text-green-300 bg-green-50 dark:bg-green-950/30 px-3 py-2 rounded-lg border border-green-200 dark:border-green-900/50">
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-green-600" />
                          <span>Service completed. Thank you for using AavaasIQ Home Services!</span>
                        </div>
                      )}
                      {(booking.status === 'rejected' || booking.status === 'declined') && (
                        <div className="flex items-center gap-2 text-xs text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/30 px-3 py-2 rounded-lg border border-red-200 dark:border-red-900/50">
                          <XCircle className="w-3.5 h-3.5 shrink-0 text-red-600" />
                          <span>Request rejected. {booking.providerName || 'The provider'} was unavailable. You can book another professional.</span>
                        </div>
                      )}
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Booking Modal */}
      <ServiceBookingModal
        provider={selectedProvider}
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setSelectedProvider(null);
        }}
        onSuccess={() => {
          loadProviders();
          loadBookings(false);
          setActiveTab('bookings');
        }}
      />
    </div>
  );
}
