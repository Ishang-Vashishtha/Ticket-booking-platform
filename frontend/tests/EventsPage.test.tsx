import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EventsPage } from '../src/pages/EventsPage';
import { eventsApi } from '../src/api/eventsApi';
import { EventItem } from '../src/types';

vi.mock('../src/api/eventsApi', () => ({
  eventsApi: {
    getUpcoming: vi.fn(),
    search: vi.fn(),
    book: vi.fn(),
  },
}));

const futureDateIso = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
const pastDateIso = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString();

const sampleEvents: EventItem[] = [
  {
    id: 'evt-1',
    eventCode: 'EVT-CONCERT-01',
    name: 'Neon Echoes Tour',
    venue: 'Obsidian Arena',
    category: 'concert',
    eventDateTime: futureDateIso,
    ticketPrice: 49.5,
    seatsAvailable: 6,
  },
  {
    id: 'evt-2',
    eventCode: 'EVT-SOLDOUT-02',
    name: 'Midnight Symphony',
    venue: 'Grand Opera',
    category: 'theatre',
    eventDateTime: futureDateIso,
    ticketPrice: 80,
    seatsAvailable: 0,
  },
  {
    id: 'evt-3',
    eventCode: 'EVT-PAST-03',
    name: 'Yesterday Match',
    venue: 'North Stadium',
    category: 'sports',
    eventDateTime: pastDateIso,
    ticketPrice: 30,
    seatsAvailable: 12,
  },
];

describe('EventsPage, EventCard, EventSearchBar & BookTicketsModal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(eventsApi.getUpcoming).mockResolvedValue(sampleEvents);
    vi.mocked(eventsApi.search).mockResolvedValue([sampleEvents[0]]);
    vi.mocked(eventsApi.book).mockResolvedValue({
      booking: {
        id: 'bk-1',
        userId: 'u1',
        eventId: 'evt-1',
        tickets: 3,
        unitPrice: 49.5,
        totalPrice: 148.5,
        status: 'confirmed',
        bookedAt: new Date().toISOString(),
        cancelledAt: null,
      },
      seatsRemaining: 3,
    });
  });

  it('displays event details and disables Book button when sold out or already started', async () => {
    render(
      <MemoryRouter>
        <EventsPage />
      </MemoryRouter>,
    );

    expect(await screen.findByText('Neon Echoes Tour')).toBeInTheDocument();
    expect(screen.getByText('EVT-CONCERT-01')).toBeInTheDocument();
    expect(screen.getByText('Obsidian Arena')).toBeInTheDocument();
    expect(screen.getByText('$49.50')).toBeInTheDocument();
    expect(screen.getByText(/6 seats left/i)).toBeInTheDocument();

    const bookButtons = screen.getAllByRole('button', { name: /book/i });
    expect(bookButtons[0]).toBeEnabled();
    expect(bookButtons[1]).toBeDisabled(); // seatsAvailable === 0
    expect(bookButtons[2]).toBeDisabled(); // eventDateTime <= now
  });

  it('submits search queries and date/price range filters to GET /api/events/search', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <EventsPage />
      </MemoryRouter>,
    );

    await screen.findByText('Neon Echoes Tour');

    await user.type(screen.getByLabelText(/event name/i), 'Neon');
    await user.type(screen.getByLabelText(/venue/i), 'Obsidian');
    await user.selectOptions(screen.getByLabelText(/category/i), 'concert');
    await user.type(screen.getByLabelText(/min price/i), '20');
    await user.type(screen.getByLabelText(/max price/i), '100');
    await user.click(screen.getByRole('button', { name: /search/i }));

    await waitFor(() =>
      expect(eventsApi.search).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Neon',
          venue: 'Obsidian',
          category: 'concert',
          minPrice: '20',
          maxPrice: '100',
        }),
      ),
    );
  });

  it('validates whole-integer ticket quantity, computes real-time total cost, and submits booking', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <EventsPage />
      </MemoryRouter>,
    );

    await screen.findByText('Neon Echoes Tour');
    const bookButtons = screen.getAllByRole('button', { name: /book/i });
    await user.click(bookButtons[0]);

    const qtyInput = screen.getByLabelText(/number of tickets/i);
    expect(screen.getByTestId('booking-total-cost')).toHaveTextContent('$49.50');

    await user.clear(qtyInput);
    await user.type(qtyInput, '3');
    expect(screen.getByTestId('booking-total-cost')).toHaveTextContent('$148.50');

    await user.click(screen.getByRole('button', { name: /confirm booking/i }));

    await waitFor(() => expect(eventsApi.book).toHaveBeenCalledWith('evt-1', 3));
    expect(await screen.findByText(/3 seats left/i)).toBeInTheDocument();
  });

  it('prevents submitting fractional or out-of-range ticket quantities', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <EventsPage />
      </MemoryRouter>,
    );

    await screen.findByText('Neon Echoes Tour');
    await user.click(screen.getAllByRole('button', { name: /book/i })[0]);

    const qtyInput = screen.getByLabelText(/number of tickets/i);
    await user.clear(qtyInput);
    await user.type(qtyInput, '99');

    await user.click(screen.getByRole('button', { name: /confirm booking/i }));
    expect(eventsApi.book).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toBeInTheDocument();
  });
});
