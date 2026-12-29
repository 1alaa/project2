import { Router } from 'express';
import { ROLES } from '../config/constants.js';
import { deleteTariff, listTariffs, upsertTariff } from '../controllers/tariff.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { listTariffsSchema, tariffIdSchema, upsertTariffSchema } from '../validators/tariff.validator.js';

const router = Router();

router.use(authenticate, authorize(ROLES.ADMIN));

router.get('/', validate(listTariffsSchema), listTariffs);
router.put('/:month', validate(upsertTariffSchema), upsertTariff);
router.delete('/:id', validate(tariffIdSchema), deleteTariff);

export default router;
