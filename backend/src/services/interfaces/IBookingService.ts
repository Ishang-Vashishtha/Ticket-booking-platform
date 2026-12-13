import {
  BookTicketsResult,
  CancelBookingResult,
  UserBookingWithEvent,
} from '../../domain/entities/Booking';

export interface IBookingService {
  bookTickets(
    userId: string,
    eventId: string,
    tickets: number,
  ): Promise<BookTicketsResult>;
  getUserBookings(userId: string): Promise<UserBookingWithEvent[]>;
  cancelBooking(
    userId: string,
    bookingId: string,
  ): Promise<CancelBookingResult>;
}
