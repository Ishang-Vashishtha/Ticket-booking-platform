import bcrypt from 'bcryptjs';
import { Pool } from 'pg';
import { createPool } from '../../config/database';
import { env } from '../../config/env';

interface SeedUser {
  name: string;
  email: string;
  password: string;
  role: 'admin' | 'user';
}

interface SeedEvent {
  eventCode: string;
  name: string;
  venue: string;
  category: 'concert' | 'conference' | 'sports' | 'theatre';
  daysFromNow: number;
  ticketPrice: number;
  seatsAvailable: number;
}

const SEED_USERS: ReadonlyArray<SeedUser> = [
  {
    name: 'TicketLedger Admin',
    email: 'admin@ticketledger.local',
    password: 'AdminPassword123!',
    role: 'admin',
  },
  {
    name: 'Aarav Mehta',
    email: 'aarav@ticketledger.local',
    password: 'UserPassword123!',
    role: 'user',
  },
  {
    name: 'Priya Sharma',
    email: 'priya@ticketledger.local',
    password: 'UserPassword123!',
    role: 'user',
  },
  {
    name: 'Rohan Kapoor',
    email: 'rohan@ticketledger.local',
    password: 'UserPassword123!',
    role: 'user',
  },
];

const SEED_EVENTS: ReadonlyArray<SeedEvent> = [
  {
    eventCode: 'EVT-CONCERT-01',
    name: 'Midnight Pulse Symphony',
    venue: 'Obsidian Dome, Mumbai',
    category: 'concert',
    daysFromNow: 10,
    ticketPrice: 79.0,
    seatsAvailable: 140,
  },
  {
    eventCode: 'EVT-CONF-02',
    name: 'Craftsmanship & AI Summit 2027',
    venue: 'Grand Tech Pavilion, Bengaluru',
    category: 'conference',
    daysFromNow: 18,
    ticketPrice: 149.0,
    seatsAvailable: 220,
  },
  {
    eventCode: 'EVT-SPORTS-03',
    name: 'Premier Night Derby Finals',
    venue: 'National Floodlit Arena, Ahmedabad',
    category: 'sports',
    daysFromNow: 25,
    ticketPrice: 95.0,
    seatsAvailable: 4,
  },
  {
    eventCode: 'EVT-THEATRE-04',
    name: 'The Glass Curtain: Live Premiere',
    venue: 'Royal Lyric Playhouse, Pune',
    category: 'theatre',
    daysFromNow: 32,
    ticketPrice: 65.0,
    seatsAvailable: 0,
  },
  {
    eventCode: 'EVT-CONCERT-05',
    name: 'Acoustic Underground Sessions',
    venue: 'Warehouse Studio 9, Delhi',
    category: 'concert',
    daysFromNow: 40,
    ticketPrice: 45.0,
    seatsAvailable: 65,
  },
];

/**
 * Idempotently seeds demo admin/user accounts and sample upcoming events.
 */
export async function seedDatabase(pool: Pool): Promise<void> {
  const seedEmails = SEED_USERS.map((u) => u.email.toLowerCase());
  const { rows: existingUsers } = await pool.query<{ email: string }>(
    'SELECT email FROM users WHERE email = ANY($1);',
    [seedEmails],
  );
  const existingEmailSet = new Set(existingUsers.map((row) => row.email));

  for (const user of SEED_USERS) {
    const normalizedEmail = user.email.toLowerCase();
    if (existingEmailSet.has(normalizedEmail)) {
      continue;
    }
    const passwordHash = await bcrypt.hash(user.password, 10);
    await pool.query(
      `INSERT INTO users (name, email, password_hash, role)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (email) DO NOTHING;`,
      [user.name, normalizedEmail, passwordHash, user.role],
    );
  }

  const { rows: adminRows } = await pool.query<{ id: string }>(
    'SELECT id FROM users WHERE email = $1;',
    ['admin@ticketledger.local'],
  );
  const adminId = adminRows[0]?.id ?? null;

  for (const event of SEED_EVENTS) {
    const eventDateTime = new Date(
      Date.now() + event.daysFromNow * 24 * 60 * 60 * 1000,
    );
    await pool.query(
      `INSERT INTO events (
         event_code, name, venue, category,
         event_datetime, ticket_price, seats_available, created_by
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       ON CONFLICT (event_code) DO NOTHING;`,
      [
        event.eventCode,
        event.name,
        event.venue,
        event.category,
        eventDateTime,
        event.ticketPrice,
        event.seatsAvailable,
        adminId,
      ],
    );
  }
}

async function main(): Promise<void> {
  const pool = createPool(env.databaseUrl);
  try {
    await seedDatabase(pool);
    console.log('Database seed completed.');
  } finally {
    await pool.end();
  }
}

if (require.main === module) {
  main().catch((err) => {
    console.error('Database seed failed:', err);
    process.exit(1);
  });
}
