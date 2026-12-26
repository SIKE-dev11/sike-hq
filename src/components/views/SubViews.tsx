import React, { useMemo, useState } from 'react';
import { Search, Send, RotateCcw } from 'lucide-react';
import { useSike } from '../../state/SikeContext';
import { resourceService } from '../../services/sikeServices';
import { DemoSkill } from '../../types/sike';
import { DemoNoticeBanner, EmptyState, ModalShell, StatusLabel } from '../common/UI';

export const CompetitorsView: React.FC = () => {
  const { competitors, updateCompetitorStatus } = useSike();
  const [plat, setPlat] = useState('All');

  const list = competitors.filter((c) => plat === 'All' || c.platform === plat);

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="font-headline text-[22px] font-semibold text-on-surface">
          Competitor Discovery Intelligence Center
        </h1>
        <p className="text-xs text-on-surface-variant mt-0.5">
          Dashboard feature only — no physical Competitor Discovery room exists inside the office.
        </p>
      </div>
      <DemoNoticeBanner text="Candidate channels are fictional sample placeholders. No external scraping or platform API calls are performed." />
      <div className="flex flex-wrap gap-1.5">
        {['All', 'YouTube', 'Instagram', 'TikTok', 'Facebook', 'X'].map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => setPlat(p)}
            className={`px-3 py-1.5 rounded-lg text-xs border font-medium transition ${
              plat === p
                ? 'glass-btn-primary text-on-primary border-primary'
                : 'glass-card-static text-on-surface-variant hover:text-on-surface hover:border-primary/40'
            }`}
          >
            {p}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 items-stretch">
        {list.map((c) => (
          <article key={c.id} className="glass-panel glass-card border rounded-xl p-4 flex flex-col justify-between gap-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="font-headline text-sm font-semibold text-on-surface">{c.name}</h2>
                <p className="font-mono text-xs text-on-surface-variant">{c.handle} · {c.platform} · {c.category}</p>
              </div>
              <span className="font-mono text-xs text-on-surface-variant">{c.sampleFollowers}</span>
            </div>
            <p className="text-xs text-on-surface-variant">{c.notes}</p>
            <div className="flex items-center justify-between pt-2 border-t border-white/[0.08]">
              <span className="text-[11px] text-on-surface-variant">Manual review status</span>
              <select
                aria-label={`Review status for ${c.name}`}
                value={c.reviewStatus}
                onChange={(e) => updateCompetitorStatus(c.id, e.target.value as typeof c.reviewStatus)}
                className="h-8 px-2.5 rounded-lg border glass-inset text-xs text-on-surface"
              >
                <option value="Candidate — demo">Candidate — demo</option>
                <option value="In Review — demo">In Review — demo</option>
                <option value="Watchlist — demo">Watchlist — demo</option>
              </select>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
};

export const TrainingView: React.FC = () => {
  const modules = resourceService.getTraining();
  const { selectEmployee } = useSike();
  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="font-headline text-[22px] font-semibold text-on-surface">Training Center</h1>
        <p className="text-xs text-on-surface-variant mt-0.5">
          Dashboard-based overview (no physical Training Factory room in the office)
        </p>
      </div>
      <DemoNoticeBanner text="Demonstration learning progress and sample training modules only." />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch">
        {modules.map((m) => (
          <div key={m.id} className="glass-panel glass-card border rounded-xl p-5 flex flex-col gap-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="text-[11px] font-mono text-primary">{m.focusArea}</span>
                <h2 className="font-headline text-sm font-semibold text-on-surface mt-0.5">{m.title}</h2>
              </div>
              <StatusLabel status={m.status} />
            </div>
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-on-surface-variant">Sample progress</span>
                <span className="font-mono text-on-surface tabular-nums">{m.progress}%</span>
              </div>
              <div className="w-full h-2 rounded-full glass-progress overflow-hidden">
                <div className="h-full bg-primary rounded-full" style={{ width: `${m.progress}%` }} />
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {m.employeeCodes.map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => selectEmployee(code)}
                  className="px-2 py-0.5 rounded-md border glass-inset font-mono text-[11px] text-on-surface hover:border-primary transition-colors"
                >
                  {code}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export const SkillLibraryView: React.FC = () => {
  const skills = resourceService.getSkills();
  const { selectEmployee } = useSike();
  const [query, setQuery] = useState('');
  const [cat, setCat] = useState<'All' | DemoSkill['category']>('All');

  const categories: ('All' | DemoSkill['category'])[] = [
    'All',
    'Research',
    'Writing',
    'Content planning',
    'Video editing',
    'Quality assurance',
    'Publishing preparation',
    'Software testing',
    'Security',
    'Knowledge management',
  ];

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return skills.filter((s) => {
      if (cat !== 'All' && s.category !== cat) return false;
      if (!q) return true;
      return s.name.toLowerCase().includes(q) || s.description.toLowerCase().includes(q);
    });
  }, [skills, query, cat]);

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="font-headline text-[22px] font-semibold text-on-surface">Skill Library</h1>
        <p className="text-xs text-on-surface-variant mt-0.5">Sample skill definitions using local mock data</p>
      </div>
      <div className="flex flex-wrap gap-2.5 glass-panel border rounded-xl p-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search skills..."
            className="w-full h-9 pl-9 pr-3 rounded-lg border glass-inset text-xs text-on-surface"
          />
        </div>
        <select
          aria-label="Filter skills by category"
          value={cat}
          onChange={(e) => setCat(e.target.value as 'All' | DemoSkill['category'])}
          className="h-9 px-3 rounded-lg border glass-inset text-xs text-on-surface"
        >
          {categories.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
      </div>
      {filtered.length === 0 ? (
        <EmptyState title="No skills found" description="Try another category or keyword." />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 items-stretch">
          {filtered.map((s) => (
            <div key={s.id} className="glass-panel glass-card border rounded-xl p-4 flex flex-col justify-between gap-3">
              <div>
                <span className="font-mono text-[11px] text-primary">{s.category} · {s.level}</span>
                <h2 className="font-headline text-sm font-semibold text-on-surface mt-0.5">{s.name}</h2>
                <p className="text-xs text-on-surface-variant mt-1">{s.description}</p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {s.assignedTo.map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => selectEmployee(code)}
                    className="px-2 py-0.5 rounded-md border glass-inset font-mono text-[11px] text-on-surface hover:border-primary transition-colors"
                  >
                    {code}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export const ResearchHubView: React.FC = () => {
  const items = resourceService.getResearch();
  const { selectEmployee } = useSike();
  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="font-headline text-[22px] font-semibold text-on-surface">Research Hub</h1>
        <p className="text-xs text-on-surface-variant mt-0.5">Sample research notes and review queue — no external API connected</p>
      </div>
      <DemoNoticeBanner />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-stretch">
        {items.map((item) => (
          <article key={item.id} className="glass-panel glass-card border rounded-xl p-5 flex flex-col justify-between gap-2.5">
            <div>
              <span className="font-mono text-[11px] text-primary">{item.stage}</span>
              <h2 className="font-headline text-sm font-semibold text-on-surface mt-0.5">{item.title}</h2>
              <p className="text-xs text-on-surface-variant mt-1">{item.summary}</p>
            </div>
            <div className="pt-2 border-t border-white/[0.08] flex items-center justify-between text-[11px] text-on-surface-variant">
              <button type="button" onClick={() => selectEmployee(item.ownerCode)} className="font-mono text-primary hover:underline">
                {item.ownerCode}
              </button>
              <span className="font-mono">{item.updatedAt}</span>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
};

export const CommunicationView: React.FC = () => {
  const { employees, messages, sendMessage } = useSike();
  const [threadId, setThreadId] = useState<string>('brain');
  const [draft, setDraft] = useState('');

  const threadMessages = messages.filter((m) => m.threadId === threadId);

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim()) return;
    sendMessage(threadId, draft);
    setDraft('');
  };

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="font-headline text-[22px] font-semibold text-on-surface">Communication</h1>
        <p className="text-xs text-on-surface-variant mt-0.5">Simulated owner-to-employee threads (local frontend state only)</p>
      </div>
      <DemoNoticeBanner text="All conversation history and replies are simulated sample messages. No AI models or Telegram bridges are connected." />
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch min-h-[420px]">
        <div className="lg:col-span-4 glass-panel border rounded-xl p-2 flex flex-col gap-1 max-h-[440px] overflow-y-auto">
          <button
            type="button"
            onClick={() => setThreadId('brain')}
            className={`w-full px-3 py-2 rounded-lg text-left text-xs border transition ${
              threadId === 'brain' ? 'glass-nav-active text-on-surface' : 'text-on-surface-variant hover:bg-white/[0.05] border-transparent'
            }`}
          >
            <strong className="block text-on-surface">Central Brain</strong>
            <span>Company-wide command simulation</span>
          </button>
          {employees.map((e) => (
            <button
              key={e.employeeCode}
              type="button"
              onClick={() => setThreadId(e.employeeCode)}
              className={`w-full px-3 py-2 rounded-lg text-left text-xs border transition ${
                threadId === e.employeeCode ? 'glass-nav-active text-on-surface' : 'text-on-surface-variant hover:bg-white/[0.05] border-transparent'
              }`}
            >
              <span className="font-mono text-primary mr-1.5">{e.employeeCode}</span>
              <span className="text-on-surface">{e.role}</span>
            </button>
          ))}
        </div>

        <div className="lg:col-span-8 glass-panel border rounded-xl p-4 flex flex-col justify-between gap-4">
          <div className="flex flex-col gap-2.5 overflow-y-auto max-h-[340px]">
            {threadMessages.length === 0 ? (
              <EmptyState title="No messages in this thread" description="Send a sample message below." />
            ) : (
              threadMessages.map((m) => (
                <div
                  key={m.id}
                  className={`p-3 rounded-lg border text-xs max-w-xl ${
                    m.sender === 'Owner' ? 'bg-primary-container/35 border-primary/40 self-end' : 'glass-inset self-start'
                  }`}
                >
                  <div className="flex items-center justify-between gap-4 text-[11px] text-on-surface-variant mb-1">
                    <span className="font-medium text-on-surface">{m.sender}</span>
                    <span className="font-mono">{m.timestamp}</span>
                  </div>
                  <p className="text-on-surface">{m.text}</p>
                </div>
              ))
            )}
          </div>
          <form onSubmit={handleSend} className="flex gap-2 pt-2 border-t border-white/[0.08]">
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Write a simulated demonstration message..."
              className="flex-1 h-10 px-3 rounded-lg border glass-inset text-sm text-on-surface focus:border-primary"
            />
            <button type="submit" className="h-10 px-4 rounded-lg glass-btn-primary text-on-primary text-xs font-medium inline-flex items-center gap-1.5 hover:brightness-110 transition">
              <Send className="w-3.5 h-3.5" /> Send
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

export const AiToolsView: React.FC = () => (
  <div className="flex flex-col gap-5">
    <div>
      <h1 className="font-headline text-[22px] font-semibold text-on-surface">AI &amp; Tools Manager</h1>
      <p className="text-xs text-on-surface-variant mt-0.5">
        Placeholder management view for future providers and employee tool access (₹0 policy)
      </p>
    </div>
    <DemoNoticeBanner text="No AI providers, OAuth tokens, or API keys are collected, stored, or connected in this frontend prototype." />
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch">
      {[
        { title: 'AI Providers', desc: 'Future free-tier provider registry. Zero active connections.', status: 'Not connected' },
        { title: 'Social Media APIs (5)', desc: 'YouTube, Instagram, TikTok, Facebook, X — all unconnected.', status: 'Not connected' },
        { title: 'Employee Tool Assignments', desc: 'Role-scoped permissions planning for E01–E20.', status: 'Demo mode' },
        { title: 'Resource & Budget Limits', desc: 'Strict ₹0 prototype budget with paid fallbacks disabled.', status: 'Policy set' },
      ].map((card) => (
        <div key={card.title} className="glass-panel glass-card border rounded-xl p-5 flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-headline text-sm font-semibold text-on-surface">{card.title}</h2>
            <span className="px-2 py-0.5 rounded-md border glass-inset text-[11px] text-on-surface-variant">
              {card.status}
            </span>
          </div>
          <p className="text-xs text-on-surface-variant">{card.desc}</p>
        </div>
      ))}
    </div>
  </div>
);

export const SettingsView: React.FC = () => {
  const {
    reducedMotion,
    setReducedMotion,
    compactDensity,
    setCompactDensity,
    sidebarCollapsed,
    setSidebarCollapsed,
    preset,
    applyPreset,
    resetDemoState,
  } = useSike();

  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <div className="flex flex-col gap-5 max-w-2xl">
      <div>
        <h1 className="font-headline text-[22px] font-semibold text-on-surface">Settings</h1>
        <p className="text-xs text-on-surface-variant mt-0.5">
          Frontend appearance and layout preferences only (stored locally in browser)
        </p>
      </div>

      <DemoNoticeBanner text="No account, authentication, password, or backend security settings exist in this frontend prototype." />

      <div className="glass-panel border rounded-xl divide-y divide-white/[0.08]">
        <div className="p-4 flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-on-surface">Reduced Motion</p>
            <p className="text-xs text-on-surface-variant">Disable ambient Central Brain office animations.</p>
          </div>
          <input
            type="checkbox"
            aria-label="Toggle reduced motion"
            checked={reducedMotion}
            onChange={(e) => setReducedMotion(e.target.checked)}
            className="w-5 h-5 rounded border-outline-variant bg-surface-container-low text-primary"
          />
        </div>

        <div className="p-4 flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-on-surface">Compact Panel Density</p>
            <p className="text-xs text-on-surface-variant">Use tighter internal padding across dashboard panels.</p>
          </div>
          <input
            type="checkbox"
            aria-label="Toggle compact panel density"
            checked={compactDensity}
            onChange={(e) => setCompactDensity(e.target.checked)}
            className="w-5 h-5 rounded border-outline-variant bg-surface-container-low text-primary"
          />
        </div>

        <div className="p-4 flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-on-surface">Collapsed Desktop Sidebar</p>
            <p className="text-xs text-on-surface-variant">Keep navigation rail compact on wider screens.</p>
          </div>
          <input
            type="checkbox"
            aria-label="Toggle collapsed sidebar"
            checked={sidebarCollapsed}
            onChange={(e) => setSidebarCollapsed(e.target.checked)}
            className="w-5 h-5 rounded border-outline-variant bg-surface-container-low text-primary"
          />
        </div>

        <div className="p-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-on-surface">Dashboard Preset</p>
            <p className="text-xs text-on-surface-variant">Switch saved panel arrangement preset.</p>
          </div>
          <select
            aria-label="Select dashboard preset"
            value={preset}
            onChange={(e) => applyPreset(e.target.value as typeof preset)}
            className="h-9 px-3 rounded border border-outline-variant bg-surface-container-low text-xs text-on-surface"
          >
            <option value="full">Full Dashboard</option>
            <option value="minimal">Minimal Dashboard</option>
            <option value="immersive">Immersive Office</option>
            <option value="custom" disabled>Custom Layout</option>
          </select>
        </div>

        <div className="p-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-on-surface">Reset Local Demonstration Data</p>
            <p className="text-xs text-on-surface-variant">Restore default tasks, approvals, panel layout, and camera position.</p>
          </div>
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="h-9 px-3.5 rounded-md border border-error/50 bg-error-container/30 text-xs font-medium text-on-error-container inline-flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset Demo Data
          </button>
        </div>
      </div>

      <ModalShell
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        title="Confirm Demo Data Reset"
        subtitle="Local browser preferences and sample records will return to defaults."
        maxWidth="max-w-sm"
      >
        <div className="flex flex-col gap-4 text-xs text-on-surface-variant">
          <p>No external data or backend accounts exist. This clears saved panel layouts and local demo edits.</p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setConfirmReset(false)}
              className="px-4 py-2 rounded border border-outline-variant bg-surface-container-high text-on-surface"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                resetDemoState();
                setConfirmReset(false);
              }}
              className="px-4 py-2 rounded bg-error text-on-error font-medium"
            >
              Confirm Reset
            </button>
          </div>
        </div>
      </ModalShell>
    </div>
  );
};
