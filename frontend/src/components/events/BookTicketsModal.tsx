import React, { useEffect, useState } from 'react';
import { Ticket, X } from 'lucide-react';
import { eventsApi } from '../../api/eventsApi';
import { BookTicketsResponse, EventItem } from '../../types';

interface BookTicketsModalProps {
  event: EventItem | null;
  isOpen: boolean;
  onClose: () => void;
  onBooked: (eventId: string, result: BookTicketsResponse) => void;
}

export function BookTicketsModal({
  event,
  isOpen,
  onClose,
  onBooked,
}: BookTicketsModalProps): React.ReactElement | null {
  const [rawTickets, setRawTickets] = useState('1');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setRawTickets('1');
      setError(null);
      setSubmitting(false);
    }
  }, [isOpen, event?.id]);

  if (!isOpen || !event) {
    return null;
  }

  const parsedNumber = Number(rawTickets);
  const isValidWholeNumber =
    rawTickets.trim() !== '' &&
    Number.isInteger(parsedNumber) &&
    parsedNumber >= 1 &&
    parsedNumber <= event.seatsAvailable;

  const previewQuantity =
    Number.isInteger(parsedNumber) && parsedNumber >= 1 ? parsedNumber : 0;
  const totalCost = (previewQuantity * Number(event.ticketPrice)).toFixed(2);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidWholeNumber) {
      setError(
        `Please enter a whole number between 1 and ${event.seatsAvailable}.`,
      );
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const result = await eventsApi.book(event.id, parsedNumber);
      onBooked(event.id, result);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to complete booking.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="book-modal-title"
    >
      <div className="ticket-surface w-full max-w-md rounded-2xl p-6">
        <div className="flex items-start justify-between">
          <div>
            <p className="font-mono-tabular text-xs text-[#FF5A3C]">
              {event.eventCode}
            </p>
            <h2
              id="book-modal-title"
              className="mt-1 font-display text-xl font-bold text-[#F6F4EE]"
            >
              Book {event.name}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close booking dialog"
            className="rounded-lg p-1.5 text-[#F6F4EE]/60 hover:bg-white/10 hover:text-[#F6F4EE]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Real-time 3D ticket preview card */}
        <div className="mt-4 rounded-xl border border-[#FF5A3C]/30 bg-gradient-to-br from-[#1B2131] to-[#0B0D14] p-4 shadow-inner">
          <div className="flex items-center justify-between text-xs text-[#F6F4EE]/60">
            <span>{event.venue}</span>
            <span className="font-mono-tabular text-[#2EE59D]">
              {event.seatsAvailable} available
            </span>
          </div>
          <div className="mt-3 flex items-baseline justify-between">
            <span className="text-sm text-[#F6F4EE]/75">
              {previewQuantity} × ${Number(event.ticketPrice).toFixed(2)}
            </span>
            <span
              data-testid="booking-total-cost"
              className="font-mono-tabular text-2xl font-bold text-[#F5B942]"
            >
              ${totalCost}
            </span>
          </div>
        </div>

        <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="booking-ticket-qty"
              className="block text-xs font-medium uppercase tracking-wider text-[#F6F4EE]/70"
            >
              Number of Tickets
            </label>
            <input
              id="booking-ticket-qty"
              type="number"
              min={1}
              max={event.seatsAvailable}
              step={1}
              value={rawTickets}
              onChange={(e) => {
                setRawTickets(e.target.value);
                setError(null);
              }}
              className="mt-1.5 w-full rounded-xl border border-white/15 bg-[#0B0D14] px-3.5 py-2.5 font-mono-tabular text-base text-[#F6F4EE] focus:border-[#FF5A3C] focus:outline-none"
            />
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-[#FF5A3C]/40 bg-[#FF5A3C]/15 px-3.5 py-2.5 text-sm text-[#FF5A3C]"
            >
              {error}
            </div>
          )}

          <div className="flex gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-xl border border-white/15 bg-[#1B2131] px-4 py-2.5 text-sm font-medium text-[#F6F4EE] hover:border-white/30"
            >
              Close
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#FF5A3C] px-4 py-2.5 text-sm font-semibold text-[#0B0D14] hover:bg-[#ff7157] disabled:opacity-50"
            >
              <Ticket className="h-4 w-4" />
              <span>{submitting ? 'Booking...' : 'Confirm Booking'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
