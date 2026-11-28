import { Router } from 'express';
import { VideoController, uploadMiddleware } from '../controllers/videoController';
import { authenticateToken } from '../middleware/auth';

const router = Router();

router.use(authenticateToken);

router.post('/upload/:projectId', uploadMiddleware.single('video'), VideoController.uploadVideo);
router.post('/import/:projectId', VideoController.importUrl);
router.post('/import', VideoController.importUrl);
router.get('/:id', VideoController.getById);

export const videoRoutes = router;

