import React from 'react';
import { Server, ShieldAlert } from 'lucide-react';
import { useSike } from '../../state/SikeContext';
import { ModalShell } from '../common/UI';

export const ServerInspectorModal: React.FC = () => {
  const { selectedServerId, setSelectedServerId, socialServers } = useSike();
  const server = socialServers.find((s) => s.id === selectedServerId);

  if (!server) return null;

  return (
    <ModalShell
      open={Boolean(server)}
      onClose={() => setSelectedServerId(null)}
      title={`${server.name} Server Station`}
      subtitle={`${server.rackLabel} · Social Media Server Room`}
      maxWidth="max-w-md"
    >
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between p-3 rounded-md border border-outline-variant bg-surface-container-low">
          <div className="flex items-center gap-2.5">
            <div
              className="w-9 h-9 rounded-md flex items-center justify-center border border-outline-variant"
              style={{ backgroundColor: `${server.accentHex}1f` }}
            >
              <Server className="w-4 h-4" style={{ color: server.accentHex }} />
            </div>
            <div>
              <p className="font-headline text-sm font-semibold text-on-surface">{server.name}</p>
              <p className="text-xs text-on-surface-variant">{server.handlePlaceholder}</p>
            </div>
          </div>
          <span className="px-2 py-0.5 rounded border border-outline-variant bg-surface-container-high text-xs text-on-surface-variant whitespace-nowrap">
            {server.connectionStatus}
          </span>
        </div>

        <div className="p-3 rounded-md border border-warning/30 bg-warning-container/25 flex items-start gap-2.5 text-xs text-on-warning-container">
          <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-warning" />
          <p>{server.demoModeNote}</p>
        </div>

        <div>
          <h4 className="text-xs font-semibold text-on-surface mb-2">
            Planned Capabilities (Future Phase)
          </h4>
          <ul className="flex flex-col gap-1.5 text-xs text-on-surface-variant">
            {server.capabilities.map((cap) => (
              <li
                key={cap}
                className="px-3 py-1.5 rounded bg-surface-container-low border border-outline-variant"
              >
                {cap}
              </li>
            ))}
          </ul>
        </div>

        <div className="flex justify-end pt-2 border-t border-outline-variant">
          <button
            type="button"
            onClick={() => setSelectedServerId(null)}
            className="px-4 py-2 rounded-md bg-primary text-on-primary text-xs font-medium hover:bg-primary/90"
          >
            Close
          </button>
        </div>
      </div>
    </ModalShell>
  );
};
