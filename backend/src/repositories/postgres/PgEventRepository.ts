import { Pool } from 'pg';
import {
  CreateEventInput,
  Event,
  EventSearchCriteria,
  UpdateEventInput,
} from '../../domain/entities/Event';
import { ConflictError } from '../../domain/errors/AppError';
import { IEventRepository } from '../interfaces/IEventRepository';

interface EventRow {
  id: string;
  event_code: string;
  name: string;
  venue: string;
  category: string;
  event_datetime: Date;
  ticket_price: string | number;
  seats_available: number;
  created_by: string | null;
  created_at: Date;
  updated_at: Date;
}

const EVENT_COLUMNS = `
  id, event_code, name, venue, category,
  event_datetime, ticket_price, seats_available,
  created_by, created_at, updated_at
`;

function mapEventRow(row: EventRow): Event {
  return {
    id: row.id,
    eventCode: row.event_code,
    name: row.name,
    venue: row.venue,
    category: row.category,
    eventDateTime: row.event_datetime,
    ticketPrice: Number(row.ticket_price),
    seatsAvailable: row.seats_available,
    createdBy: row.created_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function escapeLikePattern(value: string): string {
  return value.replace(/[\\%_]/g, '\\$&');
}

export class PgEventRepository implements IEventRepository {
  constructor(private readonly pool: Pool) {}

  async create(input: CreateEventInput): Promise<Event> {
    const query = `
      INSERT INTO events (
        event_code, name, venue, category,
        event_datetime, ticket_price, seats_available, created_by
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      RETURNING ${EVENT_COLUMNS};
    `;

    try {
      const { rows } = await this.pool.query<EventRow>(query, [
        input.eventCode.trim(),
        input.name.trim(),
        input.venue.trim(),
        input.category.trim(),
        input.eventDateTime,
        input.ticketPrice,
        input.seatsAvailable,
        input.createdBy ?? null,
      ]);
      return mapEventRow(rows[0]);
    } catch (error) {
      const pgError = error as { code?: string };
      if (pgError.code === '23505') {
        throw new ConflictError('Event code already exists');
      }
      throw error;
    }
  }

  async findById(id: string): Promise<Event | null> {
    const query = `SELECT ${EVENT_COLUMNS} FROM events WHERE id = $1;`;
    const { rows } = await this.pool.query<EventRow>(query, [id]);
    return rows[0] ? mapEventRow(rows[0]) : null;
  }

  async findByCodeCaseInsensitive(eventCode: string): Promise<Event | null> {
    const query = `
      SELECT ${EVENT_COLUMNS}
      FROM events
      WHERE LOWER(event_code) = LOWER($1);
    `;
    const { rows } = await this.pool.query<EventRow>(query, [eventCode.trim()]);
    return rows[0] ? mapEventRow(rows[0]) : null;
  }

  async findUpcoming(): Promise<Event[]> {
    const query = `
      SELECT ${EVENT_COLUMNS}
      FROM events
      WHERE event_datetime > NOW()
      ORDER BY event_datetime ASC;
    `;
    const { rows } = await this.pool.query<EventRow>(query);
    return rows.map(mapEventRow);
  }

  async search(criteria: EventSearchCriteria): Promise<Event[]> {
    const { whereClause, values } = this.buildSearchWhereClause(criteria);
    const query = `
      SELECT ${EVENT_COLUMNS}
      FROM events
      ${whereClause}
      ORDER BY event_datetime ASC;
    `;

    const { rows } = await this.pool.query<EventRow>(query, values);
    return rows.map(mapEventRow);
  }

  async update(id: string, input: UpdateEventInput): Promise<Event | null> {
    const assignments: string[] = [];
    const values: unknown[] = [];

    const pushAssignment = (column: string, value: unknown): void => {
      values.push(value);
      assignments.push(`${column} = $${values.length}`);
    };

    if (input.eventCode !== undefined) {
      pushAssignment('event_code', input.eventCode.trim());
    }
    if (input.name !== undefined) {
      pushAssignment('name', input.name.trim());
    }
    if (input.venue !== undefined) {
      pushAssignment('venue', input.venue.trim());
    }
    if (input.category !== undefined) {
      pushAssignment('category', input.category.trim());
    }
    if (input.eventDateTime !== undefined) {
      pushAssignment('event_datetime', input.eventDateTime);
    }
    if (input.ticketPrice !== undefined) {
      pushAssignment('ticket_price', input.ticketPrice);
    }
    if (input.seatsAvailable !== undefined) {
      pushAssignment('seats_available', input.seatsAvailable);
    }

    if (assignments.length === 0) {
      return this.findById(id);
    }

    assignments.push('updated_at = NOW()');
    values.push(id);

    const query = `
      UPDATE events
      SET ${assignments.join(', ')}
      WHERE id = $${values.length}
      RETURNING ${EVENT_COLUMNS};
    `;

    try {
      const { rows } = await this.pool.query<EventRow>(query, values);
      return rows[0] ? mapEventRow(rows[0]) : null;
    } catch (error) {
      const pgError = error as { code?: string };
      if (pgError.code === '23505') {
        throw new ConflictError('Event code already exists');
      }
      throw error;
    }
  }

  async delete(id: string): Promise<boolean> {
    const query = 'DELETE FROM events WHERE id = $1 RETURNING id;';

    try {
      const { rowCount } = await this.pool.query<{ id: string }>(query, [id]);
      return (rowCount ?? 0) > 0;
    } catch (error) {
      const pgError = error as { code?: string };
      if (pgError.code === '23503') {
        throw new ConflictError(
          'Cannot delete event with existing bookings',
        );
      }
      throw error;
    }
  }

  private buildSearchWhereClause(criteria: EventSearchCriteria): {
    whereClause: string;
    values: unknown[];
  } {
    const conditions: string[] = [];
    const values: unknown[] = [];

    const addCondition = (
      buildSql: (paramIndex: number) => string,
      value: unknown,
    ): void => {
      values.push(value);
      conditions.push(buildSql(values.length));
    };

    if (criteria.name) {
      addCondition(
        (idx) => `name ILIKE $${idx} ESCAPE '\\'`,
        `%${escapeLikePattern(criteria.name.trim())}%`,
      );
    }
    if (criteria.venue) {
      addCondition(
        (idx) => `venue ILIKE $${idx} ESCAPE '\\'`,
        `%${escapeLikePattern(criteria.venue.trim())}%`,
      );
    }
    if (criteria.category) {
      addCondition(
        (idx) => `LOWER(category) = LOWER($${idx})`,
        criteria.category.trim(),
      );
    }
    if (criteria.startDate) {
      addCondition((idx) => `event_datetime >= $${idx}`, criteria.startDate);
    }
    if (criteria.endDate) {
      addCondition((idx) => `event_datetime <= $${idx}`, criteria.endDate);
    }
    if (criteria.minPrice !== undefined) {
      addCondition((idx) => `ticket_price >= $${idx}`, criteria.minPrice);
    }
    if (criteria.maxPrice !== undefined) {
      addCondition((idx) => `ticket_price <= $${idx}`, criteria.maxPrice);
    }

    const whereClause =
      conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    return { whereClause, values };
  }
}
