import React, { useCallback, useEffect, useState } from 'react';
import { Ticket } from 'lucide-react';
import { bookingsApi } from '../api/bookingsApi';
import { BookingPassCard } from '../components/bookings/BookingPassCard';
import { BookingItem } from '../types';

export function MyBookingsPage(): React.ReactElement {
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  const loadBookings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await bookingsApi.getMyBookings();
      setBookings(data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to load your bookings.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadBookings();
  }, [loadBookings]);

  const handleCancel = async (bookingId: string) => {
    setError(null);
    setCancellingId(bookingId);
    try {
      const result = await bookingsApi.cancel(bookingId);
      setBookings((prev) =>
        prev.map((item) =>
          item.id === bookingId
            ? {
                ...item,
                status: result.booking.status,
                cancelledAt: result.booking.cancelledAt,
              }
            : item,
        ),
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to cancel booking.',
      );
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest text-[#F5B942]">
            <Ticket className="h-3.5 w-3.5" />
            <span>Digital Wallet</span>
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold text-[#F6F4EE]">
            My Bookings
          </h1>
        </div>
        <span className="font-mono-tabular text-xs text-[#F6F4EE]/60">
          {bookings.length} pass(es)
        </span>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-[#FF5A3C]/40 bg-[#FF5A3C]/15 px-4 py-3 text-sm text-[#FF5A3C]"
        >
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2].map((n) => (
            <div
              key={n}
              className="h-72 animate-pulse rounded-2xl border border-white/10 bg-[#141824]"
            />
          ))}
        </div>
      ) : bookings.length === 0 ? (
        <div className="ticket-surface rounded-2xl p-12 text-center">
          <p className="font-display text-lg font-semibold text-[#F6F4EE]">
            No bookings yet
          </p>
          <p className="mt-1 text-sm text-[#F6F4EE]/60">
            Book an upcoming event to generate your 3D digital admission pass.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {bookings.map((booking) => (
            <BookingPassCard
              key={booking.id}
              booking={booking}
              onCancel={handleCancel}
              isCancelling={cancellingId === booking.id}
            />
          ))}
        </div>
      )}
    </main>
  );
}
