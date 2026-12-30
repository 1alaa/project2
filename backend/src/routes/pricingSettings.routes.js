import { Router } from 'express';
import { ROLES } from '../config/constants.js';
import {
  getPricingSettings,
  updatePricingSettings,
} from '../controllers/pricingSettings.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { updatePricingSettingsSchema } from '../validators/pricingSettings.validator.js';

const router = Router();

router.get('/', authenticate, getPricingSettings);
router.put('/', authenticate, authorize(ROLES.ADMIN), validate(updatePricingSettingsSchema), updatePricingSettings);

export default router;
