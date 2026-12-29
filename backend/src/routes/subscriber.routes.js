import { Router } from 'express';
import { ROLES } from '../config/constants.js';
import {
  createSubscriber,
  deleteSubscriber,
  getSubscriberById,
  listSubscribers,
  updateSubscriber,
} from '../controllers/subscriber.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  createSubscriberSchema,
  listSubscribersSchema,
  subscriberIdSchema,
  updateSubscriberSchema,
} from '../validators/subscriber.validator.js';

const router = Router();

router.use(authenticate, authorize(ROLES.ADMIN));

router.get('/', validate(listSubscribersSchema), listSubscribers);
router.get('/:id', validate(subscriberIdSchema), getSubscriberById);
router.post('/', validate(createSubscriberSchema), createSubscriber);
router.patch('/:id', validate(updateSubscriberSchema), updateSubscriber);
router.delete('/:id', validate(subscriberIdSchema), deleteSubscriber);

export default router;
