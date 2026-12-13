import { PoolClient } from 'pg';
import { BookingService } from '../../src/services/impl/BookingService';
import { IBookingRepository } from '../../src/repositories/interfaces/IBookingRepository';
import { IEventRepository } from '../../src/repositories/interfaces/IEventRepository';
import { ITransactionManager } from '../../src/services/interfaces/ITransactionManager';
import { Event } from '../../src/domain/entities/Event';
import { Booking } from '../../src/domain/entities/Booking';
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../../src/domain/errors/AppError';

describe('BookingService', () => {
  let bookingRepository: jest.Mocked<IBookingRepository>;
  let eventRepository: jest.Mocked<IEventRepository>;
  let transactionManager: jest.Mocked<ITransactionManager>;
  let bookingService: BookingService;
  const mockClient = {} as PoolClient;

  const userId = '11111111-1111-4111-8111-111111111111';
  const otherUserId = '99999999-9999-4999-8999-999999999999';
  const eventId = '22222222-2222-4222-8222-222222222222';
  const bookingId = '33333333-3333-4333-8333-333333333333';

  const futureDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  const pastDate = new Date(Date.now() - 60 * 60 * 1000);

  const upcomingEvent: Event = {
    id: eventId,
    eventCode: 'EVT-101',
    name: 'Rock Concert',
    venue: 'Main Arena',
    category: 'concert',
    eventDateTime: futureDate,
    ticketPrice: 49.99,
    seatsAvailable: 10,
    createdBy: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const confirmedBooking: Booking = {
    id: bookingId,
    userId,
    eventId,
    tickets: 2,
    unitPrice: 49.99,
    totalPrice: 99.98,
    status: 'confirmed',
    bookedAt: new Date(),
    cancelledAt: null,
  };

  beforeEach(() => {
    bookingRepository = {
      create: jest.fn(),
      findByIdForUpdate: jest.fn(),
      markCancelled: jest.fn(),
      findByUserIdWithEvents: jest.fn(),
    };
    eventRepository = {
      create: jest.fn(),
      findById: jest.fn(),
      findByIdForUpdate: jest.fn(),
      findByCodeCaseInsensitive: jest.fn(),
      findUpcoming: jest.fn(),
      search: jest.fn(),
      update: jest.fn(),
      adjustSeats: jest.fn(),
      delete: jest.fn(),
    };
    transactionManager = {
      runInTransaction: jest.fn((work) => work(mockClient)),
    } as unknown as jest.Mocked<ITransactionManager>;
    bookingService = new BookingService(
      bookingRepository,
      eventRepository,
      transactionManager,
    );
  });

  describe('bookTickets', () => {
    it('locks event row, decrements seats, creates booking with unitPrice snapshot, and returns seatsRemaining', async () => {
      eventRepository.findByIdForUpdate.mockResolvedValue(upcomingEvent);
      eventRepository.adjustSeats.mockResolvedValue({
        ...upcomingEvent,
        seatsAvailable: 8,
      });
      bookingRepository.create.mockResolvedValue(confirmedBooking);

      const result = await bookingService.bookTickets(userId, eventId, 2);

      expect(transactionManager.runInTransaction).toHaveBeenCalledTimes(1);
      expect(eventRepository.findByIdForUpdate).toHaveBeenCalledWith(
        eventId,
        mockClient,
      );
      expect(eventRepository.adjustSeats).toHaveBeenCalledWith(
        eventId,
        -2,
        mockClient,
      );
      expect(bookingRepository.create).toHaveBeenCalledWith(
        {
          userId,
          eventId,
          tickets: 2,
          unitPrice: 49.99,
        },
        mockClient,
      );
      expect(result).toEqual({
        booking: confirmedBooking,
        seatsRemaining: 8,
      });
    });

    it('throws NotFoundError when event does not exist', async () => {
      eventRepository.findByIdForUpdate.mockResolvedValue(null);

      await expect(bookingService.bookTickets(userId, eventId, 2)).rejects.toThrow(
        NotFoundError,
      );
      expect(eventRepository.adjustSeats).not.toHaveBeenCalled();
    });

    it('throws ConflictError when event has already started', async () => {
      eventRepository.findByIdForUpdate.mockResolvedValue({
        ...upcomingEvent,
        eventDateTime: pastDate,
      });

      await expect(bookingService.bookTickets(userId, eventId, 2)).rejects.toThrow(
        ConflictError,
      );
      expect(eventRepository.adjustSeats).not.toHaveBeenCalled();
    });

    it('throws ConflictError when requested tickets exceed seatsAvailable', async () => {
      eventRepository.findByIdForUpdate.mockResolvedValue({
        ...upcomingEvent,
        seatsAvailable: 1,
      });

      await expect(bookingService.bookTickets(userId, eventId, 2)).rejects.toThrow(
        ConflictError,
      );
      expect(eventRepository.adjustSeats).not.toHaveBeenCalled();
    });
  });

  describe('getUserBookings', () => {
    it('returns user bookings with event summaries', async () => {
      const expected = [
        {
          ...confirmedBooking,
          event: {
            eventCode: 'EVT-101',
            name: 'Rock Concert',
            venue: 'Main Arena',
            category: 'concert',
            eventDateTime: futureDate,
          },
        },
      ];
      bookingRepository.findByUserIdWithEvents.mockResolvedValue(expected);

      const result = await bookingService.getUserBookings(userId);

      expect(bookingRepository.findByUserIdWithEvents).toHaveBeenCalledWith(userId);
      expect(result).toEqual(expected);
    });
  });

  describe('cancelBooking', () => {
    it('locks booking first then event, marks cancelled, and restores seats', async () => {
      const callOrder: string[] = [];
      bookingRepository.findByIdForUpdate.mockImplementation(async () => {
        callOrder.push('lock_booking');
        return confirmedBooking;
      });
      eventRepository.findByIdForUpdate.mockImplementation(async () => {
        callOrder.push('lock_event');
        return upcomingEvent;
      });
      const cancelled = {
        ...confirmedBooking,
        status: 'cancelled' as const,
        cancelledAt: new Date(),
      };
      bookingRepository.markCancelled.mockResolvedValue(cancelled);
      eventRepository.adjustSeats.mockResolvedValue({
        ...upcomingEvent,
        seatsAvailable: 12,
      });

      const result = await bookingService.cancelBooking(userId, bookingId);

      expect(callOrder).toEqual(['lock_booking', 'lock_event']);
      expect(bookingRepository.markCancelled).toHaveBeenCalledWith(
        bookingId,
        mockClient,
      );
      expect(eventRepository.adjustSeats).toHaveBeenCalledWith(
        eventId,
        2,
        mockClient,
      );
      expect(result).toEqual({
        booking: cancelled,
        seatsRemaining: 12,
      });
    });

    it('throws NotFoundError when booking does not exist', async () => {
      bookingRepository.findByIdForUpdate.mockResolvedValue(null);

      await expect(bookingService.cancelBooking(userId, bookingId)).rejects.toThrow(
        NotFoundError,
      );
    });

    it('throws ForbiddenError when caller does not own the booking', async () => {
      bookingRepository.findByIdForUpdate.mockResolvedValue(confirmedBooking);

      await expect(
        bookingService.cancelBooking(otherUserId, bookingId),
      ).rejects.toThrow(ForbiddenError);
      expect(eventRepository.findByIdForUpdate).not.toHaveBeenCalled();
    });

    it('throws ConflictError when booking is already cancelled', async () => {
      bookingRepository.findByIdForUpdate.mockResolvedValue({
        ...confirmedBooking,
        status: 'cancelled',
        cancelledAt: new Date(),
      });

      await expect(bookingService.cancelBooking(userId, bookingId)).rejects.toThrow(
        ConflictError,
      );
      expect(eventRepository.findByIdForUpdate).not.toHaveBeenCalled();
    });

    it('throws ConflictError when event has already started', async () => {
      bookingRepository.findByIdForUpdate.mockResolvedValue(confirmedBooking);
      eventRepository.findByIdForUpdate.mockResolvedValue({
        ...upcomingEvent,
        eventDateTime: pastDate,
      });

      await expect(bookingService.cancelBooking(userId, bookingId)).rejects.toThrow(
        ConflictError,
      );
      expect(bookingRepository.markCancelled).not.toHaveBeenCalled();
    });
  });
});
