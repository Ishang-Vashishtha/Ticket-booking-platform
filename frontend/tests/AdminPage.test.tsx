import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AdminPage } from '../src/pages/AdminPage';
import { eventsApi } from '../src/api/eventsApi';
import { EventItem } from '../src/types';

vi.mock('../src/api/eventsApi', () => ({
  eventsApi: {
    getUpcoming: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
    addSeats: vi.fn(),
  },
}));

const futureDateIso = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

const initialEvent: EventItem = {
  id: 'evt-admin-1',
  eventCode: 'EVT-ADM-01',
  name: 'Tech Craft Summit',
  venue: 'Convention Center',
  category: 'conference',
  eventDateTime: futureDateIso,
  ticketPrice: 120,
  seatsAvailable: 10,
};

describe('AdminPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(eventsApi.getUpcoming).mockResolvedValue([initialEvent]);
    vi.mocked(eventsApi.create).mockResolvedValue({
      ...initialEvent,
      id: 'evt-admin-2',
      eventCode: 'EVT-NEW-02',
      name: 'New Jazz Gala',
    });
    vi.mocked(eventsApi.update).mockResolvedValue({
      ...initialEvent,
      name: 'Updated Tech Summit',
    });
    vi.mocked(eventsApi.addSeats).mockResolvedValue({
      ...initialEvent,
      seatsAvailable: 35,
    });
    vi.mocked(eventsApi.remove).mockResolvedValue(undefined);
  });

  it('supports creating, updating, adding seats, and deleting events', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <AdminPage />
      </MemoryRouter>,
    );

    expect(await screen.findByText('Tech Craft Summit')).toBeInTheDocument();

    // Create event flow
    await user.click(screen.getByRole('button', { name: /new event/i }));
    await user.type(screen.getByLabelText(/event code/i), 'EVT-NEW-02');
    await user.type(screen.getByLabelText(/event name/i), 'New Jazz Gala');
    await user.type(screen.getByLabelText(/venue/i), 'Blue Room');
    await user.type(screen.getByLabelText(/category/i), 'concert');
    await user.type(screen.getByLabelText(/date & time/i), '2027-06-15T19:30');
    await user.type(screen.getByLabelText(/ticket price/i), '65');
    await user.type(screen.getByLabelText(/seats available/i), '100');
    await user.click(screen.getByRole('button', { name: /create event/i }));

    await waitFor(() => expect(eventsApi.create).toHaveBeenCalledTimes(1));

    // Inline add-seats flow
    const addSeatsInput = screen.getByLabelText(/add seats for evt-adm-01/i);
    await user.clear(addSeatsInput);
    await user.type(addSeatsInput, '25');
    await user.click(screen.getAllByRole('button', { name: /\+ add/i })[0]);

    await waitFor(() =>
      expect(eventsApi.addSeats).toHaveBeenCalledWith('evt-admin-1', 25),
    );

    // Edit event flow
    await user.click(screen.getAllByRole('button', { name: /edit/i })[0]);
    const editNameInput = screen.getByLabelText(/event name/i);
    await user.clear(editNameInput);
    await user.type(editNameInput, 'Updated Tech Summit');
    await user.click(screen.getByRole('button', { name: /save changes/i }));

    await waitFor(() =>
      expect(eventsApi.update).toHaveBeenCalledWith(
        'evt-admin-1',
        expect.objectContaining({ name: 'Updated Tech Summit' }),
      ),
    );

    // Delete event flow
    await user.click(screen.getAllByRole('button', { name: /delete/i })[0]);
    await waitFor(() => expect(eventsApi.remove).toHaveBeenCalledWith('evt-admin-1'));
  });
});
