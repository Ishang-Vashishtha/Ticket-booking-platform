import React, { useMemo, useState } from 'react';
import { Calendar, MapPin, RotateCw, XCircle } from 'lucide-react';
import { BookingItem } from '../../types';

interface BookingPassCardProps {
  booking: BookingItem;
  onCancel: (bookingId: string) => void;
  isCancelling?: boolean;
}

function buildBarcodeWidths(seed: string): number[] {
  const widths: number[] = [];
  for (let i = 0; i < 24; i++) {
    const code = seed.charCodeAt(i % seed.length);
    widths.push(((code + i * 7) % 3) + 1);
  }
  return widths;
}

export function BookingPassCard({
  booking,
  onCancel,
  isCancelling = false,
}: BookingPassCardProps): React.ReactElement {
  const [flipped, setFlipped] = useState(false);

  const eventDate = booking.event
    ? new Date(booking.event.eventDateTime)
    : null;
  const canCancel =
    booking.status === 'confirmed' &&
    Boolean(eventDate && eventDate > new Date());

  const barcodeWidths = useMemo(
    () => buildBarcodeWidths(booking.id),
    [booking.id],
  );

  return (
    <div className="pass-perspective">
      <div
        className={`pass-card-3d relative min-h-[285px] ${
          flipped ? 'is-flipped' : ''
        }`}
      >
        {/* Front Face */}
        <article
          aria-hidden={flipped}
          className="pass-face ticket-surface flex h-full flex-col justify-between rounded-2xl p-6"
        >
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono-tabular text-xs text-[#F6F4EE]/60">
                {booking.event?.eventCode ?? booking.eventId.slice(0, 8)}
              </span>
              <span
                className={`rounded-full border px-2.5 py-0.5 font-mono-tabular text-xs font-semibold uppercase ${
                  booking.status === 'confirmed'
                    ? 'border-[#2EE59D]/40 bg-[#2EE59D]/15 text-[#2EE59D]'
                    : 'border-[#FF5A3C]/40 bg-[#FF5A3C]/15 text-[#FF5A3C]'
                }`}
              >
                {booking.status}
              </span>
            </div>

            <h3 className="mt-3 font-display text-xl font-bold text-[#F6F4EE]">
              {booking.event?.name ?? 'Event Pass'}
            </h3>

            {booking.event && (
              <div className="mt-3 space-y-1.5 text-sm text-[#F6F4EE]/75">
                <div className="flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-[#FF5A3C]" />
                  <span>{booking.event.venue}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-[#F5B942]" />
                  <span className="tabular-nums">
                    {new Date(booking.event.eventDateTime).toLocaleString(
                      undefined,
                      { dateStyle: 'medium', timeStyle: 'short' },
                    )}
                  </span>
                </div>
              </div>
            )}
          </div>

          <div className="ticket-perforation mt-5 pt-4">
            <div className="flex items-center justify-between text-sm">
              <span className="text-[#F6F4EE]/70">
                <strong className="font-mono-tabular text-[#F6F4EE]">
                  {booking.tickets}
                </strong>{' '}
                {booking.tickets === 1 ? 'ticket' : 'tickets'}
              </span>
              <span className="font-mono-tabular text-lg font-bold text-[#F5B942]">
                ${Number(booking.totalPrice).toFixed(2)}
              </span>
            </div>

            <div className="mt-4 flex items-center gap-2">
              <button
                type="button"
                onClick={() => setFlipped(true)}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-[#1B2131] px-3 py-2 text-xs font-semibold text-[#F6F4EE] hover:border-white/30"
              >
                <RotateCw className="h-3.5 w-3.5" />
                <span>View Pass Barcode</span>
              </button>

              {canCancel && (
                <button
                  type="button"
                  disabled={isCancelling}
                  onClick={() => onCancel(booking.id)}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#FF5A3C]/50 bg-[#FF5A3C]/15 px-3 py-2 text-xs font-semibold text-[#FF5A3C] transition hover:bg-[#FF5A3C] hover:text-[#0B0D14] disabled:opacity-50"
                >
                  <XCircle className="h-3.5 w-3.5" />
                  <span>Cancel Booking</span>
                </button>
              )}
            </div>
          </div>
        </article>

        {/* Back Face — Digital Barcode */}
        <div
          aria-hidden={!flipped}
          className="pass-face pass-face-back ticket-surface absolute inset-0 flex flex-col justify-between rounded-2xl p-6"
        >
          <div>
            <div className="flex items-center justify-between">
              <span className="font-mono-tabular text-xs uppercase tracking-widest text-[#F5B942]">
                Digital Admission Pass
              </span>
              <span className="font-mono-tabular text-xs text-[#F6F4EE]/55">
                {booking.status.toUpperCase()}
              </span>
            </div>
            <p className="mt-2 font-display text-lg font-bold text-[#F6F4EE]">
              {booking.event?.name ?? 'TicketLedger Pass'}
            </p>
            <p className="mt-1 font-mono-tabular text-xs text-[#F6F4EE]/60">
              ID: {booking.id}
            </p>
          </div>

          <div className="my-4 flex flex-col items-center rounded-xl bg-[#F6F4EE] p-4">
            <div className="flex h-14 items-stretch justify-center gap-[3px]">
              {barcodeWidths.map((w, idx) => (
                <span
                  key={idx}
                  className="bg-[#0B0D14]"
                  style={{ width: `${w * 2}px` }}
                />
              ))}
            </div>
            <span className="mt-2 font-mono-tabular text-[11px] font-semibold tracking-widest text-[#0B0D14]">
              {booking.event?.eventCode ?? 'PASS'}-{booking.id.slice(0, 8).toUpperCase()}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setFlipped(false)}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-[#1B2131] px-3 py-2 text-xs font-semibold text-[#F6F4EE] hover:border-white/30"
          >
            <RotateCw className="h-3.5 w-3.5" />
            <span>Back to Details</span>
          </button>
        </div>
      </div>
    </div>
  );
}
