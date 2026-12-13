import { BookingItem, CancelBookingResponse } from '../types';
import { apiRequest } from './client';

export const bookingsApi = {
  async getMyBookings(): Promise<BookingItem[]> {
    const res = await apiRequest<{ bookings: BookingItem[] }>('/bookings/me');
    return res.bookings;
  },

  cancel(id: string): Promise<CancelBookingResponse> {
    return apiRequest<CancelBookingResponse>(`/bookings/${id}/cancel`, {
      method: 'POST',
    });
  },
};
