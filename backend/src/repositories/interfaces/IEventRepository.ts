import {
  CreateEventInput,
  Event,
  EventSearchCriteria,
  UpdateEventInput,
} from '../../domain/entities/Event';

export interface IEventRepository {
  create(input: CreateEventInput): Promise<Event>;
  findById(id: string): Promise<Event | null>;
  findByCodeCaseInsensitive(eventCode: string): Promise<Event | null>;
  findUpcoming(): Promise<Event[]>;
  search(criteria: EventSearchCriteria): Promise<Event[]>;
  update(id: string, input: UpdateEventInput): Promise<Event | null>;
  delete(id: string): Promise<boolean>;
}
