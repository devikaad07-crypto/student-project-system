import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Plus, Trash2, Pencil } from 'lucide-react';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { apiRequest } from '../../services/api';
import type { Project, TaskItem, TaskPriority, TaskStatus } from '../../types';
import { formatDate } from '../../utils/format';
import { PriorityText } from '../../components/StatusText';
import { ConfirmDialog } from '../../components/ConfirmDialog';

const COLUMNS: Array<{ key: TaskStatus; label: string }> = [
  { key: 'todo', label: 'To Do' },
  { key: 'in_progress', label: 'In Progress' },
  { key: 'completed', label: 'Completed' },
];

export default function TasksPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<string>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Task Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskItem | null>(null);
  const [formProjectId, setFormProjectId] = useState('');
  const [formTitle, setFormTitle] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formAssignee, setFormAssignee] = useState('');
  const [formDueDate, setFormDueDate] = useState('');
  const [formPriority, setFormPriority] = useState<TaskPriority>('medium');
  const [formStatus, setFormStatus] = useState<TaskStatus>('todo');
  const [saving, setSaving] = useState(false);

  // Delete confirmation
  const [taskToDelete, setTaskToDelete] = useState<TaskItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    try {
      setError(null);
      const [projRes, taskRes] = await Promise.all([
        apiRequest<{ projects: Project[] }>('/api/projects'),
        apiRequest<{ tasks: TaskItem[] }>('/api/tasks'),
      ]);
      setProjects(projRes.projects);
      setTasks(taskRes.tasks);
      if (projRes.projects.length > 0 && !formProjectId) {
        setFormProjectId(projRes.projects[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load tasks');
    } finally {
      setLoading(false);
    }
  }, [formProjectId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreateModal = () => {
    if (projects.length === 0) {
      setError('Create or join a project before adding tasks.');
      return;
    }
    const defaultProjId =
      selectedProjectId !== 'all' ? selectedProjectId : projects[0].id;
    setEditingTask(null);
    setFormProjectId(defaultProjId);
    setFormTitle('');
    setFormDescription('');
    setFormAssignee('');
    setFormDueDate('');
    setFormPriority('medium');
    setFormStatus('todo');
    setModalOpen(true);
  };

  const openEditModal = (task: TaskItem) => {
    setEditingTask(task);
    setFormProjectId(task.project_id);
    setFormTitle(task.title);
    setFormDescription(task.description || '');
    setFormAssignee(task.assigned_to || '');
    setFormDueDate(task.due_date ? task.due_date.slice(0, 10) : '');
    setFormPriority(task.priority);
    setFormStatus(task.status);
    setModalOpen(true);
  };

  const handleSaveTask = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const payload = {
        project_id: formProjectId,
        title: formTitle.trim(),
        description: formDescription.trim(),
        assigned_to: formAssignee || null,
        due_date: formDueDate || null,
        priority: formPriority,
        status: formStatus,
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
      setModalOpen(false);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save task');
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (taskId: string, nextStatus: TaskStatus) => {
    try {
      await apiRequest(`/api/tasks/${taskId}`, {
        method: 'PUT',
        body: JSON.stringify({ status: nextStatus }),
      });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update task status');
    }
  };

  const handleDeleteTask = async () => {
    if (!taskToDelete) return;
    setDeleting(true);
    try {
      await apiRequest(`/api/tasks/${taskToDelete.id}`, { method: 'DELETE' });
      setTaskToDelete(null);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete task');
    } finally {
      setDeleting(false);
    }
  };

  const activeFormProject = projects.find((p) => p.id === formProjectId);
  const teamMembers = activeFormProject?.team_members ?? [];

  const filteredTasks =
    selectedProjectId === 'all'
      ? tasks
      : tasks.filter((t) => t.project_id === selectedProjectId);

  return (
    <DashboardLayout
      title="My Tasks"
      subtitle="Kanban task board across your academic projects."
      actions={
        <div className="flex items-center gap-3">
          <select
            aria-label="Filter by project"
            value={selectedProjectId}
            onChange={(e) => setSelectedProjectId(e.target.value)}
            className="rounded-md border border-[#E5E5E1] bg-white px-3 py-2 text-sm focus:border-[#526B5B] focus:outline-none"
          >
            <option value="all">All Projects</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#526B5B] px-4 py-2 text-sm font-medium text-white hover:bg-[#42584A] whitespace-nowrap"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Add Task</span>
          </button>
        </div>
      }
    >
      {error && (
        <div className="mb-6 rounded-md border border-[#B42318]/25 bg-[#B42318]/5 p-4 text-sm text-[#B42318]">
          {error}
        </div>
      )}

      {/* Kanban 3-Column Board */}
      <div className="grid gap-6 lg:grid-cols-3">
        {COLUMNS.map((col) => {
          const colTasks = filteredTasks.filter((t) => t.status === col.key);
          return (
            <section
              key={col.key}
              className="flex flex-col rounded-md border border-[#E5E5E1] bg-[#F1F1EE]/60 p-4"
            >
              <div className="flex items-center justify-between border-b border-[#E5E5E1] pb-3">
                <h2 className="text-sm font-semibold text-[#242424]">{col.label}</h2>
                <span className="font-mono text-xs text-[#777777] tabular-nums">
                  {colTasks.length}
                </span>
              </div>

              <div className="mt-4 space-y-3">
                {loading ? (
                  <div className="h-24 animate-pulse rounded border border-[#E5E5E1] bg-white" />
                ) : colTasks.length === 0 ? (
                  <p className="py-6 text-center text-xs text-[#777777]">
                    No tasks in {col.label}.
                  </p>
                ) : (
                  colTasks.map((task) => (
                    <div
                      key={task.id}
                      className="rounded-md border border-[#E5E5E1] bg-white p-4"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-semibold text-[#242424]">{task.title}</p>
                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(task)}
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
                      </div>

                      {task.description && (
                        <p className="mt-1.5 text-xs leading-relaxed text-[#777777]">
                          {task.description}
                        </p>
                      )}

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#777777]">
                        <PriorityText priority={task.priority} />
                        {task.due_date && (
                          <span className="font-mono tabular-nums">
                            Due {formatDate(task.due_date)}
                          </span>
                        )}
                      </div>

                      <div className="mt-3 flex items-center justify-between border-t border-[#E5E5E1] pt-3 text-xs">
                        <span className="truncate text-[#777777]">
                          {task.assignee?.full_name ?? 'Unassigned'}
                          {task.project?.title ? ` · ${task.project.title}` : ''}
                        </span>
                        <select
                          aria-label={`Status for ${task.title}`}
                          value={task.status}
                          onChange={(e) =>
                            handleStatusChange(task.id, e.target.value as TaskStatus)
                          }
                          className="ml-2 rounded border border-[#E5E5E1] bg-[#F8F8F6] px-2 py-1 text-xs text-[#242424] focus:border-[#526B5B] focus:outline-none"
                        >
                          <option value="todo">To Do</option>
                          <option value="in_progress">In Progress</option>
                          <option value="completed">Completed</option>
                        </select>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </section>
          );
        })}
      </div>

      {/* Create/Edit Task Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-md border border-[#E5E5E1] bg-white p-6">
            <h3 className="text-base font-semibold text-[#242424]">
              {editingTask ? 'Edit Task' : 'Create Task'}
            </h3>
            <form onSubmit={handleSaveTask} className="mt-4 space-y-4">
              {!editingTask && (
                <div>
                  <label className="block text-sm font-medium text-[#242424]">Project</label>
                  <select
                    required
                    value={formProjectId}
                    onChange={(e) => {
                      setFormProjectId(e.target.value);
                      setFormAssignee('');
                    }}
                    className="mt-1.5 w-full rounded-md border border-[#E5E5E1] bg-white px-3 py-2 text-sm focus:border-[#526B5B] focus:outline-none"
                  >
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-[#242424]">Task Title</label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder="Implement database indexing script"
                  className="mt-1.5 w-full rounded-md border border-[#E5E5E1] px-3 py-2 text-sm focus:border-[#526B5B] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-[#242424]">Description</label>
                <textarea
                  rows={2}
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  className="mt-1.5 w-full rounded-md border border-[#E5E5E1] px-3 py-2 text-sm focus:border-[#526B5B] focus:outline-none"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-sm font-medium text-[#242424]">
                    Assign To
                  </label>
                  <select
                    value={formAssignee}
                    onChange={(e) => setFormAssignee(e.target.value)}
                    className="mt-1.5 w-full rounded-md border border-[#E5E5E1] bg-white px-3 py-2 text-sm focus:border-[#526B5B] focus:outline-none"
                  >
                    <option value="">Unassigned</option>
                    {teamMembers.map((m) => (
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
                    value={formDueDate}
                    onChange={(e) => setFormDueDate(e.target.value)}
                    className="mt-1.5 w-full rounded-md border border-[#E5E5E1] px-3 py-2 text-sm font-mono focus:border-[#526B5B] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-sm font-medium text-[#242424]">Priority</label>
                  <select
                    value={formPriority}
                    onChange={(e) => setFormPriority(e.target.value as TaskPriority)}
                    className="mt-1.5 w-full rounded-md border border-[#E5E5E1] bg-white px-3 py-2 text-sm focus:border-[#526B5B] focus:outline-none"
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#242424]">Status</label>
                  <select
                    value={formStatus}
                    onChange={(e) => setFormStatus(e.target.value as TaskStatus)}
                    className="mt-1.5 w-full rounded-md border border-[#E5E5E1] bg-white px-3 py-2 text-sm focus:border-[#526B5B] focus:outline-none"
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
                  onClick={() => setModalOpen(false)}
                  className="rounded-md border border-[#E5E5E1] px-4 py-2 text-sm font-medium text-[#242424] hover:bg-[#F8F8F6]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-md bg-[#526B5B] px-4 py-2 text-sm font-medium text-white hover:bg-[#42584A] disabled:opacity-60"
                >
                  {saving ? 'Saving...' : editingTask ? 'Save Changes' : 'Create Task'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(taskToDelete)}
        title="Delete Task"
        message={`Are you sure you want to delete "${taskToDelete?.title ?? ''}"? This action will also recalculate your project completion percentage.`}
        confirmLabel="Delete Task"
        destructive
        loading={deleting}
        onConfirm={handleDeleteTask}
        onCancel={() => setTaskToDelete(null)}
      />
    </DashboardLayout>
  );
}
