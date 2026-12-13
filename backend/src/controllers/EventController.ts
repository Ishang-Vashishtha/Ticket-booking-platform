import { Request, Response } from 'express';
import { EventSearchCriteria } from '../domain/entities/Event';
import { IEventService } from '../services/interfaces/IEventService';

export class EventController {
  constructor(private readonly eventService: IEventService) {}

  create = async (req: Request, res: Response): Promise<void> => {
    const event = await this.eventService.createEvent({
      ...req.body,
      createdBy: req.user?.id ?? null,
    });
    res.status(201).json({ event });
  };

  listUpcoming = async (_req: Request, res: Response): Promise<void> => {
    const events = await this.eventService.listUpcomingEvents();
    res.status(200).json({ events });
  };

  search = async (req: Request, res: Response): Promise<void> => {
    const criteria = (req.validatedQuery ?? {}) as EventSearchCriteria;
    const events = await this.eventService.searchEvents(criteria);
    res.status(200).json({ events });
  };

  update = async (req: Request, res: Response): Promise<void> => {
    const event = await this.eventService.updateEvent(
      String(req.params.id),
      req.body,
    );
    res.status(200).json({ event });
  };

  addSeats = async (req: Request, res: Response): Promise<void> => {
    const event = await this.eventService.addSeats(
      String(req.params.id),
      req.body.seats,
    );
    res.status(200).json({ event });
  };

  delete = async (req: Request, res: Response): Promise<void> => {
    await this.eventService.deleteEvent(String(req.params.id));
    res.status(204).send();
  };
}
