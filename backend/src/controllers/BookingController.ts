import { Request, Response } from 'express';
import { IBookingService } from '../services/interfaces/IBookingService';

export class BookingController {
  constructor(private readonly bookingService: IBookingService) {}

  book = async (req: Request, res: Response): Promise<void> => {
    const result = await this.bookingService.bookTickets(
      req.user!.id,
      String(req.params.id),
      req.body.tickets,
    );
    res.status(201).json(result);
  };

  getMyBookings = async (req: Request, res: Response): Promise<void> => {
    const bookings = await this.bookingService.getUserBookings(req.user!.id);
    res.status(200).json({ bookings });
  };

  cancel = async (req: Request, res: Response): Promise<void> => {
    const result = await this.bookingService.cancelBooking(
      req.user!.id,
      String(req.params.id),
    );
    res.status(200).json(result);
  };
}
