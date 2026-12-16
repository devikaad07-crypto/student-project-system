import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Download, Trash2, Upload } from 'lucide-react';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { useAuth } from '../../context/AuthContext';
import { apiRequest } from '../../services/api';
import type { DocumentItem, Project } from '../../types';
import { formatDate, formatFileSize } from '../../utils/format';
import { ConfirmDialog } from '../../components/ConfirmDialog';

export default function DocumentsPage() {
  const { user } = useAuth();
  const [projects, setProjects] = useState<Project[]>([]);
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [filterProjectId, setFilterProjectId] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Upload form
  const [uploadProjectId, setUploadProjectId] = useState('');
  const [docTitle, setDocTitle] = useState('');
  const [docDescription, setDocDescription] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  // Delete confirmation
  const [docToDelete, setDocToDelete] = useState<DocumentItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    try {
      setError(null);
      const [projRes, docsRes] = await Promise.all([
        apiRequest<{ projects: Project[] }>('/api/projects'),
        apiRequest<{ documents: DocumentItem[] }>('/api/documents'),
      ]);
      setProjects(projRes.projects);
      setDocuments(docsRes.documents);
      if (projRes.projects.length > 0 && !uploadProjectId) {
        setUploadProjectId(projRes.projects[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load documents');
    } finally {
      setLoading(false);
    }
  }, [uploadProjectId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleUpload = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedFile || !uploadProjectId) {
      setError('Select a project and choose a file to upload.');
      return;
    }

    setUploading(true);
    setError(null);
    setNotice(null);

    try {
      const formData = new FormData();
      formData.append('project_id', uploadProjectId);
      formData.append('title', docTitle.trim());
      formData.append('description', docDescription.trim());
      formData.append('file', selectedFile);

      await apiRequest('/api/documents', {
        method: 'POST',
        body: formData,
      });

      setDocTitle('');
      setDocDescription('');
      setSelectedFile(null);
      setNotice('Document uploaded to private Supabase Storage.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const handleDownload = async (doc: DocumentItem) => {
    try {
      const res = await apiRequest<{ url: string; file_name: string }>(
        `/api/documents/${doc.id}/download`
      );
      const link = document.createElement('a');
      link.href = res.url;
      link.download = res.file_name;
      link.rel = 'noopener noreferrer';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to download document');
    }
  };

  const handleDelete = async () => {
    if (!docToDelete) return;
    setDeleting(true);
    try {
      await apiRequest(`/api/documents/${docToDelete.id}`, { method: 'DELETE' });
      setDocToDelete(null);
      setNotice('Document removed.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete document');
    } finally {
      setDeleting(false);
    }
  };

  const visibleDocs =
    filterProjectId === 'all'
      ? documents
      : documents.filter((d) => d.project_id === filterProjectId);

  return (
    <DashboardLayout
      title="Project Documents"
      subtitle="Upload reports, presentations, and diagrams to scoped Supabase Storage."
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

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Upload Form */}
        <section className="rounded-md border border-[#E5E5E1] bg-white p-6 lg:col-span-4">
          <h2 className="text-base font-semibold text-[#242424]">Upload Deliverable</h2>
          <p className="mt-1 text-xs text-[#777777]">
            Accepted formats: PDF, DOC, DOCX, PPT, PPTX, PNG, JPG, WEBP (max 10 MB).
          </p>

          {projects.length === 0 ? (
            <p className="mt-4 text-sm text-[#777777]">
              Create or join a project before uploading documents.
            </p>
          ) : (
            <form onSubmit={handleUpload} className="mt-4 space-y-4">
              <div>
                <label className="block text-sm font-medium text-[#242424]">Project</label>
                <select
                  required
                  value={uploadProjectId}
                  onChange={(e) => setUploadProjectId(e.target.value)}
                  className="mt-1.5 w-full rounded-md border border-[#E5E5E1] bg-white px-3 py-2 text-sm focus:border-[#526B5B] focus:outline-none"
                >
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-[#242424]">Document Title</label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={docTitle}
                  onChange={(e) => setDocTitle(e.target.value)}
                  placeholder="Phase 1 Architecture Report"
                  className="mt-1.5 w-full rounded-md border border-[#E5E5E1] px-3 py-2 text-sm focus:border-[#526B5B] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-[#242424]">
                  Description (Optional)
                </label>
                <textarea
                  rows={2}
                  value={docDescription}
                  onChange={(e) => setDocDescription(e.target.value)}
                  placeholder="Summary of changes or milestone contents"
                  className="mt-1.5 w-full rounded-md border border-[#E5E5E1] px-3 py-2 text-sm focus:border-[#526B5B] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-[#242424]">Select File</label>
                <input
                  type="file"
                  required
                  accept=".pdf,.doc,.docx,.ppt,.pptx,.png,.jpg,.jpeg,.webp"
                  onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
                  className="mt-1.5 block w-full text-xs text-[#777777] file:mr-3 file:rounded-md file:border file:border-[#E5E5E1] file:bg-[#F8F8F6] file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-[#242424] hover:file:bg-[#F1F1EE]"
                />
              </div>

              <button
                type="submit"
                disabled={uploading}
                className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-[#526B5B] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#42584A] disabled:opacity-60"
              >
                <Upload className="h-4 w-4" aria-hidden="true" />
                <span>{uploading ? 'Uploading...' : 'Upload File'}</span>
              </button>
            </form>
          )}
        </section>

        {/* Uploaded Documents Table */}
        <section className="rounded-md border border-[#E5E5E1] bg-white p-6 lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E5E1] pb-3">
            <h2 className="text-base font-semibold text-[#242424]">Repository Files</h2>
            <select
              aria-label="Filter documents by project"
              value={filterProjectId}
              onChange={(e) => setFilterProjectId(e.target.value)}
              className="rounded-md border border-[#E5E5E1] bg-white px-3 py-1.5 text-xs focus:border-[#526B5B] focus:outline-none"
            >
              <option value="all">All Projects</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
          </div>

          {loading ? (
            <div className="mt-4 space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-12 animate-pulse rounded bg-[#F1F1EE]" />
              ))}
            </div>
          ) : visibleDocs.length === 0 ? (
            <p className="mt-6 text-sm text-[#777777]">
              No documents uploaded yet for this selection.
            </p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-[#E5E5E1] text-xs font-medium text-[#777777]">
                    <th className="pb-2.5 pr-4">Document</th>
                    <th className="pb-2.5 pr-4">Project</th>
                    <th className="pb-2.5 pr-4">Size</th>
                    <th className="pb-2.5 pr-4">Uploaded</th>
                    <th className="pb-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E5E1]">
                  {visibleDocs.map((doc) => {
                    const canDelete =
                      user?.role === 'admin' || doc.uploaded_by === user?.id;
                    return (
                      <tr key={doc.id} className="hover:bg-[#F8F8F6]">
                        <td className="py-3 pr-4">
                          <p className="font-medium text-[#242424]">{doc.title}</p>
                          <p className="text-xs text-[#777777]">
                            {doc.file_name}
                            {doc.description ? ` · ${doc.description}` : ''}
                          </p>
                        </td>
                        <td className="py-3 pr-4 text-xs text-[#777777]">
                          {doc.project?.title ?? 'Project'}
                        </td>
                        <td className="py-3 pr-4 font-mono text-xs text-[#777777] tabular-nums">
                          {formatFileSize(doc.file_size)}
                        </td>
                        <td className="py-3 pr-4 text-xs text-[#777777]">
                          <span>{formatDate(doc.created_at)}</span>
                          <span className="block text-[11px]">
                            by {doc.uploader?.full_name ?? 'Member'}
                          </span>
                        </td>
                        <td className="py-3 text-right">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleDownload(doc)}
                              className="inline-flex items-center gap-1 rounded border border-[#E5E5E1] bg-white px-2.5 py-1 text-xs font-medium text-[#242424] hover:bg-[#F8F8F6]"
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
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      <ConfirmDialog
        open={Boolean(docToDelete)}
        title="Delete Document"
        message={`Remove "${docToDelete?.title ?? ''}" (${docToDelete?.file_name ?? ''}) from Supabase Storage?`}
        confirmLabel="Delete File"
        destructive
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDocToDelete(null)}
      />
    </DashboardLayout>
  );
}
