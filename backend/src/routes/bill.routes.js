import { Router } from 'express';
import { ROLES } from '../config/constants.js';
import {
  createBill,
  deleteBill,
  generateMonthlyBills,
  getBillById,
  getMeterSheet,
  listBills,
  submitMeterReadings,
  updateBillStatus,
} from '../controllers/bill.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  billIdSchema,
  createBillSchema,
  generateMonthlyBillsSchema,
  listBillsSchema,
  meterSheetQuerySchema,
  submitMeterReadingsSchema,
  updateBillStatusSchema,
} from '../validators/bill.validator.js';

const router = Router();

router.use(authenticate, authorize(ROLES.ADMIN));

router.get('/', validate(listBillsSchema), listBills);
router.post('/generate-monthly', validate(generateMonthlyBillsSchema), generateMonthlyBills);
router.get('/meter-sheet', validate(meterSheetQuerySchema), getMeterSheet);
router.post('/meter-readings', validate(submitMeterReadingsSchema), submitMeterReadings);
router.get('/:id', validate(billIdSchema), getBillById);
router.post('/', validate(createBillSchema), createBill);
router.patch('/:id/status', validate(updateBillStatusSchema), updateBillStatus);
router.delete('/:id', validate(billIdSchema), deleteBill);

export default router;
