import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  Pencil,
  Plus,
  Send,
  Trash2,
  Upload,
} from 'lucide-react';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';
import type {
  DocumentItem,
  FeedbackItem,
  Project,
  TaskItem,
  TaskPriority,
  TaskStatus,
} from '../types';
import { formatDate, formatFileSize } from '../utils/format';
import { PriorityText, ProjectStatusText } from '../components/StatusText';
import { ConfirmDialog } from '../components/ConfirmDialog';

const KANBAN_COLUMNS: Array<{ key: TaskStatus; label: string }> = [
  { key: 'todo', label: 'To Do' },
  { key: 'in_progress', label: 'In Progress' },
  { key: 'completed', label: 'Completed' },
];

export default function ProjectDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [project, setProject] = useState<Project | null>(null);
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [feedbackList, setFeedbackList] = useState<FeedbackItem[]>([]);
  const [activeTab, setActiveTab] = useState<'tasks' | 'documents' | 'feedback'>('tasks');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Task Modal
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskItem | null>(null);
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDesc, setTaskDesc] = useState('');
  const [taskAssignee, setTaskAssignee] = useState('');
  const [taskDue, setTaskDue] = useState('');
  const [taskPriority, setTaskPriority] = useState<TaskPriority>('medium');
  const [taskStatus, setTaskStatus] = useState<TaskStatus>('todo');
  const [savingTask, setSavingTask] = useState(false);
  const [taskToDelete, setTaskToDelete] = useState<TaskItem | null>(null);

  // Document Upload
  const [docTitle, setDocTitle] = useState('');
  const [docDesc, setDocDesc] = useState('');
  const [docFile, setDocFile] = useState<File | null>(null);
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [docToDelete, setDocToDelete] = useState<DocumentItem | null>(null);

  // Faculty Feedback & Review
  const [feedbackComment, setFeedbackComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  // Project submission for review (student)
  const [submittingForReview, setSubmittingForReview] = useState(false);

  // Delete project confirmation
  const [deleteProjectOpen, setDeleteProjectOpen] = useState(false);
  const [deletingItem, setDeletingItem] = useState(false);

  const loadProject = useCallback(async () => {
    if (!id) return;
    try {
      setError(null);
      const res = await apiRequest<{
        project: Project;
        tasks: TaskItem[];
        documents: DocumentItem[];
        feedback: FeedbackItem[];
      }>(`/api/projects/${id}`);
      setProject(res.project);
      setTasks(res.tasks);
      setDocuments(res.documents);
      setFeedbackList(res.feedback);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load project workspace');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadProject();
  }, [loadProject]);

  const isStudentOrAdmin = user?.role === 'student' || user?.role === 'admin';
  const isFacultyOrAdmin = user?.role === 'faculty' || user?.role === 'admin';

  const openTaskModal = (task?: TaskItem) => {
    if (task) {
      setEditingTask(task);
      setTaskTitle(task.title);
      setTaskDesc(task.description || '');
      setTaskAssignee(task.assigned_to || '');
      setTaskDue(task.due_date ? task.due_date.slice(0, 10) : '');
      setTaskPriority(task.priority);
      setTaskStatus(task.status);
    } else {
      setEditingTask(null);
      setTaskTitle('');
      setTaskDesc('');
      setTaskAssignee('');
      setTaskDue('');
      setTaskPriority('medium');
      setTaskStatus('todo');
    }
    setTaskModalOpen(true);
  };

  const handleSaveTask = async (e: FormEvent) => {
    e.preventDefault();
    if (!id) return;
    setSavingTask(true);
    setError(null);
    try {
      const payload = {
        project_id: id,
        title: taskTitle.trim(),
        description: taskDesc.trim(),
        assigned_to: taskAssignee || null,
        due_date: taskDue || null,
        priority: taskPriority,
        status: taskStatus,
      };
      if (editingTask) {
        await apiRequest(`/api/tasks/${editingTask.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
      } else {
        await apiRequest('/api/tasks', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }
      setTaskModalOpen(false);
      await loadProject();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save task');
    } finally {
      setSavingTask(false);
    }
  };

  const handleTaskStatusChange = async (taskId: string, status: TaskStatus) => {
    try {
      await apiRequest(`/api/tasks/${taskId}`, {
        method: 'PUT',
        body: JSON.stringify({ status }),
      });
      await loadProject();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update task status');
    }
  };

  const handleDeleteTask = async () => {
    if (!taskToDelete) return;
    setDeletingItem(true);
    try {
      await apiRequest(`/api/tasks/${taskToDelete.id}`, { method: 'DELETE' });
      setTaskToDelete(null);
      await loadProject();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete task');
    } finally {
      setDeletingItem(false);
    }
  };

  const handleUploadDoc = async (e: FormEvent) => {
    e.preventDefault();
    if (!id || !docFile) return;
    setUploadingDoc(true);
    setError(null);
    setNotice(null);
    try {
      const formData = new FormData();
      formData.append('project_id', id);
      formData.append('title', docTitle.trim());
      formData.append('description', docDesc.trim());
      formData.append('file', docFile);

      await apiRequest('/api/documents', {
        method: 'POST',
        body: formData,
      });

      setDocTitle('');
      setDocDesc('');
      setDocFile(null);
      setNotice('Document uploaded successfully.');
      await loadProject();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to upload document');
    } finally {
      setUploadingDoc(false);
    }
  };

  const handleDownloadDoc = async (doc: DocumentItem) => {
    try {
      const res = await apiRequest<{ url: string; file_name: string }>(
        `/api/documents/${doc.id}/download`
      );
      const a = document.createElement('a');
      a.href = res.url;
      a.download = res.file_name;
      a.rel = 'noopener noreferrer';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to download document');
    }
  };

  const handleDeleteDoc = async () => {
    if (!docToDelete) return;
    setDeletingItem(true);
    try {
      await apiRequest(`/api/documents/${docToDelete.id}`, { method: 'DELETE' });
      setDocToDelete(null);
      await loadProject();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete document');
    } finally {
      setDeletingItem(false);
    }
  };

  const handlePostFeedback = async (e: FormEvent) => {
    e.preventDefault();
    if (!id || !feedbackComment.trim()) return;
    setSubmittingReview(true);
    setError(null);
    setNotice(null);
    try {
      await apiRequest('/api/faculty/feedback', {
        method: 'POST',
        body: JSON.stringify({
          project_id: id,
          comment: feedbackComment.trim(),
        }),
      });
      setFeedbackComment('');
      setNotice('Feedback posted and team notified.');
      await loadProject();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to post feedback');
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleReviewDecision = async (decision: 'approved' | 'modifications_requested') => {
    if (!id) return;
    if (feedbackComment.trim().length < 3) {
      setError('Please enter a review comment before approving or requesting modifications.');
      return;
    }
    setSubmittingReview(true);
    setError(null);
    setNotice(null);
    try {
      await apiRequest(`/api/faculty/projects/${id}/review`, {
        method: 'PUT',
        body: JSON.stringify({
          decision,
          comment: feedbackComment.trim(),
        }),
      });
      setFeedbackComment('');
      setNotice(
        decision === 'approved'
          ? 'Project marked as Approved.'
          : 'Modifications requested from student team.'
      );
      await loadProject();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit review');
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleSubmitForReview = async () => {
    if (!id) return;
    setSubmittingForReview(true);
    setError(null);
    setNotice(null);
    try {
      await apiRequest(`/api/projects/${id}`, {
        method: 'PUT',
        body: JSON.stringify({ status: 'under_review' }),
      });
      setNotice('Project submitted for faculty review.');
      await loadProject();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit project');
    } finally {
      setSubmittingForReview(false);
    }
  };

  const handleDeleteProject = async () => {
    if (!id) return;
    setDeletingItem(true);
    try {
      await apiRequest(`/api/projects/${id}`, { method: 'DELETE' });
      navigate(user?.role === 'admin' ? '/admin/projects' : '/student/projects');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete project');
      setDeletingItem(false);
    }
  };

  const backLink =
    user?.role === 'admin'
      ? '/admin/projects'
      : user?.role === 'faculty'
        ? '/faculty/projects'
        : '/student/projects';

  return (
    <DashboardLayout
      title={project?.title ?? 'Project Workspace'}
      subtitle={project ? `${project.category} · ${project.team?.name ?? 'Team'}` : undefined}
      actions={
        <div className="flex items-center gap-2">
          <Link
            to={backLink}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E5E1] bg-white px-3 py-2 text-xs font-medium text-[#242424] hover:bg-[#F8F8F6]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back</span>
          </Link>
          {project &&
            user?.role === 'student' &&
            project.status !== 'approved' &&
            project.status !== 'under_review' && (
              <button
                type="button"
                onClick={handleSubmitForReview}
                disabled={submittingForReview}
                className="rounded-md bg-[#526B5B] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#42584A] whitespace-nowrap disabled:opacity-60"
              >
                {submittingForReview ? 'Submitting...' : 'Submit for Review'}
              </button>
            )}
          {project && (user?.role === 'admin' || project.created_by === user?.id) && (
            <button
              type="button"
              onClick={() => setDeleteProjectOpen(true)}
              className="rounded-md border border-[#B42318]/30 bg-white px-3 py-2 text-xs font-medium text-[#B42318] hover:bg-[#B42318]/5"
            >
              Delete
            </button>
          )}
        </div>
      }
    >
      {error && (
        <div className="mb-6 rounded-md border border-[#B42318]/25 bg-[#B42318]/5 p-4 text-sm text-[#B42318]">
          {error}
        </div>
      )}
      {notice && (
        <div className="mb-6 rounded-md border border-[#526B5B]/30 bg-[#526B5B]/5 p-4 text-sm text-[#526B5B]">
          {notice}
        </div>
      )}

      {loading ? (
        <div className="h-56 animate-pulse rounded-md border border-[#E5E5E1] bg-white" />
      ) : !project ? (
        <div className="rounded-md border border-[#E5E5E1] bg-white p-8 text-center text-sm text-[#777777]">
          Project record unavailable.
        </div>
      ) : (
        <>
          {/* Project Overview & Automatic Progress */}
          <section className="grid gap-6 lg:grid-cols-12">
            <div className="rounded-md border border-[#E5E5E1] bg-white p-6 lg:col-span-8">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E5E1] pb-3">
                <ProjectStatusText status={project.status} />
                <span className="font-mono text-xs text-[#777777] tabular-nums">
                  {formatDate(project.start_date)} → {formatDate(project.deadline)}
                </span>
              </div>

              <p className="mt-4 text-sm leading-relaxed text-[#242424]">
                {project.description}
              </p>

              <div className="mt-6 grid gap-4 border-t border-[#E5E5E1] pt-4 sm:grid-cols-2">
                <div>
                  <p className="text-xs font-medium text-[#777777]">Faculty Guide</p>
                  <p className="mt-1 text-sm font-medium text-[#242424]">
                    {project.faculty?.full_name ?? 'Awaiting Admin Assignment'}
                  </p>
                  {project.faculty && (
                    <p className="text-xs text-[#777777]">{project.faculty.department}</p>
                  )}
                </div>

                <div>
                  <p className="text-xs font-medium text-[#777777]">
                    Team Roster ({project.team?.name ?? 'Team'})
                  </p>
                  <ul className="mt-1 space-y-1 text-xs text-[#242424]">
                    {(project.team_members ?? []).map((member) => (
                      <li key={member.id}>
                        {member.profiles?.full_name ?? 'Member'}{' '}
                        <span className="text-[#777777]">
                          ({member.profiles?.institutional_id ?? ''}) · {member.role_in_team}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>

            {/* Automatic Progress Calculation Card */}
            <div className="rounded-md border border-[#E5E5E1] bg-white p-6 lg:col-span-4">
              <h2 className="text-sm font-semibold text-[#242424]">Project Progress</h2>
              <p className="mt-1 text-xs text-[#777777]">
                Calculated automatically from completed tasks.
              </p>

              <div className="mt-5">
                <div className="flex items-baseline justify-between">
                  <span className="font-mono text-3xl font-semibold text-[#242424] tabular-nums">
                    {project.progress_percentage}%
                  </span>
                  <span className="font-mono text-xs text-[#777777] tabular-nums">
                    {project.completed_tasks} / {project.total_tasks} tasks
                  </span>
                </div>
                <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#F1F1EE]">
                  <div
                    className="h-full bg-[#526B5B]"
                    style={{ width: `${project.progress_percentage}%` }}
                  />
                </div>
              </div>

              <div className="mt-6 space-y-2 border-t border-[#E5E5E1] pt-4 text-xs">
                <div className="flex justify-between">
                  <span className="text-[#777777]">Completed Tasks</span>
                  <span className="font-mono font-medium text-[#526B5B] tabular-nums">
                    {project.completed_tasks}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#777777]">In Progress</span>
                  <span className="font-mono font-medium text-[#242424] tabular-nums">
                    {project.in_progress_tasks}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#777777]">To Do (Pending)</span>
                  <span className="font-mono font-medium text-[#242424] tabular-nums">
                    {project.todo_tasks}
                  </span>
                </div>
              </div>
            </div>
          </section>

          {/* Workspace Tabs */}
          <div className="mt-8 flex items-center gap-1 border-b border-[#E5E5E1]">
            <button
              type="button"
              onClick={() => setActiveTab('tasks')}
              className={`border-b-2 px-4 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                activeTab === 'tasks'
                  ? 'border-[#526B5B] text-[#242424]'
                  : 'border-transparent text-[#777777] hover:text-[#242424]'
              }`}
            >
              Tasks ({tasks.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('documents')}
              className={`border-b-2 px-4 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                activeTab === 'documents'
                  ? 'border-[#526B5B] text-[#242424]'
                  : 'border-transparent text-[#777777] hover:text-[#242424]'
              }`}
            >
              Documents ({documents.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('feedback')}
              className={`border-b-2 px-4 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                activeTab === 'feedback'
                  ? 'border-[#526B5B] text-[#242424]'
                  : 'border-transparent text-[#777777] hover:text-[#242424]'
              }`}
            >
              Faculty Feedback ({feedbackList.length})
            </button>
          </div>

          {/* Tab 1: Kanban Tasks */}
          {activeTab === 'tasks' && (
            <section className="mt-6">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-base font-semibold text-[#242424]">Task Board</h2>
                {isStudentOrAdmin && (
                  <button
                    type="button"
                    onClick={() => openTaskModal()}
                    className="inline-flex items-center gap-1.5 rounded-md bg-[#526B5B] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#42584A]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add Task</span>
                  </button>
                )}
              </div>

              <div className="grid gap-6 lg:grid-cols-3">
                {KANBAN_COLUMNS.map((col) => {
                  const colTasks = tasks.filter((t) => t.status === col.key);
                  return (
                    <div
                      key={col.key}
                      className="rounded-md border border-[#E5E5E1] bg-[#F1F1EE]/60 p-4"
                    >
                      <div className="flex items-center justify-between border-b border-[#E5E5E1] pb-2.5">
                        <span className="text-sm font-semibold text-[#242424]">{col.label}</span>
                        <span className="font-mono text-xs text-[#777777] tabular-nums">
                          {colTasks.length}
                        </span>
                      </div>

                      <div className="mt-3 space-y-3">
                        {colTasks.length === 0 ? (
                          <p className="py-5 text-center text-xs text-[#777777]">No tasks</p>
                        ) : (
                          colTasks.map((task) => (
                            <div
                              key={task.id}
                              className="rounded-md border border-[#E5E5E1] bg-white p-3.5"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <p className="text-sm font-medium text-[#242424]">{task.title}</p>
                                {isStudentOrAdmin && (
                                  <div className="flex shrink-0 gap-1">
                                    <button
                                      type="button"
                                      onClick={() => openTaskModal(task)}
                                      className="rounded p-1 text-[#777777] hover:bg-[#F8F8F6] hover:text-[#242424]"
                                      aria-label={`Edit ${task.title}`}
                                    >
                                      <Pencil className="h-3.5 w-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setTaskToDelete(task)}
                                      className="rounded p-1 text-[#777777] hover:bg-[#F8F8F6] hover:text-[#B42318]"
                                      aria-label={`Delete ${task.title}`}
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  </div>
                                )}
                              </div>
                              {task.description && (
                                <p className="mt-1 text-xs text-[#777777]">{task.description}</p>
                              )}
                              <div className="mt-2.5 flex items-center justify-between text-xs text-[#777777]">
                                <PriorityText priority={task.priority} />
                                {task.due_date && (
                                  <span className="font-mono tabular-nums">
                                    {formatDate(task.due_date)}
                                  </span>
                                )}
                              </div>
                              <div className="mt-2.5 flex items-center justify-between border-t border-[#E5E5E1] pt-2.5 text-xs">
                                <span className="truncate text-[#777777]">
                                  {task.assignee?.full_name ?? 'Unassigned'}
                                </span>
                                {isStudentOrAdmin && (
                                  <select
                                    aria-label={`Change status of ${task.title}`}
                                    value={task.status}
                                    onChange={(e) =>
                                      handleTaskStatusChange(task.id, e.target.value as TaskStatus)
                                    }
                                    className="rounded border border-[#E5E5E1] bg-[#F8F8F6] px-2 py-1 text-xs"
                                  >
                                    <option value="todo">To Do</option>
                                    <option value="in_progress">In Progress</option>
                                    <option value="completed">Completed</option>
                                  </select>
                                )}
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Tab 2: Documents */}
          {activeTab === 'documents' && (
            <section className="mt-6 grid gap-6 lg:grid-cols-12">
              {isStudentOrAdmin && (
                <div className="rounded-md border border-[#E5E5E1] bg-white p-6 lg:col-span-4">
                  <h3 className="text-sm font-semibold text-[#242424]">Upload Document</h3>
                  <p className="mt-1 text-xs text-[#777777]">
                    PDF, DOC, DOCX, PPT, PPTX, PNG, JPG, WEBP (max 10 MB).
                  </p>
                  <form onSubmit={handleUploadDoc} className="mt-4 space-y-3">
                    <div>
                      <label className="block text-xs font-medium text-[#242424]">Title</label>
                      <input
                        type="text"
                        required
                        minLength={2}
                        value={docTitle}
                        onChange={(e) => setDocTitle(e.target.value)}
                        placeholder="Final Synopsis PDF"
                        className="mt-1 w-full rounded-md border border-[#E5E5E1] px-3 py-2 text-sm focus:border-[#526B5B] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#242424]">
                        Description
                      </label>
                      <textarea
                        rows={2}
                        value={docDesc}
                        onChange={(e) => setDocDesc(e.target.value)}
                        className="mt-1 w-full rounded-md border border-[#E5E5E1] px-3 py-2 text-sm focus:border-[#526B5B] focus:outline-none"
                      />
                    </div>
                    <div>
                      <input
                        type="file"
                        required
                        accept=".pdf,.doc,.docx,.ppt,.pptx,.png,.jpg,.jpeg,.webp"
                        onChange={(e) => setDocFile(e.target.files?.[0] ?? null)}
                        className="block w-full text-xs text-[#777777] file:mr-3 file:rounded-md file:border file:border-[#E5E5E1] file:bg-[#F8F8F6] file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-[#242424]"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={uploadingDoc}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-[#526B5B] px-4 py-2 text-sm font-medium text-white hover:bg-[#42584A] disabled:opacity-60"
                    >
                      <Upload className="h-4 w-4" />
                      <span>{uploadingDoc ? 'Uploading...' : 'Upload'}</span>
                    </button>
                  </form>
                </div>
              )}

              <div
                className={`rounded-md border border-[#E5E5E1] bg-white p-6 ${
                  isStudentOrAdmin ? 'lg:col-span-8' : 'lg:col-span-12'
                }`}
              >
                <h3 className="border-b border-[#E5E5E1] pb-3 text-sm font-semibold text-[#242424]">
                  Uploaded Files
                </h3>
                {documents.length === 0 ? (
                  <p className="mt-4 text-sm text-[#777777]">No documents uploaded yet.</p>
                ) : (
                  <div className="mt-4 divide-y divide-[#E5E5E1]">
                    {documents.map((doc) => {
                      const canDelete =
                        user?.role === 'admin' || doc.uploaded_by === user?.id;
                      return (
                        <div
                          key={doc.id}
                          className="flex flex-wrap items-center justify-between gap-4 py-3"
                        >
                          <div>
                            <p className="text-sm font-medium text-[#242424]">{doc.title}</p>
                            <p className="text-xs text-[#777777]">
                              {doc.file_name} · {formatFileSize(doc.file_size)} · Uploaded{' '}
                              {formatDate(doc.created_at)} by {doc.uploader?.full_name ?? 'Member'}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleDownloadDoc(doc)}
                              className="inline-flex items-center gap-1.5 rounded border border-[#E5E5E1] px-3 py-1.5 text-xs font-medium text-[#242424] hover:bg-[#F8F8F6]"
                            >
                              <Download className="h-3.5 w-3.5" />
                              <span>Download</span>
                            </button>
                            {canDelete && (
                              <button
                                type="button"
                                onClick={() => setDocToDelete(doc)}
                                className="rounded p-1.5 text-[#777777] hover:bg-[#F8F8F6] hover:text-[#B42318]"
                                aria-label={`Delete ${doc.title}`}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </section>
          )}

          {/* Tab 3: Faculty Feedback & Formal Review */}
          {activeTab === 'feedback' && (
            <section className="mt-6 grid gap-6 lg:grid-cols-12">
              {isFacultyOrAdmin && (
                <div className="rounded-md border border-[#E5E5E1] bg-white p-6 lg:col-span-5">
                  <h3 className="text-sm font-semibold text-[#242424]">
                    Faculty Evaluation & Feedback
                  </h3>
                  <p className="mt-1 text-xs text-[#777777]">
                    Record review notes, request modifications, or formally approve this project.
                  </p>

                  <form onSubmit={handlePostFeedback} className="mt-4 space-y-4">
                    <div>
                      <label className="block text-xs font-medium text-[#242424]">
                        Review Comment
                      </label>
                      <textarea
                        required
                        minLength={3}
                        rows={4}
                        value={feedbackComment}
                        onChange={(e) => setFeedbackComment(e.target.value)}
                        placeholder="Provide constructive technical or milestone feedback..."
                        className="mt-1.5 w-full rounded-md border border-[#E5E5E1] px-3 py-2 text-sm focus:border-[#526B5B] focus:outline-none"
                      />
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="submit"
                        disabled={submittingReview}
                        className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E5E1] bg-white px-3.5 py-2 text-xs font-medium text-[#242424] hover:bg-[#F8F8F6] disabled:opacity-60"
                      >
                        <Send className="h-3.5 w-3.5" />
                        <span>Post Comment</span>
                      </button>

                      <button
                        type="button"
                        disabled={submittingReview}
                        onClick={() => handleReviewDecision('modifications_requested')}
                        className="rounded-md border border-[#9A6700]/40 bg-[#9A6700]/5 px-3.5 py-2 text-xs font-medium text-[#9A6700] hover:bg-[#9A6700]/10 disabled:opacity-60"
                      >
                        Request Modifications
                      </button>

                      <button
                        type="button"
                        disabled={submittingReview}
                        onClick={() => handleReviewDecision('approved')}
                        className="inline-flex items-center gap-1.5 rounded-md bg-[#526B5B] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#42584A] disabled:opacity-60"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Approve Project</span>
                      </button>
                    </div>
                  </form>
                </div>
              )}

              <div
                className={`rounded-md border border-[#E5E5E1] bg-white p-6 ${
                  isFacultyOrAdmin ? 'lg:col-span-7' : 'lg:col-span-12'
                }`}
              >
                <h3 className="border-b border-[#E5E5E1] pb-3 text-sm font-semibold text-[#242424]">
                  Feedback History
                </h3>
                {feedbackList.length === 0 ? (
                  <p className="mt-4 text-sm text-[#777777]">
                    No faculty feedback has been recorded for this project yet.
                  </p>
                ) : (
                  <div className="mt-4 divide-y divide-[#E5E5E1]">
                    {feedbackList.map((item) => (
                      <div key={item.id} className="py-4 first:pt-2 last:pb-0">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-[#242424]">
                            {item.faculty?.full_name ?? 'Faculty Guide'}{' '}
                            <span className="font-normal text-[#777777]">
                              · {item.faculty?.department ?? ''}
                            </span>
                          </span>
                          <span className="font-mono text-[#777777] tabular-nums">
                            {item.decision === 'approved'
                              ? 'Approved · '
                              : item.decision === 'modifications_requested'
                                ? 'Modifications Requested · '
                                : ''}
                            {formatDate(item.created_at)}
                          </span>
                        </div>
                        <p className="mt-2 text-sm leading-relaxed text-[#242424]">
                          {item.comment}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>
          )}
        </>
      )}

      {/* Task Modal */}
      {taskModalOpen && project && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-md border border-[#E5E5E1] bg-white p-6">
            <h3 className="text-base font-semibold text-[#242424]">
              {editingTask ? 'Edit Task' : 'Create Project Task'}
            </h3>
            <form onSubmit={handleSaveTask} className="mt-4 space-y-4">
              <div>
                <label className="block text-sm font-medium text-[#242424]">Title</label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={taskTitle}
                  onChange={(e) => setTaskTitle(e.target.value)}
                  className="mt-1.5 w-full rounded-md border border-[#E5E5E1] px-3 py-2 text-sm focus:border-[#526B5B] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[#242424]">Description</label>
                <textarea
                  rows={2}
                  value={taskDesc}
                  onChange={(e) => setTaskDesc(e.target.value)}
                  className="mt-1.5 w-full rounded-md border border-[#E5E5E1] px-3 py-2 text-sm focus:border-[#526B5B] focus:outline-none"
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-sm font-medium text-[#242424]">Assign To</label>
                  <select
                    value={taskAssignee}
                    onChange={(e) => setTaskAssignee(e.target.value)}
                    className="mt-1.5 w-full rounded-md border border-[#E5E5E1] bg-white px-3 py-2 text-sm"
                  >
                    <option value="">Unassigned</option>
                    {(project.team_members ?? []).map((m) => (
                      <option key={m.user_id} value={m.user_id}>
                        {m.profiles?.full_name ?? m.user_id}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#242424]">Due Date</label>
                  <input
                    type="date"
                    value={taskDue}
                    onChange={(e) => setTaskDue(e.target.value)}
                    className="mt-1.5 w-full rounded-md border border-[#E5E5E1] px-3 py-2 text-sm font-mono"
                  />
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-sm font-medium text-[#242424]">Priority</label>
                  <select
                    value={taskPriority}
                    onChange={(e) => setTaskPriority(e.target.value as TaskPriority)}
                    className="mt-1.5 w-full rounded-md border border-[#E5E5E1] bg-white px-3 py-2 text-sm"
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#242424]">Status</label>
                  <select
                    value={taskStatus}
                    onChange={(e) => setTaskStatus(e.target.value as TaskStatus)}
                    className="mt-1.5 w-full rounded-md border border-[#E5E5E1] bg-white px-3 py-2 text-sm"
                  >
                    <option value="todo">To Do</option>
                    <option value="in_progress">In Progress</option>
                    <option value="completed">Completed</option>
                  </select>
                </div>
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setTaskModalOpen(false)}
                  className="rounded-md border border-[#E5E5E1] px-4 py-2 text-sm font-medium text-[#242424]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingTask}
                  className="rounded-md bg-[#526B5B] px-4 py-2 text-sm font-medium text-white hover:bg-[#42584A]"
                >
                  {savingTask ? 'Saving...' : 'Save Task'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(taskToDelete)}
        title="Delete Task"
        message={`Delete "${taskToDelete?.title ?? ''}"?`}
        confirmLabel="Delete"
        destructive
        loading={deletingItem}
        onConfirm={handleDeleteTask}
        onCancel={() => setTaskToDelete(null)}
      />

      <ConfirmDialog
        open={Boolean(docToDelete)}
        title="Delete Document"
        message={`Remove "${docToDelete?.title ?? ''}" from Supabase Storage?`}
        confirmLabel="Delete"
        destructive
        loading={deletingItem}
        onConfirm={handleDeleteDoc}
        onCancel={() => setDocToDelete(null)}
      />

      <ConfirmDialog
        open={deleteProjectOpen}
        title="Delete Project"
        message={`Permanently delete "${project?.title ?? ''}" and all associated tasks and feedback?`}
        confirmLabel="Delete Project"
        destructive
        loading={deletingItem}
        onConfirm={handleDeleteProject}
        onCancel={() => setDeleteProjectOpen(false)}
      />
    </DashboardLayout>
  );
}
