import {
  CreateEventInput,
  Event,
  EventSearchCriteria,
  UpdateEventInput,
} from '../../domain/entities/Event';

export interface IEventService {
  createEvent(input: CreateEventInput): Promise<Event>;
  listUpcomingEvents(): Promise<Event[]>;
  searchEvents(criteria: EventSearchCriteria): Promise<Event[]>;
  updateEvent(id: string, input: UpdateEventInput): Promise<Event>;
  addSeats(eventId: string, seats: number): Promise<Event>;
  deleteEvent(id: string): Promise<void>;
}
