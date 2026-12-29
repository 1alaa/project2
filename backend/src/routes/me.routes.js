import { Router } from 'express';
import { ROLES } from '../config/constants.js';
import { getMyBillById, getMyBills, getMySubscription } from '../controllers/me.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { billIdSchema, listMyBillsSchema } from '../validators/bill.validator.js';

const router = Router();

router.use(authenticate, authorize(ROLES.SUBSCRIBER, ROLES.ADMIN));

router.get('/subscription', getMySubscription);
router.get('/bills', validate(listMyBillsSchema), getMyBills);
router.get('/bills/:id', validate(billIdSchema), getMyBillById);

export default router;
