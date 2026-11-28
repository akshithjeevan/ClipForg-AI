import { Router } from 'express';
import { BillingController } from '../controllers/billingController';
import { authenticateToken } from '../middleware/auth';

const router = Router();

router.get('/status', authenticateToken, BillingController.getStatus);
router.post('/checkout', authenticateToken, BillingController.checkout);
router.post('/webhook', BillingController.webhook);

export const billingRoutes = router;

