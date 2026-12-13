import React, { useCallback, useEffect, useState } from 'react';
import { Pencil, Plus, ShieldCheck, Trash2 } from 'lucide-react';
import { eventsApi } from '../api/eventsApi';
import { EventFormModal } from '../components/admin/EventFormModal';
import { EventFormPayload, EventItem } from '../types';

export function AdminPage(): React.ReactElement {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<EventItem | null>(null);
  const [seatInputs, setSeatInputs] = useState<Record<string, string>>({});

  const loadEvents = useCallback(async () => {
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
    void loadEvents();
  }, [loadEvents]);

  const handleSaveEvent = async (
    payload: EventFormPayload,
    editingId?: string,
  ) => {
    if (editingId) {
      const updated = await eventsApi.update(editingId, payload);
      setEvents((prev) =>
        prev.map((evt) => (evt.id === editingId ? updated : evt)),
      );
    } else {
      const created = await eventsApi.create(payload);
      setEvents((prev) => [...prev, created]);
    }
  };

  const handleDeleteEvent = async (id: string) => {
    setError(null);
    try {
      await eventsApi.remove(id);
      setEvents((prev) => prev.filter((evt) => evt.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete event.');
    }
  };

  const handleAddSeats = async (id: string) => {
    setError(null);
    const raw = seatInputs[id] ?? '10';
    const seats = Number(raw);
    if (!Number.isInteger(seats) || seats < 1) {
      setError('Seats to add must be a whole number of at least 1.');
      return;
    }

    try {
      const updated = await eventsApi.addSeats(id, seats);
      setEvents((prev) => prev.map((evt) => (evt.id === id ? updated : evt)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add seats.');
    }
  };

  const totalSeats = events.reduce((sum, e) => sum + e.seatsAvailable, 0);
  const lowStockCount = events.filter(
    (e) => e.seatsAvailable > 0 && e.seatsAvailable <= 10,
  ).length;
  const soldOutCount = events.filter((e) => e.seatsAvailable === 0).length;

  return (
    <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest text-[#F5B942]">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>Box Office Operations</span>
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold text-[#F6F4EE]">
            Event Inventory Console
          </h1>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingEvent(null);
            setIsModalOpen(true);
          }}
          className="inline-flex items-center gap-2 rounded-xl bg-[#FF5A3C] px-4 py-2.5 text-sm font-semibold text-[#0B0D14] transition hover:bg-[#ff7157]"
        >
          <Plus className="h-4 w-4" />
          <span>New Event</span>
        </button>
      </div>

      {/* Stock KPIs */}
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="ticket-surface rounded-2xl p-4">
          <p className="text-xs uppercase tracking-wider text-[#F6F4EE]/55">
            Upcoming Events
          </p>
          <p className="mt-1 font-mono-tabular text-2xl font-bold text-[#F6F4EE]">
            {events.length}
          </p>
        </div>
        <div className="ticket-surface rounded-2xl p-4">
          <p className="text-xs uppercase tracking-wider text-[#F6F4EE]/55">
            Total Seats Available
          </p>
          <p className="mt-1 font-mono-tabular text-2xl font-bold text-[#2EE59D]">
            {totalSeats}
          </p>
        </div>
        <div className="ticket-surface rounded-2xl p-4">
          <p className="text-xs uppercase tracking-wider text-[#F6F4EE]/55">
            Low Stock (&le;10)
          </p>
          <p className="mt-1 font-mono-tabular text-2xl font-bold text-[#F5B942]">
            {lowStockCount}
          </p>
        </div>
        <div className="ticket-surface rounded-2xl p-4">
          <p className="text-xs uppercase tracking-wider text-[#F6F4EE]/55">
            Sold Out
          </p>
          <p className="mt-1 font-mono-tabular text-2xl font-bold text-[#FF5A3C]">
            {soldOutCount}
          </p>
        </div>
      </section>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-[#FF5A3C]/40 bg-[#FF5A3C]/15 px-4 py-3 text-sm text-[#FF5A3C]"
        >
          {error}
        </div>
      )}

      {loading ? (
        <div className="h-64 animate-pulse rounded-2xl border border-white/10 bg-[#141824]" />
      ) : (
        <div className="ticket-surface overflow-x-auto rounded-2xl">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-white/10 text-xs uppercase tracking-wider text-[#F6F4EE]/55">
              <tr>
                <th className="px-5 py-3.5">Event</th>
                <th className="px-5 py-3.5">Category</th>
                <th className="px-5 py-3.5">Date</th>
                <th className="px-5 py-3.5">Price</th>
                <th className="px-5 py-3.5">Seats</th>
                <th className="px-5 py-3.5">Replenish</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {events.map((event) => (
                <tr key={event.id} className="hover:bg-white/[0.02]">
                  <td className="px-5 py-4">
                    <div className="font-semibold text-[#F6F4EE]">
                      {event.name}
                    </div>
                    <div className="font-mono-tabular text-xs text-[#F6F4EE]/55">
                      {event.eventCode} · {event.venue}
                    </div>
                  </td>
                  <td className="px-5 py-4 capitalize text-[#F6F4EE]/80">
                    {event.category}
                  </td>
                  <td className="px-5 py-4 font-mono-tabular text-xs text-[#F6F4EE]/75">
                    {new Date(event.eventDateTime).toLocaleDateString()}
                  </td>
                  <td className="px-5 py-4 font-mono-tabular text-[#F5B942]">
                    ${Number(event.ticketPrice).toFixed(2)}
                  </td>
                  <td className="px-5 py-4 font-mono-tabular">
                    <span
                      className={
                        event.seatsAvailable === 0
                          ? 'text-[#FF5A3C]'
                          : event.seatsAvailable <= 10
                            ? 'text-[#F5B942]'
                            : 'text-[#2EE59D]'
                      }
                    >
                      {event.seatsAvailable}
                    </span>
                  </td>
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min={1}
                        step={1}
                        aria-label={`Add seats for ${event.eventCode}`}
                        value={seatInputs[event.id] ?? '10'}
                        onChange={(e) =>
                          setSeatInputs((prev) => ({
                            ...prev,
                            [event.id]: e.target.value,
                          }))
                        }
                        className="w-16 rounded-lg border border-white/15 bg-[#0B0D14] px-2 py-1 font-mono-tabular text-xs text-[#F6F4EE]"
                      />
                      <button
                        type="button"
                        onClick={() => void handleAddSeats(event.id)}
                        className="rounded-lg border border-[#2EE59D]/40 bg-[#2EE59D]/15 px-2.5 py-1 text-xs font-semibold text-[#2EE59D] hover:bg-[#2EE59D] hover:text-[#0B0D14]"
                      >
                        + Add
                      </button>
                    </div>
                  </td>
                  <td className="px-5 py-4 text-right">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingEvent(event);
                          setIsModalOpen(true);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-[#1B2131] px-2.5 py-1 text-xs font-medium text-[#F6F4EE] hover:border-white/30"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteEvent(event.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#FF5A3C]/40 bg-[#FF5A3C]/10 px-2.5 py-1 text-xs font-medium text-[#FF5A3C] hover:bg-[#FF5A3C] hover:text-[#0B0D14]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Delete</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <EventFormModal
        isOpen={isModalOpen}
        editingEvent={editingEvent}
        onClose={() => setIsModalOpen(false)}
        onSubmit={handleSaveEvent}
      />
    </main>
  );
}
