import {
  CreateEventInput,
  Event,
  EventSearchCriteria,
  UpdateEventInput,
} from '../../domain/entities/Event';
import {
  ConflictError,
  NotFoundError,
  ValidationError,
} from '../../domain/errors/AppError';
import { IEventRepository } from '../../repositories/interfaces/IEventRepository';
import { IEventService } from '../interfaces/IEventService';
import { ITransactionManager } from '../interfaces/ITransactionManager';

export class EventService implements IEventService {
  constructor(
    private readonly eventRepository: IEventRepository,
    private readonly transactionManager: ITransactionManager,
  ) {}

  async createEvent(input: CreateEventInput): Promise<Event> {
    if (input.eventDateTime <= new Date()) {
      throw new ValidationError('Event date and time must be in the future', [
        {
          field: 'eventDateTime',
          message: 'Event date and time must be in the future',
        },
      ]);
    }

    const existing = await this.eventRepository.findByCodeCaseInsensitive(
      input.eventCode,
    );
    if (existing) {
      throw new ConflictError('Event code already exists');
    }

    return this.eventRepository.create(input);
  }

  async listUpcomingEvents(): Promise<Event[]> {
    return this.eventRepository.findUpcoming();
  }

  async searchEvents(criteria: EventSearchCriteria): Promise<Event[]> {
    return this.eventRepository.search(criteria);
  }

  async updateEvent(id: string, input: UpdateEventInput): Promise<Event> {
    const existing = await this.eventRepository.findById(id);
    if (!existing) {
      throw new NotFoundError('Event not found');
    }

    if (input.eventCode !== undefined) {
      const duplicate = await this.eventRepository.findByCodeCaseInsensitive(
        input.eventCode,
      );
      if (duplicate && duplicate.id !== id) {
        throw new ConflictError('Event code already exists');
      }
    }

    const updated = await this.eventRepository.update(id, input);
    if (!updated) {
      throw new NotFoundError('Event not found');
    }

    return updated;
  }

  async addSeats(eventId: string, seats: number): Promise<Event> {
    return this.transactionManager.runInTransaction(async (client) => {
      const existing = await this.eventRepository.findByIdForUpdate(
        eventId,
        client,
      );
      if (!existing) {
        throw new NotFoundError('Event not found');
      }

      const updated = await this.eventRepository.adjustSeats(
        eventId,
        seats,
        client,
      );
      if (!updated) {
        throw new NotFoundError('Event not found');
      }

      return updated;
    });
  }

  async deleteEvent(id: string): Promise<void> {
    const deleted = await this.eventRepository.delete(id);
    if (!deleted) {
      throw new NotFoundError('Event not found');
    }
  }
}
