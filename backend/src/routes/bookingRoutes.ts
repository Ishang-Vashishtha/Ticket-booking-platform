import { RequestHandler, Router } from 'express';
import { BookingController } from '../controllers/BookingController';
import { asyncHandler } from '../middlewares/asyncHandler';
import { validateUuidParam } from '../middlewares/validateUuidParam';

export function createBookingRouter(
  bookingController: BookingController,
  authMiddleware: RequestHandler,
): Router {
  const router = Router();

  router.use(authMiddleware);

  router.get('/me', asyncHandler(bookingController.getMyBookings));

  router.post(
    '/:id/cancel',
    validateUuidParam('id'),
    asyncHandler(bookingController.cancel),
  );

  return router;
}
