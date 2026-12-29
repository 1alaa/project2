import { Router } from 'express';
import { ROLES } from '../config/constants.js';
import {
  createSubscription,
  deleteSubscription,
  listSubscriptions,
  updateSubscription,
} from '../controllers/subscription.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  createSubscriptionSchema,
  listSubscriptionsSchema,
  subscriptionIdSchema,
  updateSubscriptionSchema,
} from '../validators/subscription.validator.js';

const router = Router();

router.use(authenticate, authorize(ROLES.ADMIN));

router.get('/', validate(listSubscriptionsSchema), listSubscriptions);
router.post('/', validate(createSubscriptionSchema), createSubscription);
router.patch('/:id', validate(updateSubscriptionSchema), updateSubscription);
router.delete('/:id', validate(subscriptionIdSchema), deleteSubscription);

export default router;
