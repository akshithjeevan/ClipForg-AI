import { Router } from 'express';
import { ClipController } from '../controllers/clipController';
import { authenticateToken } from '../middleware/auth';

const router = Router();

router.use(authenticateToken);

router.get('/project/:projectId', ClipController.getByProject);
router.get('/:id', ClipController.getById);
router.patch('/:id', ClipController.update);
router.post('/:id/render', ClipController.render);
router.post('/:id/publish/instagram', ClipController.publishInstagram);
router.delete('/:id', ClipController.delete);

export const clipRoutes = router;

