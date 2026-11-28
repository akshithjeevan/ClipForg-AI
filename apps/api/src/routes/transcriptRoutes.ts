import { Router } from 'express';
import { TranscriptController } from '../controllers/transcriptController';
import { authenticateToken } from '../middleware/auth';

const router = Router();

router.use(authenticateToken);

router.get('/video/:videoId', TranscriptController.getByVideo);
router.patch('/:id', TranscriptController.update);

export const transcriptRoutes = router;

