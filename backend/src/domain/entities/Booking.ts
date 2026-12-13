export type BookingStatus = 'confirmed' | 'cancelled';

export interface Booking {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  unitPrice: number;
  totalPrice: number;
  status: BookingStatus;
  bookedAt: Date;
  cancelledAt: Date | null;
}

export interface BookingEventSummary {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  eventDateTime: Date;
}

export interface UserBookingWithEvent extends Booking {
  event: BookingEventSummary;
}

export interface BookTicketsResult {
  booking: Booking;
  seatsRemaining: number;
}

export interface CancelBookingResult {
  booking: Booking;
  seatsRemaining: number;
}
