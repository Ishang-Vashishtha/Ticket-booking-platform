import {
  BookTicketsResponse,
  EventFormPayload,
  EventItem,
  EventSearchParams,
} from '../types';
import { apiRequest } from './client';

export const eventsApi = {
  async getUpcoming(): Promise<EventItem[]> {
    const res = await apiRequest<{ events: EventItem[] }>('/events');
    return res.events;
  },

  async search(params: EventSearchParams): Promise<EventItem[]> {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && String(value).trim() !== '') {
        query.set(key, String(value).trim());
      }
    }
    const qs = query.toString();
    const res = await apiRequest<{ events: EventItem[] }>(
      qs ? `/events/search?${qs}` : '/events/search',
    );
    return res.events;
  },

  async create(payload: EventFormPayload): Promise<EventItem> {
    const res = await apiRequest<{ event: EventItem }>('/events', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return res.event;
  },

  async update(
    id: string,
    payload: Partial<EventFormPayload>,
  ): Promise<EventItem> {
    const res = await apiRequest<{ event: EventItem }>(`/events/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    return res.event;
  },

  async remove(id: string): Promise<void> {
    await apiRequest<void>(`/events/${id}`, {
      method: 'DELETE',
    });
  },

  async addSeats(id: string, seats: number): Promise<EventItem> {
    const res = await apiRequest<{ event: EventItem }>(
      `/events/${id}/add-seats`,
      {
        method: 'POST',
        body: JSON.stringify({ seats }),
      },
    );
    return res.event;
  },

  book(id: string, tickets: number): Promise<BookTicketsResponse> {
    return apiRequest<BookTicketsResponse>(`/events/${id}/book`, {
      method: 'POST',
      body: JSON.stringify({ tickets }),
    });
  },
};
