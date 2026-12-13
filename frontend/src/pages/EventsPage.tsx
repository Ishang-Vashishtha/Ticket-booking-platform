import React, { useCallback, useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { eventsApi } from '../api/eventsApi';
import { AlertBanner } from '../components/common/AlertBanner';
import { BookTicketsModal } from '../components/events/BookTicketsModal';
import { EventCard } from '../components/events/EventCard';
import { EventSearchBar } from '../components/events/EventSearchBar';
import { BookTicketsResponse, EventItem, EventSearchParams } from '../types';

export function EventsPage(): React.ReactElement {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const loadUpcoming = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await eventsApi.getUpcoming();
      setEvents(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load events.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadUpcoming();
  }, [loadUpcoming]);

  const handleSearch = async (params: EventSearchParams) => {
    setLoading(true);
    setError(null);
    try {
      const results = await eventsApi.search(params);
      setEvents(results);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Search failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleBooked = (eventId: string, result: BookTicketsResponse) => {
    setEvents((prev) =>
      prev.map((evt) =>
        evt.id === eventId
          ? { ...evt, seatsAvailable: result.seatsRemaining }
          : evt,
      ),
    );
    setSuccessMessage(
      `Confirmed ${result.booking.tickets} ticket(s) — Total $${Number(
        result.booking.totalPrice,
      ).toFixed(2)}.`,
    );
  };

  return (
    <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest text-[#FF5A3C]">
            <Sparkles className="h-3.5 w-3.5" />
            <span>Live Inventory</span>
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold text-[#F6F4EE]">
            Upcoming Events
          </h1>
        </div>
        <span className="font-mono-tabular text-xs text-[#F6F4EE]/60">
          {events.length} event(s) listed
        </span>
      </div>

      <EventSearchBar
        onSearch={handleSearch}
        onReset={loadUpcoming}
        isLoading={loading}
      />

      <AlertBanner message={successMessage} variant="success" />
      <AlertBanner message={error} variant="error" />

      {loading ? (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-72 animate-pulse rounded-2xl border border-white/10 bg-[#141824]"
            />
          ))}
        </div>
      ) : events.length === 0 ? (
        <div className="ticket-surface rounded-2xl p-12 text-center">
          <p className="font-display text-lg font-semibold text-[#F6F4EE]">
            No matching events found
          </p>
          <p className="mt-1 text-sm text-[#F6F4EE]/60">
            Try clearing filters or adjusting your date and price range.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {events.map((event) => (
            <EventCard
              key={event.id}
              event={event}
              onBook={(evt) => {
                setSuccessMessage(null);
                setSelectedEvent(evt);
              }}
            />
          ))}
        </div>
      )}

      <BookTicketsModal
        event={selectedEvent}
        isOpen={Boolean(selectedEvent)}
        onClose={() => setSelectedEvent(null)}
        onBooked={handleBooked}
      />
    </main>
  );
}
