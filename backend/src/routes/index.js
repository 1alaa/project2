import { Router } from 'express';
import { checkConnection } from '../config/db.js';
import authRoutes from './auth.routes.js';
import adminRoutes from './admin.routes.js';
import subscriberRoutes from './subscriber.routes.js';
import subscriptionRoutes from './subscription.routes.js';
import billRoutes from './bill.routes.js';
import tariffRoutes from './tariff.routes.js';
import meRoutes from './me.routes.js';
import pricingSettingsRoutes from './pricingSettings.routes.js';

const router = Router();

router.get('/health', async (_req, res) => {
  try {
    const db = await checkConnection();
    res.status(200).json({
      status: 'ok',
      database: 'connected',
      timestamp: db.server_time,
    });
  } catch (err) {
    res.status(503).json({
      status: 'degraded',
      database: 'disconnected',
      error: err.message,
    });
  }
});

router.use('/auth', authRoutes);
router.use('/admin', adminRoutes);
router.use('/subscribers', subscriberRoutes);
router.use('/subscriptions', subscriptionRoutes);
router.use('/tariffs', tariffRoutes);
router.use('/bills', billRoutes);
router.use('/me', meRoutes);
router.use('/pricing-settings', pricingSettingsRoutes);

export default router;
