import React, { useMemo, useState } from 'react';
import { LayoutGrid, List, Plus, Search } from 'lucide-react';
import { useSike } from '../../state/SikeContext';
import { DemoTask, TaskPriority, TaskStatus } from '../../types/sike';
import { DemoNoticeBanner, EmptyState, ModalShell } from '../common/UI';

const ALL_STATUSES: TaskStatus[] = [
  'Backlog',
  'Pending',
  'In Progress — demo',
  'In Review — demo',
  'Blocked — demo',
  'Completed — demo',
  'Paused — demo',
];

export const TasksView: React.FC = () => {
  const { employees, tasks, addTask, updateTask, updateTaskStatus, selectEmployee } = useSike();

  const [viewMode, setViewMode] = useState<'list' | 'board'>('list');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | TaskStatus>('All');
  const [assigneeFilter, setAssigneeFilter] = useState<string>('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<DemoTask | null>(null);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [assigneeCode, setAssigneeCode] = useState('E01');
  const [priority, setPriority] = useState<TaskPriority>('Medium');
  const [category, setCategory] = useState('Coordination');
  const [dueDate, setDueDate] = useState('2026-12-30');
  const [approvalRequired, setApprovalRequired] = useState(false);

  const openCreate = () => {
    setEditingTask(null);
    setTitle('');
    setDescription('');
    setAssigneeCode('E01');
    setPriority('Medium');
    setCategory('Coordination');
    setDueDate('2026-12-30');
    setApprovalRequired(false);
    setModalOpen(true);
  };

  const openEdit = (task: DemoTask) => {
    setEditingTask(task);
    setTitle(task.title);
    setDescription(task.description);
    setAssigneeCode(task.assigneeCode);
    setPriority(task.priority);
    setCategory(task.category);
    setDueDate(task.dueDate);
    setApprovalRequired(task.approvalRequired);
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    if (editingTask) {
      updateTask(editingTask.id, {
        title: title.trim(),
        description: description.trim(),
        assigneeCode,
        priority,
        category,
        dueDate,
        approvalRequired,
      });
    } else {
      addTask({
        title,
        description,
        assigneeCode,
        priority,
        category,
        dueDate,
        approvalRequired,
      });
    }
    setModalOpen(false);
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks.filter((t) => {
      if (statusFilter !== 'All' && t.status !== statusFilter) return false;
      if (assigneeFilter !== 'All' && t.assigneeCode !== assigneeFilter) return false;
      if (!q) return true;
      return (
        t.id.toLowerCase().includes(q) ||
        t.title.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q) ||
        t.assigneeCode.toLowerCase().includes(q)
      );
    });
  }, [tasks, search, statusFilter, assigneeFilter]);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-headline text-[22px] font-semibold text-on-surface">Tasks</h1>
          <p className="text-xs text-on-surface-variant mt-0.5 tabular-nums">
            {filtered.length} of {tasks.length} demonstration tasks
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-lg border glass-inset p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`px-2.5 py-1.5 rounded-md text-xs inline-flex items-center gap-1 border ${
                viewMode === 'list' ? 'glass-nav-active text-on-surface' : 'text-on-surface-variant border-transparent'
              }`}
            >
              <List className="w-3.5 h-3.5" /> List
            </button>
            <button
              type="button"
              onClick={() => setViewMode('board')}
              className={`px-2.5 py-1.5 rounded-md text-xs inline-flex items-center gap-1 border ${
                viewMode === 'board' ? 'glass-nav-active text-on-surface' : 'text-on-surface-variant border-transparent'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" /> Board
            </button>
          </div>
          <button
            type="button"
            onClick={openCreate}
            className="h-9 px-3.5 rounded-lg glass-btn-primary text-on-primary text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap hover:brightness-110 transition"
          >
            <Plus className="w-3.5 h-3.5" /> Create demo task
          </button>
        </div>
      </div>

      <DemoNoticeBanner text="Task changes update local frontend demonstration state only. No background jobs run." />

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-2.5 glass-panel border rounded-xl p-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search tasks by ID, title, or employee..."
            className="w-full h-9 pl-9 pr-3 rounded-lg border glass-inset text-xs text-on-surface"
          />
        </div>
        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'All' | TaskStatus)}
          className="h-9 px-3 rounded-lg border glass-inset text-xs text-on-surface"
        >
          <option value="All">All statuses</option>
          {ALL_STATUSES.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
        <select
          aria-label="Filter by employee"
          value={assigneeFilter}
          onChange={(e) => setAssigneeFilter(e.target.value)}
          className="h-9 px-3 rounded-lg border glass-inset text-xs text-on-surface"
        >
          <option value="All">All employees</option>
          {employees.map((e) => (
            <option key={e.employeeCode} value={e.employeeCode}>
              {e.employeeCode} — {e.role}
            </option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No tasks found"
          description="Adjust filters or create a new demonstration task."
          action={
            <button type="button" onClick={openCreate} className="px-4 py-2 rounded-md bg-primary text-on-primary text-xs font-medium">
              Create demo task
            </button>
          }
        />
      ) : viewMode === 'list' ? (
        <div className="overflow-x-auto glass-panel border rounded-xl">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="glass-header border-b text-[11px] text-on-surface-variant">
              <tr>
                <th className="px-3 py-2.5">Task ID</th>
                <th className="px-3 py-2.5">Title</th>
                <th className="px-3 py-2.5">Employee</th>
                <th className="px-3 py-2.5 hidden md:table-cell">Priority</th>
                <th className="px-3 py-2.5">Status</th>
                <th className="px-3 py-2.5 hidden lg:table-cell">Due</th>
                <th className="px-3 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant">
              {filtered.map((t) => {
                const emp = employees.find((e) => e.employeeCode === t.assigneeCode);
                return (
                  <tr key={t.id} className="hover:bg-surface-container-high">
                    <td className="px-3 py-2.5 font-mono text-primary whitespace-nowrap">{t.id}</td>
                    <td className="px-3 py-2.5">
                      <p className="font-medium text-on-surface">{t.title}</p>
                      <p className="text-[11px] text-on-surface-variant truncate max-w-xs">{t.category}{t.approvalRequired ? ' · Approval req.' : ''}</p>
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => selectEmployee(t.assigneeCode)}
                        className="text-on-surface hover:text-primary hover:underline"
                      >
                        {t.assigneeCode} {emp ? `· ${emp.role}` : ''}
                      </button>
                    </td>
                    <td className="px-3 py-2.5 hidden md:table-cell text-on-surface-variant">{t.priority}</td>
                    <td className="px-3 py-2.5">
                      <select
                        aria-label={`Status for ${t.id}`}
                        value={t.status}
                        onChange={(e) => updateTaskStatus(t.id, e.target.value as TaskStatus)}
                        className="h-7 px-2 rounded border border-outline-variant bg-surface-container-low text-[11px] text-on-surface"
                      >
                        {ALL_STATUSES.map((s) => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                    </td>
                    <td className="px-3 py-2.5 hidden lg:table-cell font-mono text-on-surface-variant tabular-nums">{t.dueDate}</td>
                    <td className="px-3 py-2.5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEdit(t)}
                        className="px-2.5 py-1 rounded border border-outline-variant bg-surface-container-low hover:border-primary text-[11px] text-on-surface mr-1"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateTaskStatus(t.id, t.status === 'Paused — demo' ? 'In Progress — demo' : 'Paused — demo')
                        }
                        className="px-2.5 py-1 rounded border border-outline-variant bg-surface-container-low text-[11px] text-on-surface-variant hover:text-on-surface"
                      >
                        {t.status === 'Paused — demo' ? 'Resume' : 'Pause'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 items-stretch">
          {(['Pending', 'In Progress — demo', 'In Review — demo', 'Completed — demo'] as TaskStatus[]).map((col) => {
            const colItems = filtered.filter((t) => t.status === col);
            return (
              <div key={col} className="glass-panel border rounded-xl p-3.5 flex flex-col gap-2.5">
                <div className="flex items-center justify-between pb-1.5 border-b border-white/[0.08]">
                  <span className="text-xs font-semibold text-on-surface">{col}</span>
                  <span className="font-mono text-[11px] text-on-surface-variant tabular-nums">{colItems.length}</span>
                </div>
                {colItems.length === 0 ? (
                  <p className="text-[11px] text-on-surface-variant py-4 text-center">Empty</p>
                ) : (
                  colItems.map((t) => (
                    <div key={t.id} className="p-3 rounded-lg glass-card border flex flex-col gap-1.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] text-primary">{t.id}</span>
                        <span className="text-[11px] text-on-surface-variant">{t.priority}</span>
                      </div>
                      <p className="font-medium text-on-surface">{t.title}</p>
                      <div className="flex items-center justify-between pt-1">
                        <button type="button" onClick={() => selectEmployee(t.assigneeCode)} className="font-mono text-[11px] text-on-surface-variant hover:text-primary">
                          {t.assigneeCode}
                        </button>
                        <button type="button" onClick={() => openEdit(t)} className="text-[11px] text-primary hover:underline">
                          Edit
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Modal */}
      <ModalShell
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingTask ? `Edit Task ${editingTask.id}` : 'Create Demonstration Task'}
        subtitle="Changes are saved locally in frontend demonstration state only."
      >
        <form onSubmit={handleSave} className="flex flex-col gap-3 text-xs">
          <div>
            <label className="block text-on-surface-variant mb-1">Title</label>
            <input
              required
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Review sample script outline"
              className="w-full h-9 px-3 rounded border border-outline-variant bg-surface-container-low text-on-surface"
            />
          </div>
          <div>
            <label className="block text-on-surface-variant mb-1">Description</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Notes and scope..."
              className="w-full p-2.5 rounded border border-outline-variant bg-surface-container-low text-on-surface"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-on-surface-variant mb-1">Assign Employee</label>
              <select
                value={assigneeCode}
                onChange={(e) => setAssigneeCode(e.target.value)}
                className="w-full h-9 px-2.5 rounded border border-outline-variant bg-surface-container-low text-on-surface"
              >
                {employees.map((e) => (
                  <option key={e.employeeCode} value={e.employeeCode}>
                    {e.employeeCode} — {e.role}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-on-surface-variant mb-1">Priority</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
                className="w-full h-9 px-2.5 rounded border border-outline-variant bg-surface-container-low text-on-surface"
              >
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                <option value="High">High</option>
                <option value="Urgent">Urgent</option>
              </select>
            </div>
            <div>
              <label className="block text-on-surface-variant mb-1">Category</label>
              <input
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full h-9 px-3 rounded border border-outline-variant bg-surface-container-low text-on-surface"
              />
            </div>
            <div>
              <label className="block text-on-surface-variant mb-1">Due Date</label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full h-9 px-3 rounded border border-outline-variant bg-surface-container-low text-on-surface"
              />
            </div>
          </div>
          <label className="inline-flex items-center gap-2 text-on-surface-variant cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={approvalRequired}
              onChange={(e) => setApprovalRequired(e.target.checked)}
              className="rounded border-outline-variant bg-surface-container-low text-primary"
            />
            Owner approval required before completion
          </label>
          <div className="flex items-center justify-end gap-2 pt-3 border-t border-outline-variant">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 rounded-md border border-outline-variant bg-surface-container-high text-on-surface"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-md bg-primary text-on-primary font-medium"
            >
              {editingTask ? 'Save changes' : 'Create demo task'}
            </button>
          </div>
        </form>
      </ModalShell>
    </div>
  );
};
