import crypto from 'crypto';
import path from 'path';
import { Router, type Response } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { getSupabaseAdmin, STORAGE_BUCKET } from '../config/supabase.ts';
import { authenticate } from '../middleware/auth.ts';
import { assertProjectAccess } from '../services/projectService.ts';
import type { AuthenticatedRequest } from '../types/index.ts';
import { AppError } from '../utils/errors.ts';
import { parseWithSchema, uuidSchema } from '../utils/validation.ts';

const router = Router();

const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'image/png',
  'image/jpeg',
  'image/webp',
]);

const ALLOWED_EXTENSIONS = new Set([
  '.pdf',
  '.doc',
  '.docx',
  '.ppt',
  '.pptx',
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10 MB
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!ALLOWED_MIME_TYPES.has(file.mimetype) || !ALLOWED_EXTENSIONS.has(ext)) {
      cb(
        new AppError(
          400,
          'Unsupported file type. Allowed formats: PDF, DOC, DOCX, PPT, PPTX, PNG, JPG, WEBP.',
          'INVALID_FILE_TYPE'
        )
      );
      return;
    }
    cb(null, true);
  },
});

const uploadMetadataSchema = z.object({
  project_id: uuidSchema,
  title: z.string().trim().min(2, 'Document title is required').max(160),
  description: z.string().trim().max(1000).optional().default(''),
});

router.get('/', authenticate, async (req: AuthenticatedRequest, res: Response, next) => {
  try {
    const user = req.user!;
    const supabase = getSupabaseAdmin();
    const projectIdFilter = req.query.project_id
      ? parseWithSchema(uuidSchema, req.query.project_id)
      : null;

    let projectIds: string[] = [];

    if (projectIdFilter) {
      await assertProjectAccess(projectIdFilter, user);
      projectIds = [projectIdFilter];
    } else if (user.role === 'admin') {
      const { data } = await supabase.from('projects').select('id');
      projectIds = (data ?? []).map((p) => p.id);
    } else if (user.role === 'faculty') {
      const { data } = await supabase.from('projects').select('id').eq('faculty_id', user.id);
      projectIds = (data ?? []).map((p) => p.id);
    } else {
      const { data: memberships } = await supabase
        .from('team_members')
        .select('team_id')
        .eq('user_id', user.id);
      const teamIds = (memberships ?? []).map((m) => m.team_id);
      if (teamIds.length > 0) {
        const { data: projects } = await supabase
          .from('projects')
          .select('id')
          .in('team_id', teamIds);
        projectIds = (projects ?? []).map((p) => p.id);
      }
    }

    if (projectIds.length === 0) {
      res.json({ documents: [] });
      return;
    }

    const { data: docs, error } = await supabase
      .from('documents')
      .select('*, uploader:uploaded_by(id, full_name, email), project:project_id(id, title)')
      .in('project_id', projectIds)
      .order('created_at', { ascending: false });

    if (error) {
      throw new AppError(500, error.message, 'DB_ERROR');
    }

    const enrichedDocs = await Promise.all(
      (docs ?? []).map(async (doc) => {
        const { data: signed } = await supabase.storage
          .from(STORAGE_BUCKET)
          .createSignedUrl(doc.file_path, 3600);
        return {
          ...doc,
          download_url: signed?.signedUrl ?? null,
        };
      })
    );

    res.json({ documents: enrichedDocs });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/',
  authenticate,
  upload.single('file'),
  async (req: AuthenticatedRequest, res: Response, next) => {
    try {
      const user = req.user!;
      if (user.role === 'faculty') {
        throw new AppError(403, 'Faculty cannot upload student project documents', 'FORBIDDEN');
      }

      if (!req.file) {
        throw new AppError(400, 'Please attach a file to upload', 'FILE_REQUIRED');
      }

      const body = parseWithSchema(uploadMetadataSchema, req.body);
      await assertProjectAccess(body.project_id, user);

      const safeBaseName = path
        .basename(req.file.originalname)
        .replace(/[^a-zA-Z0-9._-]/g, '_');
      const storagePath = `${body.project_id}/${crypto.randomUUID()}-${safeBaseName}`;

      const supabase = getSupabaseAdmin();
      const { error: uploadError } = await supabase.storage
        .from(STORAGE_BUCKET)
        .upload(storagePath, req.file.buffer, {
          contentType: req.file.mimetype,
          upsert: false,
        });

      if (uploadError) {
        throw new AppError(
          500,
          `Failed to upload file to Supabase Storage: ${uploadError.message}`,
          'STORAGE_UPLOAD_FAILED'
        );
      }

      const { data: doc, error: dbError } = await supabase
        .from('documents')
        .insert({
          project_id: body.project_id,
          uploaded_by: user.id,
          title: body.title,
          description: body.description,
          file_name: req.file.originalname,
          file_path: storagePath,
          file_size: req.file.size,
          mime_type: req.file.mimetype,
        })
        .select('*, uploader:uploaded_by(id, full_name, email), project:project_id(id, title)')
        .single();

      if (dbError || !doc) {
        await supabase.storage.from(STORAGE_BUCKET).remove([storagePath]);
        throw new AppError(400, dbError?.message || 'Failed to save document record', 'DB_ERROR');
      }

      const { data: signed } = await supabase.storage
        .from(STORAGE_BUCKET)
        .createSignedUrl(doc.file_path, 3600);

      res.status(201).json({
        document: {
          ...doc,
          download_url: signed?.signedUrl ?? null,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

router.get('/:id/download', authenticate, async (req: AuthenticatedRequest, res: Response, next) => {
  try {
    const docId = parseWithSchema(uuidSchema, req.params.id);
    const supabase = getSupabaseAdmin();

    const { data: doc, error } = await supabase
      .from('documents')
      .select('*')
      .eq('id', docId)
      .single();

    if (error || !doc) {
      throw new AppError(404, 'Document not found', 'NOT_FOUND');
    }

    await assertProjectAccess(doc.project_id, req.user!);

    const { data: signed, error: signError } = await supabase.storage
      .from(STORAGE_BUCKET)
      .createSignedUrl(doc.file_path, 300, { download: doc.file_name });

    if (signError || !signed?.signedUrl) {
      throw new AppError(500, 'Could not generate download link', 'STORAGE_ERROR');
    }

    res.json({ url: signed.signedUrl, file_name: doc.file_name });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', authenticate, async (req: AuthenticatedRequest, res: Response, next) => {
  try {
    const docId = parseWithSchema(uuidSchema, req.params.id);
    const user = req.user!;
    const supabase = getSupabaseAdmin();

    const { data: doc, error } = await supabase
      .from('documents')
      .select('*')
      .eq('id', docId)
      .single();

    if (error || !doc) {
      throw new AppError(404, 'Document not found', 'NOT_FOUND');
    }

    await assertProjectAccess(doc.project_id, user);

    if (user.role !== 'admin' && doc.uploaded_by !== user.id) {
      throw new AppError(
        403,
        'You can only delete documents you uploaded yourself',
        'FORBIDDEN'
      );
    }

    await supabase.storage.from(STORAGE_BUCKET).remove([doc.file_path]);

    const { error: deleteError } = await supabase.from('documents').delete().eq('id', docId);
    if (deleteError) {
      throw new AppError(400, deleteError.message, 'DELETE_FAILED');
    }

    res.json({ message: 'Document deleted successfully' });
  } catch (err) {
    next(err);
  }
});

export default router;
