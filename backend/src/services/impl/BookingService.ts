import {
  BookTicketsResult,
  CancelBookingResult,
  UserBookingWithEvent,
} from '../../domain/entities/Booking';
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../../domain/errors/AppError';
import { IBookingRepository } from '../../repositories/interfaces/IBookingRepository';
import { IEventRepository } from '../../repositories/interfaces/IEventRepository';
import { IBookingService } from '../interfaces/IBookingService';
import { ITransactionManager } from '../interfaces/ITransactionManager';

export class BookingService implements IBookingService {
  constructor(
    private readonly bookingRepository: IBookingRepository,
    private readonly eventRepository: IEventRepository,
    private readonly transactionManager: ITransactionManager,
  ) {}

  async bookTickets(
    userId: string,
    eventId: string,
    tickets: number,
  ): Promise<BookTicketsResult> {
    return this.transactionManager.runInTransaction(async (client) => {
      // Lock the target event row exclusively to serialize concurrent seat claims.
      const event = await this.eventRepository.findByIdForUpdate(
        eventId,
        client,
      );
      if (!event) {
        throw new NotFoundError('Event not found');
      }

      if (event.eventDateTime <= new Date()) {
        throw new ConflictError(
          'Cannot book tickets for an event that has already started',
        );
      }

      if (tickets > event.seatsAvailable) {
        throw new ConflictError('Insufficient seats available');
      }

      const updatedEvent = await this.eventRepository.adjustSeats(
        eventId,
        -tickets,
        client,
      );
      if (!updatedEvent) {
        throw new NotFoundError('Event not found');
      }

      const booking = await this.bookingRepository.create(
        {
          userId,
          eventId,
          tickets,
          unitPrice: event.ticketPrice,
        },
        client,
      );

      return {
        booking,
        seatsRemaining: updatedEvent.seatsAvailable,
      };
    });
  }

  async getUserBookings(userId: string): Promise<UserBookingWithEvent[]> {
    return this.bookingRepository.findByUserIdWithEvents(userId);
  }

  async cancelBooking(
    userId: string,
    bookingId: string,
  ): Promise<CancelBookingResult> {
    return this.transactionManager.runInTransaction(async (client) => {
      // Canonical lock order: lock booking first, then parent event to prevent deadlocks
      // and eliminate double-cancellation races.
      const booking = await this.bookingRepository.findByIdForUpdate(
        bookingId,
        client,
      );
      if (!booking) {
        throw new NotFoundError('Booking not found');
      }

      if (booking.userId !== userId) {
        throw new ForbiddenError('You can only cancel your own bookings');
      }

      if (booking.status === 'cancelled') {
        throw new ConflictError('Booking has already been cancelled');
      }

      const event = await this.eventRepository.findByIdForUpdate(
        booking.eventId,
        client,
      );
      if (!event) {
        throw new NotFoundError('Event not found');
      }

      if (event.eventDateTime <= new Date()) {
        throw new ConflictError(
          'Cannot cancel booking for an event that has already started',
        );
      }

      const cancelledBooking = await this.bookingRepository.markCancelled(
        bookingId,
        client,
      );
      if (!cancelledBooking) {
        throw new NotFoundError('Booking not found');
      }

      const updatedEvent = await this.eventRepository.adjustSeats(
        booking.eventId,
        booking.tickets,
        client,
      );
      if (!updatedEvent) {
        throw new NotFoundError('Event not found');
      }

      return {
        booking: cancelledBooking,
        seatsRemaining: updatedEvent.seatsAvailable,
      };
    });
  }
}
