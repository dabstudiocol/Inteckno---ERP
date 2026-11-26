import React from 'react';
import { ExternalLink, MessageSquare } from 'lucide-react';
import { EntityCommentsPanel } from '../../components/common/EntityCommentsPanel';

export const ConversacionesModule: React.FC = () => {
  return (
    <div className="mx-auto max-w-4xl space-y-6 p-4 md:p-6">
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:flex-row sm:items-center">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#0B1E38] text-white">
            <MessageSquare className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Comunicación Corporativa en Microsoft Teams
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              La mensajería en tiempo real, llamadas y salas de equipo de Inteckno S.A.S. operan directamente sobre Microsoft Teams. Las bitácoras contextuales permanecen dentro de cada proyecto u orden.
            </p>
          </div>
        </div>
        <a
          href="https://teams.microsoft.com/"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-[#00668F] px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-[#0B1E38]"
        >
          Abrir Microsoft Teams
          <ExternalLink className="h-4 w-4" />
        </a>
      </div>

      <EntityCommentsPanel
        entityType="general"
        entityId="tablero-corporativo"
        title="Notas y Avisos Contextuales de Equipo"
      />
    </div>
  );
};
