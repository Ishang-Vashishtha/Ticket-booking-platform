import { PoolClient } from 'pg';
import { EventService } from '../../src/services/impl/EventService';
import { IEventRepository } from '../../src/repositories/interfaces/IEventRepository';
import { ITransactionManager } from '../../src/services/interfaces/ITransactionManager';
import { Event } from '../../src/domain/entities/Event';
import {
  ConflictError,
  NotFoundError,
  ValidationError,
} from '../../src/domain/errors/AppError';

describe('EventService', () => {
  let eventRepository: jest.Mocked<IEventRepository>;
  let transactionManager: jest.Mocked<ITransactionManager>;
  let eventService: EventService;
  const mockClient = {} as PoolClient;

  const futureDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  const sampleEvent: Event = {
    id: '22222222-2222-4222-8222-222222222222',
    eventCode: 'EVT-101',
    name: 'Rock Concert',
    venue: 'Main Arena',
    category: 'concert',
    eventDateTime: futureDate,
    ticketPrice: 49.99,
    seatsAvailable: 100,
    createdBy: '11111111-1111-4111-8111-111111111111',
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(() => {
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
    eventService = new EventService(eventRepository, transactionManager);
  });

  describe('createEvent', () => {
    it('creates an event when code is unique and date is in the future', async () => {
      eventRepository.findByCodeCaseInsensitive.mockResolvedValue(null);
      eventRepository.create.mockResolvedValue(sampleEvent);

      const created = await eventService.createEvent({
        eventCode: 'EVT-101',
        name: 'Rock Concert',
        venue: 'Main Arena',
        category: 'concert',
        eventDateTime: futureDate,
        ticketPrice: 49.99,
        seatsAvailable: 100,
        createdBy: '11111111-1111-4111-8111-111111111111',
      });

      expect(eventRepository.findByCodeCaseInsensitive).toHaveBeenCalledWith('EVT-101');
      expect(eventRepository.create).toHaveBeenCalledTimes(1);
      expect(created).toEqual(sampleEvent);
    });

    it('throws ConflictError when eventCode already exists (case-insensitive)', async () => {
      eventRepository.findByCodeCaseInsensitive.mockResolvedValue(sampleEvent);

      await expect(
        eventService.createEvent({
          eventCode: 'evt-101',
          name: 'Another Event',
          venue: 'Arena',
          category: 'concert',
          eventDateTime: futureDate,
          ticketPrice: 25,
          seatsAvailable: 50,
        }),
      ).rejects.toThrow(ConflictError);

      expect(eventRepository.create).not.toHaveBeenCalled();
    });

    it('throws ValidationError when eventDateTime is in the past', async () => {
      const pastDate = new Date(Date.now() - 60 * 60 * 1000);

      await expect(
        eventService.createEvent({
          eventCode: 'EVT-PAST',
          name: 'Past Event',
          venue: 'Arena',
          category: 'concert',
          eventDateTime: pastDate,
          ticketPrice: 25,
          seatsAvailable: 50,
        }),
      ).rejects.toThrow(ValidationError);

      expect(eventRepository.create).not.toHaveBeenCalled();
    });
  });

  describe('listUpcomingEvents', () => {
    it('delegates to repository.findUpcoming', async () => {
      eventRepository.findUpcoming.mockResolvedValue([sampleEvent]);

      const events = await eventService.listUpcomingEvents();

      expect(eventRepository.findUpcoming).toHaveBeenCalledTimes(1);
      expect(events).toEqual([sampleEvent]);
    });
  });

  describe('searchEvents', () => {
    it('delegates search criteria to repository.search', async () => {
      eventRepository.search.mockResolvedValue([sampleEvent]);

      const events = await eventService.searchEvents({
        name: 'Rock',
        category: 'concert',
        minPrice: 10,
        maxPrice: 100,
      });

      expect(eventRepository.search).toHaveBeenCalledWith({
        name: 'Rock',
        category: 'concert',
        minPrice: 10,
        maxPrice: 100,
      });
      expect(events).toEqual([sampleEvent]);
    });
  });

  describe('updateEvent', () => {
    it('updates an existing event when no code conflict exists', async () => {
      const updated = { ...sampleEvent, name: 'Updated Concert' };
      eventRepository.findById.mockResolvedValue(sampleEvent);
      eventRepository.findByCodeCaseInsensitive.mockResolvedValue(sampleEvent);
      eventRepository.update.mockResolvedValue(updated);

      const result = await eventService.updateEvent(sampleEvent.id, {
        eventCode: 'EVT-101',
        name: 'Updated Concert',
      });

      expect(result.name).toBe('Updated Concert');
      expect(eventRepository.update).toHaveBeenCalledWith(sampleEvent.id, {
        eventCode: 'EVT-101',
        name: 'Updated Concert',
      });
    });

    it('throws NotFoundError when updating a non-existent event', async () => {
      eventRepository.findById.mockResolvedValue(null);

      await expect(
        eventService.updateEvent(sampleEvent.id, { name: 'Missing' }),
      ).rejects.toThrow(NotFoundError);
    });

    it('throws ConflictError when updated eventCode belongs to a different event', async () => {
      const otherEvent: Event = {
        ...sampleEvent,
        id: '33333333-3333-4333-8333-333333333333',
        eventCode: 'EVT-202',
      };
      eventRepository.findById.mockResolvedValue(sampleEvent);
      eventRepository.findByCodeCaseInsensitive.mockResolvedValue(otherEvent);

      await expect(
        eventService.updateEvent(sampleEvent.id, { eventCode: 'evt-202' }),
      ).rejects.toThrow(ConflictError);

      expect(eventRepository.update).not.toHaveBeenCalled();
    });
  });

  describe('addSeats', () => {
    it('acquires FOR UPDATE lock inside a transaction and increments seats_available', async () => {
      const restocked = { ...sampleEvent, seatsAvailable: 150 };
      eventRepository.findByIdForUpdate.mockResolvedValue(sampleEvent);
      eventRepository.adjustSeats.mockResolvedValue(restocked);

      const result = await eventService.addSeats(sampleEvent.id, 50);

      expect(transactionManager.runInTransaction).toHaveBeenCalledTimes(1);
      expect(eventRepository.findByIdForUpdate).toHaveBeenCalledWith(
        sampleEvent.id,
        mockClient,
      );
      expect(eventRepository.adjustSeats).toHaveBeenCalledWith(
        sampleEvent.id,
        50,
        mockClient,
      );
      expect(result.seatsAvailable).toBe(150);
    });

    it('throws NotFoundError when adding seats to a non-existent event', async () => {
      eventRepository.findByIdForUpdate.mockResolvedValue(null);

      await expect(eventService.addSeats(sampleEvent.id, 25)).rejects.toThrow(
        NotFoundError,
      );
      expect(eventRepository.adjustSeats).not.toHaveBeenCalled();
    });
  });

  describe('deleteEvent', () => {
    it('deletes an existing event cleanly', async () => {
      eventRepository.delete.mockResolvedValue(true);

      await expect(eventService.deleteEvent(sampleEvent.id)).resolves.toBeUndefined();
      expect(eventRepository.delete).toHaveBeenCalledWith(sampleEvent.id);
    });

    it('throws NotFoundError when event does not exist', async () => {
      eventRepository.delete.mockResolvedValue(false);

      await expect(eventService.deleteEvent(sampleEvent.id)).rejects.toThrow(
        NotFoundError,
      );
    });
  });
});
