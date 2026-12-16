import { z } from 'zod';
import { AppError } from './errors.ts';

export const uuidSchema = z.string().uuid('Invalid identifier format');

export function parseWithSchema<T>(schema: z.ZodType<T>, payload: unknown): T {
  const result = schema.safeParse(payload);
  if (!result.success) {
    const firstIssue = result.error.issues[0];
    throw new AppError(
      400,
      firstIssue ? `${firstIssue.path.join('.') || 'input'}: ${firstIssue.message}` : 'Validation failed',
      'VALIDATION_ERROR',
      result.error.issues
    );
  }
  return result.data;
}

export const createTeamSchema = z.object({
  name: z.string().trim().min(2, 'Team name must be at least 2 characters').max(120),
});

export const joinTeamSchema = z.object({
  invitation_code: z
    .string()
    .trim()
    .min(6, 'Invitation code is required')
    .max(32)
    .transform((val) => val.toUpperCase()),
});

export const createProjectSchema = z
  .object({
    title: z.string().trim().min(3, 'Project title must be at least 3 characters').max(160),
    description: z.string().trim().min(10, 'Description must be at least 10 characters').max(4000),
    category: z.string().trim().min(2, 'Category is required').max(80),
    team_id: uuidSchema,
    start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Start date must be YYYY-MM-DD'),
    deadline: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Deadline must be YYYY-MM-DD'),
  })
  .refine((data) => data.deadline >= data.start_date, {
    message: 'Deadline cannot be earlier than start date',
    path: ['deadline'],
  });

export const updateProjectSchema = z
  .object({
    title: z.string().trim().min(3).max(160).optional(),
    description: z.string().trim().min(10).max(4000).optional(),
    category: z.string().trim().min(2).max(80).optional(),
    start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    deadline: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    status: z.enum(['planning', 'in_progress', 'under_review', 'completed']).optional(),
  })
  .refine(
    (data) => {
      if (data.start_date && data.deadline) {
        return data.deadline >= data.start_date;
      }
      return true;
    },
    { message: 'Deadline cannot be earlier than start date', path: ['deadline'] }
  );

export const createTaskSchema = z.object({
  project_id: uuidSchema,
  title: z.string().trim().min(2, 'Task title must be at least 2 characters').max(160),
  description: z.string().trim().max(2000).optional().default(''),
  assigned_to: uuidSchema.nullable().optional(),
  due_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Due date must be YYYY-MM-DD')
    .nullable()
    .optional(),
  priority: z.enum(['low', 'medium', 'high']).optional().default('medium'),
  status: z.enum(['todo', 'in_progress', 'completed']).optional().default('todo'),
});

export const updateTaskSchema = z.object({
  title: z.string().trim().min(2).max(160).optional(),
  description: z.string().trim().max(2000).optional(),
  assigned_to: uuidSchema.nullable().optional(),
  due_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  priority: z.enum(['low', 'medium', 'high']).optional(),
  status: z.enum(['todo', 'in_progress', 'completed']).optional(),
});

export const facultyFeedbackSchema = z.object({
  project_id: uuidSchema,
  comment: z.string().trim().min(3, 'Feedback comment must be at least 3 characters').max(3000),
});

export const facultyReviewSchema = z.object({
  decision: z.enum(['approved', 'modifications_requested']),
  comment: z.string().trim().min(3, 'Review comment is required').max(3000),
});

export const assignFacultySchema = z.object({
  faculty_id: uuidSchema.nullable(),
});

export const updateUserStatusSchema = z.object({
  is_active: z.boolean(),
});

export const createAdminUserSchema = z.object({
  full_name: z.string().trim().min(2).max(120),
  email: z.string().trim().email(),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
  role: z.enum(['student', 'faculty', 'admin']),
  institutional_id: z.string().trim().min(2).max(60),
  department: z.string().trim().min(2).max(100),
  semester: z.number().int().min(1).max(12).nullable().optional(),
});

export const updateProfileSchema = z.object({
  full_name: z.string().trim().min(2).max(120).optional(),
  institutional_id: z.string().trim().min(2).max(60).optional(),
  department: z.string().trim().min(2).max(100).optional(),
  semester: z.number().int().min(1).max(12).nullable().optional(),
});
