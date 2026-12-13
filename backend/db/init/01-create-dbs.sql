SELECT 'CREATE DATABASE ticket_booking_test'
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'ticket_booking_test')\gexec

\connect ticket_booking
CREATE EXTENSION IF NOT EXISTS pgcrypto;

\connect ticket_booking_test
CREATE EXTENSION IF NOT EXISTS pgcrypto;
