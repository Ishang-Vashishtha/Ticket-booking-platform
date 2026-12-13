import {
  Booking,
  UserBookingWithEvent,
} from '../../domain/entities/Booking';
import { DbQueryable } from '../../services/interfaces/ITransactionManager';

export interface CreateBookingInput {
  userId: string;
  eventId: string;
  tickets: number;
  unitPrice: number;
}

export interface IBookingRepository {
  create(input: CreateBookingInput, client?: DbQueryable): Promise<Booking>;
  findByIdForUpdate(id: string, client: DbQueryable): Promise<Booking | null>;
  markCancelled(id: string, client: DbQueryable): Promise<Booking | null>;
  findByUserIdWithEvents(userId: string): Promise<UserBookingWithEvent[]>;
}
