import React, { useState } from 'react';
import { Calendar, MapPin, Tag, Ticket } from 'lucide-react';
import { EventItem } from '../../types';

interface EventCardProps {
  event: EventItem;
  onBook: (event: EventItem) => void;
}

const CATEGORY_BADGE: Record<string, string> = {
  concert: 'border-[#FF5A3C]/40 bg-[#FF5A3C]/15 text-[#FF5A3C]',
  conference: 'border-[#8B5CF6]/40 bg-[#8B5CF6]/15 text-[#8B5CF6]',
  sports: 'border-[#2EE59D]/40 bg-[#2EE59D]/15 text-[#2EE59D]',
  theatre: 'border-[#F5B942]/40 bg-[#F5B942]/15 text-[#F5B942]',
};

export function EventCard({
  event,
  onBook,
}: EventCardProps): React.ReactElement {
  const [tilt, setTilt] = useState({ rotateX: 0, rotateY: 0 });
  const eventDate = new Date(event.eventDateTime);
  const hasStarted = eventDate <= new Date();
  const isSoldOut = event.seatsAvailable === 0;
  const isDisabled = isSoldOut || hasStarted;

  const handleMouseMove = (e: React.MouseEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({
      rotateX: Number((-y * 8).toFixed(2)),
      rotateY: Number((x * 8).toFixed(2)),
    });
  };

  const handleMouseLeave = () => {
    setTilt({ rotateX: 0, rotateY: 0 });
  };

  const badgeClass =
    CATEGORY_BADGE[event.category.toLowerCase()] ??
    'border-white/20 bg-white/10 text-[#F6F4EE]';

  return (
    <article
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={{
        transform: `perspective(900px) rotateX(${tilt.rotateX}deg) rotateY(${tilt.rotateY}deg)`,
        transition: 'transform 160ms ease-out',
      }}
      className="ticket-surface flex flex-col justify-between rounded-2xl p-6"
    >
      <div>
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono-tabular text-xs font-medium text-[#F6F4EE]/60">
            {event.eventCode}
          </span>
          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${badgeClass}`}
          >
            <Tag className="h-3 w-3" />
            {event.category}
          </span>
        </div>

        <h3 className="mt-3 font-display text-xl font-bold text-[#F6F4EE]">
          {event.name}
        </h3>

        <div className="mt-4 space-y-2 text-sm text-[#F6F4EE]/75">
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 shrink-0 text-[#FF5A3C]" />
            <span>{event.venue}</span>
          </div>
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 shrink-0 text-[#F5B942]" />
            <span className="tabular-nums">
              {eventDate.toLocaleString(undefined, {
                dateStyle: 'medium',
                timeStyle: 'short',
              })}
            </span>
          </div>
        </div>
      </div>

      <div className="ticket-perforation mt-6 pt-5">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs uppercase tracking-wider text-[#F6F4EE]/50">
              Ticket Price
            </p>
            <p className="font-mono-tabular text-xl font-semibold text-[#F6F4EE]">
              ${Number(event.ticketPrice).toFixed(2)}
            </p>
          </div>

          <div className="text-right">
            <p className="text-xs uppercase tracking-wider text-[#F6F4EE]/50">
              Availability
            </p>
            {isSoldOut ? (
              <span className="font-mono-tabular text-sm font-semibold text-[#FF5A3C]">
                Sold Out
              </span>
            ) : hasStarted ? (
              <span className="font-mono-tabular text-sm font-semibold text-[#F5B942]">
                Event Started
              </span>
            ) : (
              <span className="font-mono-tabular text-sm font-semibold text-[#2EE59D]">
                {event.seatsAvailable} seats left
              </span>
            )}
          </div>
        </div>

        <button
          type="button"
          disabled={isDisabled}
          onClick={() => onBook(event)}
          className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#FF5A3C] px-4 py-2.5 text-sm font-semibold text-[#0B0D14] transition hover:bg-[#ff7157] disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-[#F6F4EE]/40"
        >
          <Ticket className="h-4 w-4" />
          <span>{isSoldOut ? 'Book (Sold Out)' : hasStarted ? 'Book (Closed)' : 'Book'}</span>
        </button>
      </div>
    </article>
  );
}
