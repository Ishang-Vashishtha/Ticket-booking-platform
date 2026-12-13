import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MyBookingsPage } from '../src/pages/MyBookingsPage';
import { bookingsApi } from '../src/api/bookingsApi';
import { BookingItem } from '../src/types';

vi.mock('../src/api/bookingsApi', () => ({
  bookingsApi: {
    getMyBookings: vi.fn(),
    cancel: vi.fn(),
  },
}));

const futureDateIso = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
const pastDateIso = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString();

const sampleBookings: BookingItem[] = [
  {
    id: 'bk-active',
    userId: 'u1',
    eventId: 'evt-1',
    tickets: 2,
    unitPrice: 50,
    totalPrice: 100,
    status: 'confirmed',
    bookedAt: new Date().toISOString(),
    cancelledAt: null,
    event: {
      eventCode: 'EVT-FUT',
      name: 'Future Concert',
      venue: 'Main Hall',
      category: 'concert',
      eventDateTime: futureDateIso,
    },
  },
  {
    id: 'bk-cancelled',
    userId: 'u1',
    eventId: 'evt-2',
    tickets: 1,
    unitPrice: 75,
    totalPrice: 75,
    status: 'cancelled',
    bookedAt: new Date().toISOString(),
    cancelledAt: new Date().toISOString(),
    event: {
      eventCode: 'EVT-CANC',
      name: 'Cancelled Opera',
      venue: 'Opera House',
      category: 'theatre',
      eventDateTime: futureDateIso,
    },
  },
  {
    id: 'bk-started',
    userId: 'u1',
    eventId: 'evt-3',
    tickets: 4,
    unitPrice: 25,
    totalPrice: 100,
    status: 'confirmed',
    bookedAt: new Date().toISOString(),
    cancelledAt: null,
    event: {
      eventCode: 'EVT-PAST',
      name: 'Started Match',
      venue: 'Old Stadium',
      category: 'sports',
      eventDateTime: pastDateIso,
    },
  },
];

describe('MyBookingsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(bookingsApi.getMyBookings).mockResolvedValue(sampleBookings);
    vi.mocked(bookingsApi.cancel).mockResolvedValue({
      booking: {
        ...sampleBookings[0],
        status: 'cancelled',
        cancelledAt: new Date().toISOString(),
      },
      seatsRemaining: 12,
    });
  });

  it('shows Cancel button only on future confirmed bookings and updates UI after cancellation', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <MyBookingsPage />
      </MemoryRouter>,
    );

    expect(
      await screen.findByRole('heading', { name: 'Future Concert' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Cancelled Opera' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Started Match' }),
    ).toBeInTheDocument();

    const cancelButtons = screen.getAllByRole('button', { name: /cancel booking/i });
    expect(cancelButtons).toHaveLength(1);

    await user.click(cancelButtons[0]);

    await waitFor(() => expect(bookingsApi.cancel).toHaveBeenCalledWith('bk-active'));
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: /cancel booking/i })).not.toBeInTheDocument(),
    );
  });
});
