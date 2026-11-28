import { Router } from 'express';
import { AdminController } from '../controllers/adminController';
import { authenticateToken } from '../middleware/auth';
import { authorizeRole } from '../middleware/authorizeRole';

const router = Router();

router.use(authenticateToken);
router.use(authorizeRole(['admin']));

router.get('/stats', AdminController.getStats);
router.get('/users', AdminController.listUsers);
router.patch('/users/:id/credits', AdminController.updateCredits);

export const adminRoutes = router;

