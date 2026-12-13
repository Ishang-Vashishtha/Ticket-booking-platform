import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { EventFormPayload, EventItem } from '../../types';

interface EventFormModalProps {
  isOpen: boolean;
  editingEvent: EventItem | null;
  onClose: () => void;
  onSubmit: (payload: EventFormPayload, editingId?: string) => Promise<void>;
}

function toLocalDateTimeInput(isoString?: string): string {
  if (!isoString) {
    return '';
  }
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  const offset = date.getTimezoneOffset();
  const local = new Date(date.getTime() - offset * 60000);
  return local.toISOString().slice(0, 16);
}

export function EventFormModal({
  isOpen,
  editingEvent,
  onClose,
  onSubmit,
}: EventFormModalProps): React.ReactElement | null {
  const [eventCode, setEventCode] = useState('');
  const [name, setName] = useState('');
  const [venue, setVenue] = useState('');
  const [category, setCategory] = useState('concert');
  const [dateTimeLocal, setDateTimeLocal] = useState('');
  const [ticketPrice, setTicketPrice] = useState('');
  const [seatsAvailable, setSeatsAvailable] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    if (editingEvent) {
      setEventCode(editingEvent.eventCode);
      setName(editingEvent.name);
      setVenue(editingEvent.venue);
      setCategory(editingEvent.category);
      setDateTimeLocal(toLocalDateTimeInput(editingEvent.eventDateTime));
      setTicketPrice(String(editingEvent.ticketPrice));
      setSeatsAvailable(String(editingEvent.seatsAvailable));
    } else {
      setEventCode('');
      setName('');
      setVenue('');
      setCategory('concert');
      setDateTimeLocal('');
      setTicketPrice('');
      setSeatsAvailable('');
    }
    setError(null);
    setSubmitting(false);
  }, [isOpen, editingEvent]);

  if (!isOpen) {
    return null;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsedDate = new Date(dateTimeLocal);
    if (Number.isNaN(parsedDate.getTime())) {
      setError('Please enter a valid event date and time.');
      return;
    }

    const payload: EventFormPayload = {
      eventCode: eventCode.trim(),
      name: name.trim(),
      venue: venue.trim(),
      category: category.trim(),
      eventDateTime: parsedDate.toISOString(),
      ticketPrice: Number(ticketPrice),
      seatsAvailable: Number(seatsAvailable),
    };

    setSubmitting(true);
    try {
      await onSubmit(payload, editingEvent?.id);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save event.');
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass =
    'mt-1 w-full rounded-xl border border-white/15 bg-[#0B0D14] px-3 py-2 text-sm text-[#F6F4EE] focus:border-[#FF5A3C] focus:outline-none';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="event-form-title"
    >
      <div className="ticket-surface w-full max-w-lg rounded-2xl p-6">
        <div className="flex items-center justify-between">
          <h2
            id="event-form-title"
            className="font-display text-xl font-bold text-[#F6F4EE]"
          >
            {editingEvent ? 'Edit Event' : 'Create New Event'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close event dialog"
            className="rounded-lg p-1.5 text-[#F6F4EE]/60 hover:bg-white/10 hover:text-[#F6F4EE]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label
                htmlFor="evt-code"
                className="block text-xs font-medium uppercase tracking-wider text-[#F6F4EE]/65"
              >
                Event Code
              </label>
              <input
                id="evt-code"
                type="text"
                required
                value={eventCode}
                onChange={(e) => setEventCode(e.target.value)}
                className={inputClass}
              />
            </div>

            <div>
              <label
                htmlFor="evt-category"
                className="block text-xs font-medium uppercase tracking-wider text-[#F6F4EE]/65"
              >
                Category
              </label>
              <input
                id="evt-category"
                type="text"
                required
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className={inputClass}
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="evt-name"
              className="block text-xs font-medium uppercase tracking-wider text-[#F6F4EE]/65"
            >
              Event Name
            </label>
            <input
              id="evt-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={inputClass}
            />
          </div>

          <div>
            <label
              htmlFor="evt-venue"
              className="block text-xs font-medium uppercase tracking-wider text-[#F6F4EE]/65"
            >
              Venue
            </label>
            <input
              id="evt-venue"
              type="text"
              required
              value={venue}
              onChange={(e) => setVenue(e.target.value)}
              className={inputClass}
            />
          </div>

          <div>
            <label
              htmlFor="evt-datetime"
              className="block text-xs font-medium uppercase tracking-wider text-[#F6F4EE]/65"
            >
              Date &amp; Time
            </label>
            <input
              id="evt-datetime"
              type="datetime-local"
              required
              value={dateTimeLocal}
              onChange={(e) => setDateTimeLocal(e.target.value)}
              className={inputClass}
            />
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label
                htmlFor="evt-price"
                className="block text-xs font-medium uppercase tracking-wider text-[#F6F4EE]/65"
              >
                Ticket Price
              </label>
              <input
                id="evt-price"
                type="number"
                min="0"
                step="0.01"
                required
                value={ticketPrice}
                onChange={(e) => setTicketPrice(e.target.value)}
                className={inputClass}
              />
            </div>

            <div>
              <label
                htmlFor="evt-seats"
                className="block text-xs font-medium uppercase tracking-wider text-[#F6F4EE]/65"
              >
                Seats Available
              </label>
              <input
                id="evt-seats"
                type="number"
                min="0"
                step="1"
                required
                value={seatsAvailable}
                onChange={(e) => setSeatsAvailable(e.target.value)}
                className={inputClass}
              />
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-[#FF5A3C]/40 bg-[#FF5A3C]/15 px-3.5 py-2.5 text-sm text-[#FF5A3C]"
            >
              {error}
            </div>
          )}

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-xl border border-white/15 bg-[#1B2131] px-4 py-2.5 text-sm font-medium text-[#F6F4EE] hover:border-white/30"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 rounded-xl bg-[#FF5A3C] px-4 py-2.5 text-sm font-semibold text-[#0B0D14] hover:bg-[#ff7157] disabled:opacity-50"
            >
              {submitting
                ? 'Saving...'
                : editingEvent
                  ? 'Save Changes'
                  : 'Create Event'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
