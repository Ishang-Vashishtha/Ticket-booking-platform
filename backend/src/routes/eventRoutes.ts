import { RequestHandler, Router } from 'express';
import { BookingController } from '../controllers/BookingController';
import { EventController } from '../controllers/EventController';
import { asyncHandler } from '../middlewares/asyncHandler';
import { requireRole } from '../middlewares/requireRole';
import { validateBody, validateQuery } from '../middlewares/validateRequest';
import { validateUuidParam } from '../middlewares/validateUuidParam';
import { addSeatsSchema, bookTicketsSchema } from '../validators/bookingValidators';
import {
  createEventSchema,
  searchEventsQuerySchema,
  updateEventSchema,
} from '../validators/eventValidators';

export function createEventRouter(
  eventController: EventController,
  bookingController: BookingController,
  authMiddleware: RequestHandler,
): Router {
  const router = Router();

  router.use(authMiddleware);

  // Register static /search route before parameterized /:id routes.
  router.get(
    '/search',
    validateQuery(searchEventsQuerySchema),
    asyncHandler(eventController.search),
  );

  router.get('/', asyncHandler(eventController.listUpcoming));

  router.post(
    '/',
    requireRole('admin'),
    validateBody(createEventSchema),
    asyncHandler(eventController.create),
  );

  router.put(
    '/:id',
    requireRole('admin'),
    validateUuidParam('id'),
    validateBody(updateEventSchema),
    asyncHandler(eventController.update),
  );

  router.post(
    '/:id/add-seats',
    requireRole('admin'),
    validateUuidParam('id'),
    validateBody(addSeatsSchema),
    asyncHandler(eventController.addSeats),
  );

  router.post(
    '/:id/book',
    validateUuidParam('id'),
    validateBody(bookTicketsSchema),
    asyncHandler(bookingController.book),
  );

  router.delete(
    '/:id',
    requireRole('admin'),
    validateUuidParam('id'),
    asyncHandler(eventController.delete),
  );

  return router;
}
