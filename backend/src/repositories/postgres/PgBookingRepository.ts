import { Pool } from 'pg';
import {
  Booking,
  BookingStatus,
  UserBookingWithEvent,
} from '../../domain/entities/Booking';
import { DbQueryable } from '../../services/interfaces/ITransactionManager';
import {
  CreateBookingInput,
  IBookingRepository,
} from '../interfaces/IBookingRepository';

interface BookingRow {
  id: string;
  user_id: string;
  event_id: string;
  tickets: number;
  unit_price: string | number;
  total_price: string | number;
  status: BookingStatus;
  booked_at: Date;
  cancelled_at: Date | null;
}

interface BookingWithEventRow extends BookingRow {
  event_code: string;
  event_name: string;
  event_venue: string;
  event_category: string;
  event_datetime: Date;
}

const BOOKING_COLUMNS = `
  id, user_id, event_id, tickets, unit_price, total_price,
  status, booked_at, cancelled_at
`;

function mapBookingRow(row: BookingRow): Booking {
  return {
    id: row.id,
    userId: row.user_id,
    eventId: row.event_id,
    tickets: row.tickets,
    unitPrice: Number(row.unit_price),
    totalPrice: Number(row.total_price),
    status: row.status,
    bookedAt: row.booked_at,
    cancelledAt: row.cancelled_at,
  };
}

export class PgBookingRepository implements IBookingRepository {
  constructor(private readonly pool: Pool) {}

  async create(
    input: CreateBookingInput,
    client?: DbQueryable,
  ): Promise<Booking> {
    const db = client ?? this.pool;
    const query = `
      INSERT INTO bookings (user_id, event_id, tickets, unit_price, total_price, status)
      VALUES ($1, $2, $3::integer, $4::numeric, ROUND($4::numeric * $3::integer, 2), 'confirmed')
      RETURNING ${BOOKING_COLUMNS};
    `;

    const { rows } = await db.query<BookingRow>(query, [
      input.userId,
      input.eventId,
      input.tickets,
      input.unitPrice,
    ]);
    return mapBookingRow(rows[0]);
  }

  async findByIdForUpdate(
    id: string,
    client: DbQueryable,
  ): Promise<Booking | null> {
    const query = `
      SELECT ${BOOKING_COLUMNS}
      FROM bookings
      WHERE id = $1
      FOR UPDATE;
    `;
    const { rows } = await client.query<BookingRow>(query, [id]);
    return rows[0] ? mapBookingRow(rows[0]) : null;
  }

  async markCancelled(
    id: string,
    client: DbQueryable,
  ): Promise<Booking | null> {
    const query = `
      UPDATE bookings
      SET status = 'cancelled', cancelled_at = NOW()
      WHERE id = $1
      RETURNING ${BOOKING_COLUMNS};
    `;
    const { rows } = await client.query<BookingRow>(query, [id]);
    return rows[0] ? mapBookingRow(rows[0]) : null;
  }

  async findByUserIdWithEvents(userId: string): Promise<UserBookingWithEvent[]> {
    const query = `
      SELECT
        b.id, b.user_id, b.event_id, b.tickets, b.unit_price, b.total_price,
        b.status, b.booked_at, b.cancelled_at,
        e.event_code, e.name AS event_name, e.venue AS event_venue,
        e.category AS event_category, e.event_datetime
      FROM bookings b
      INNER JOIN events e ON e.id = b.event_id
      WHERE b.user_id = $1
      ORDER BY b.booked_at DESC;
    `;

    const { rows } = await this.pool.query<BookingWithEventRow>(query, [userId]);
    return rows.map((row) => ({
      ...mapBookingRow(row),
      event: {
        eventCode: row.event_code,
        name: row.event_name,
        venue: row.event_venue,
        category: row.event_category,
        eventDateTime: row.event_datetime,
      },
    }));
  }
}
