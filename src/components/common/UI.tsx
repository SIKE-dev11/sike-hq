import React from 'react';
import { X } from 'lucide-react';
import { EmployeeAvatarConfig, EmployeeStatus, TaskStatus, ApprovalStatus } from '../../types/sike';

export const StatusLabel: React.FC<{
  status: EmployeeStatus | TaskStatus | ApprovalStatus | string;
}> = ({ status }) => {
  let colorClass = 'text-on-surface-variant bg-surface-container-high border-outline-variant';
  if (
    status.startsWith('Working') ||
    status === 'Available' ||
    status.startsWith('Completed') ||
    status.startsWith('Approved')
  ) {
    colorClass = 'text-on-success-container bg-success-container/80 border-success/30';
  } else if (status.startsWith('Reviewing') || status.startsWith('In Review')) {
    colorClass = 'text-on-primary-container bg-primary-container/80 border-primary/30';
  } else if (
    status.startsWith('Waiting') ||
    status === 'Idle' ||
    status.startsWith('Pending') ||
    status.startsWith('Changes requested')
  ) {
    colorClass = 'text-on-warning-container bg-warning-container/80 border-warning/30';
  } else if (status.startsWith('Blocked') || status.startsWith('Rejected')) {
    colorClass = 'text-on-error-container bg-error-container/80 border-error/30';
  }
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded border text-[11px] font-medium whitespace-nowrap shrink-0 ${colorClass}`}
    >
      {status}
    </span>
  );
};

export const EmployeeAvatar: React.FC<{
  avatar: EmployeeAvatarConfig;
  code?: string;
  size?: 'sm' | 'md' | 'lg';
}> = ({ avatar, code, size = 'md' }) => {
  const dim =
    size === 'sm' ? 'w-7 h-7 text-[11px]' : size === 'lg' ? 'w-12 h-12 text-base' : 'w-9 h-9 text-xs';
  return (
    <div
      className={`${dim} rounded-md border border-outline-variant flex items-center justify-center font-headline font-semibold shrink-0 select-none`}
      style={{
        backgroundColor: `${avatar.shirt}24`,
        color: '#F1F0F6',
        borderColor: `${avatar.shirt}66`,
      }}
      aria-label={code ? `Employee ${code}` : avatar.initials}
    >
      {avatar.initials}
    </div>
  );
};

export const EmptyState: React.FC<{
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ title, description, action }) => (
  <div className="py-10 px-4 text-center flex flex-col items-center justify-center gap-2 border border-dashed border-white/[0.12] rounded-xl glass-inset">
    <p className="font-headline text-sm font-semibold text-on-surface">{title}</p>
    <p className="text-xs text-on-surface-variant max-w-sm">{description}</p>
    {action && <div className="mt-2">{action}</div>}
  </div>
);

export const ModalShell: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  maxWidth?: string;
  children: React.ReactNode;
}> = ({ open, onClose, title, subtitle, maxWidth = 'max-w-lg', children }) => {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-jet-black/70 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`w-full ${maxWidth} max-h-[90vh] flex flex-col glass-popover border rounded-xl overflow-hidden`}
      >
        <div className="px-5 py-3.5 border-b border-white/[0.08] flex items-start justify-between gap-3 shrink-0 glass-header">
          <div className="min-w-0">
            <h3 className="font-headline text-[16px] font-semibold text-on-surface truncate">
              {title}
            </h3>
            {subtitle && (
              <p className="text-xs text-on-surface-variant mt-0.5 truncate">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={`Close ${title}`}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-on-surface-variant hover:text-on-surface hover:bg-white/[0.07] shrink-0 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
};

export const DemoNoticeBanner: React.FC<{ text?: string }> = ({
  text = 'Demonstration data only — frontend preview. No AI models, databases, or external accounts are connected.',
}) => (
  <div className="px-3.5 py-2.5 rounded-lg border glass-inset text-xs text-on-surface-variant">
    {text}
  </div>
);
