import { Response } from 'express';
import { ProjectService } from '../services/projectService';
import { AuthenticatedRequest } from '../middleware/auth';

export class ProjectController {
  public static async create(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { title, sourceType, description } = req.body;
      if (!title) {
        res.status(400).json({ success: false, error: 'Project title is required' });
        return;
      }

      const project = await ProjectService.createProject(
        req.user!._id.toString(),
        title,
        sourceType || 'upload',
        description || ''
      );

      res.status(201).json({ success: true, data: project });
    } catch (error: any) {
      res.status(400).json({ success: false, error: error.message });
    }
  }

  public static async list(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const projects = await ProjectService.getUserProjects(req.user!._id.toString());
      res.json({ success: true, data: projects });
    } catch (error: any) {
      res.status(500).json({ success: false, error: error.message });
    }
  }

  public static async getById(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const data = await ProjectService.getProjectDetails(
        req.user!._id.toString(),
        req.params.id
      );
      res.json({ success: true, data });
    } catch (error: any) {
      res.status(404).json({ success: false, error: error.message });
    }
  }

  public static async delete(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      await ProjectService.deleteProject(req.user!._id.toString(), req.params.id);
      res.json({ success: true, message: 'Project deleted successfully' });
    } catch (error: any) {
      res.status(404).json({ success: false, error: error.message });
    }
  }
}

