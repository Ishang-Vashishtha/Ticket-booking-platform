import { PoolClient } from 'pg';
import {
  BookTicketsResult,
  CancelBookingResult,
  UserBookingWithEvent,
} from '../../domain/entities/Booking';
import { Event } from '../../domain/entities/Event';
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
      const event = await this.requireUpcomingEventForUpdate(
        eventId,
        'book tickets for',
        client,
      );

      if (tickets > event.seatsAvailable) {
        throw new ConflictError('Insufficient seats available');
      }

      const updatedEvent = await this.adjustSeatsOrThrow(
        eventId,
        -tickets,
        client,
      );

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

      await this.requireUpcomingEventForUpdate(
        booking.eventId,
        'cancel booking for',
        client,
      );

      const cancelledBooking = await this.bookingRepository.markCancelled(
        bookingId,
        client,
      );
      if (!cancelledBooking) {
        throw new NotFoundError('Booking not found');
      }

      const updatedEvent = await this.adjustSeatsOrThrow(
        booking.eventId,
        booking.tickets,
        client,
      );

      return {
        booking: cancelledBooking,
        seatsRemaining: updatedEvent.seatsAvailable,
      };
    });
  }

  private async requireUpcomingEventForUpdate(
    eventId: string,
    actionVerb: string,
    client: PoolClient,
  ): Promise<Event> {
    const event = await this.eventRepository.findByIdForUpdate(eventId, client);
    if (!event) {
      throw new NotFoundError('Event not found');
    }
    if (event.eventDateTime <= new Date()) {
      throw new ConflictError(
        `Cannot ${actionVerb} an event that has already started`,
      );
    }
    return event;
  }

  private async adjustSeatsOrThrow(
    eventId: string,
    delta: number,
    client: PoolClient,
  ): Promise<Event> {
    const updatedEvent = await this.eventRepository.adjustSeats(
      eventId,
      delta,
      client,
    );
    if (!updatedEvent) {
      throw new NotFoundError('Event not found');
    }
    return updatedEvent;
  }
}
