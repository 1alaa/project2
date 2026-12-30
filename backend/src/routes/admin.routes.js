import { Router } from 'express';
import { ROLES } from '../config/constants.js';
import { getSummary, listNotifications, resetDemoData } from '../controllers/admin.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { adminSummarySchema, listNotificationsSchema } from '../validators/bill.validator.js';

const router = Router();

router.use(authenticate, authorize(ROLES.ADMIN));

router.get('/summary', validate(adminSummarySchema), getSummary);
router.get('/notifications', validate(listNotificationsSchema), listNotifications);
router.post('/reset-demo-data', resetDemoData);

export default router;
