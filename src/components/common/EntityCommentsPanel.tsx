import React, { useEffect, useState } from 'react';
import {
  addDoc,
  collection,
  onSnapshot,
  orderBy,
  query,
  where,
} from 'firebase/firestore';
import { MessageSquare, Send, Loader2 } from 'lucide-react';
import { getFirebaseDb } from '../../core/services/firebaseClient';
import { useErp } from '../../core/storage/erpStore';

export type EntityCommentType =
  | 'opportunity'
  | 'contact'
  | 'contract'
  | 'project'
  | 'project_change_order'
  | string;

export interface EntityComment {
  id: string;
  entityType: EntityCommentType;
  entityId: string;
  authorId: string;
  authorName: string;
  authorRole: string;
  text: string;
  createdAt: string;
}

interface EntityCommentsPanelProps {
  entityType: EntityCommentType;
  entityId: string;
  title?: string;
}

export const EntityCommentsPanel: React.FC<EntityCommentsPanelProps> = ({
  entityType,
  entityId,
  title = 'Comentarios y Bitácora Contextual',
}) => {
  const { currentUser, notify } = useErp();
  const [comments, setComments] = useState<EntityComment[]>([]);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    const db = getFirebaseDb();
    if (!db || !entityType || !entityId) {
      setLoading(false);
      return;
    }

    setLoading(true);
    const q = query(
      collection(db, 'entity_comments'),
      where('entityType', '==', entityType),
      where('entityId', '==', entityId),
      orderBy('createdAt', 'asc')
    );

    const unsub = onSnapshot(
      q,
      (snap) => {
        const items: EntityComment[] = snap.docs.map((d) => {
          const data = d.data() as Omit<EntityComment, 'id'>;
          return { id: d.id, ...data };
        });
        setComments(items);
        setLoading(false);
      },
      (err) => {
        console.warn('[EntityCommentsPanel] Error escuchando entity_comments:', err);
        setLoading(false);
      }
    );

    return () => unsub();
  }, [entityType, entityId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed || sending) return;

    const db = getFirebaseDb();
    if (!db) {
      notify('urgent', 'Sin conexión', 'Base de datos no disponible para guardar comentarios.');
      return;
    }

    setSending(true);
    try {
      await addDoc(collection(db, 'entity_comments'), {
        entityType,
        entityId,
        authorId: currentUser.id,
        authorName: currentUser.name,
        authorRole: currentUser.roleLabel || currentUser.role,
        text: trimmed,
        createdAt: new Date().toISOString(),
      });
      setDraft('');
    } catch (err: any) {
      notify('urgent', 'Error de Comentario', `No se pudo publicar el comentario: ${err?.message || 'Error desconocido'}`);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-4 w-4 text-[#00668F]" />
          <h3 className="text-sm font-bold text-slate-900">{title}</h3>
        </div>
        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
          {comments.length} {comments.length === 1 ? 'nota' : 'notas'}
        </span>
      </div>

      <div className="max-h-72 space-y-2.5 overflow-y-auto pr-1">
        {loading ? (
          <div className="flex items-center justify-center py-6 text-xs text-slate-500">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Cargando comentarios...
          </div>
        ) : comments.length === 0 ? (
          <p className="rounded-lg border border-dashed border-slate-200 py-5 text-center text-xs text-slate-500">
            Sin comentarios registrados para este registro.
          </p>
        ) : (
          comments.map((c) => (
            <div key={c.id} className="rounded-lg border border-slate-100 bg-slate-50 px-3 py-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-800">{c.authorName}</span>
                <span className="text-[11px] text-slate-500">
                  {new Date(c.createdAt).toLocaleString('es-CO')}
                </span>
              </div>
              <p className="mt-1 whitespace-pre-wrap text-xs text-slate-700">{c.text}</p>
            </div>
          ))
        )}
      </div>

      <form onSubmit={handleSubmit} className="mt-3 flex gap-2">
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Escribir comentario contextual..."
          className="flex-1 rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-[#00668F] focus:outline-none"
        />
        <button
          type="submit"
          disabled={!draft.trim() || sending}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B1E38] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#00668F] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {sending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
          Enviar
        </button>
      </form>
    </div>
  );
};
