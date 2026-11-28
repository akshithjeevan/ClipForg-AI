import { Router, Response } from 'express';
import { AuthenticatedRequest, authenticateToken } from '../middleware/auth';
import { InstagramService } from '../services/instagramService';

const router = Router();
router.use(authenticateToken);

router.get('/status', async (_req: AuthenticatedRequest, res: Response) => {
  try {
    const status = await InstagramService.getStatus();
    res.json({ success: true, data: status });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

router.post('/config', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const status = await InstagramService.updateConfig(req.body || {});
    res.json({ success: true, data: status });
  } catch (error: any) {
    res.status(400).json({ success: false, error: error.message });
  }
});

export const instagramRoutes = router;

