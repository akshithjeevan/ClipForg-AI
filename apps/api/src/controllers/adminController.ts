import { Response } from 'express';
import { AuthenticatedRequest } from '../middleware/auth';
import { AdminService } from '../services/adminService';

export class AdminController {
  public static async getStats(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const stats = await AdminService.getSystemStats();
      res.json({ success: true, data: stats });
    } catch (error: any) {
      res.status(500).json({ success: false, error: error.message });
    }
  }

  public static async listUsers(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const page = parseInt(req.query.page as string, 10) || 1;
      const limit = parseInt(req.query.limit as string, 10) || 20;
      const result = await AdminService.listUsers(page, limit);
      res.json({ success: true, data: result });
    } catch (error: any) {
      res.status(500).json({ success: false, error: error.message });
    }
  }

  public static async updateCredits(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { credits } = req.body;
      const user = await AdminService.updateUserCredits(req.params.id, Number(credits));
      res.json({ success: true, data: user });
    } catch (error: any) {
      res.status(400).json({ success: false, error: error.message });
    }
  }
}

