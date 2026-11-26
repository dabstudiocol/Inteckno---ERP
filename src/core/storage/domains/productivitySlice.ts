import { getStoredTRM } from '../../services/trmService';
import { getProjectTaxRate } from '../../services/taxService';
import { getLaborRates } from '../../services/moduleConfigService';
import { reconcileProjectAnalyticalCosts, applyProjectCostEntry } from '../../services/projectFinancialEngine';
import { calculateStockReceipt, detectPrecisionEquipmentForCalib } from '../../services/procurementOperationsService';
import { checkMetrologyDispatchBlock, calculateRemissionReturn, calculateRestockedProducts } from '../../services/remissionOperationsService';
import { BusinessRulesEngine } from '../../rules/businessRules';
import { domainEventBus } from '../../events/eventBus';
import { playNotificationSound } from '../../../utils/sound';
import {
  syncProductChangeToExcelOnline,
  appendDispatchToExcelSalidas,
  appendReturnToExcelEntradas,
} from '../../services/m365Sync';
import { createSystemBackup } from '../../services/backupService';
import { undoRedoService } from '../../services/undoRedoService';
import {
  GRANULAR_COLLECTIONS,
  deleteGranularDoc,
  getNextAtomicConsecutive,
  upsertGranularDoc,
} from '../../services/granularRepositories';
import {
  syncModuleToCloud,
  syncInventoryToCloud,
  syncUserToCloud,
  deleteUserFromCloud,
  syncChatMessageToCloud,
  deleteChatMessageFromCloud,
  markEntityAsDeletedPermanent,
  unmarkEntityAsDeletedPermanent,
  isEntityDeletedPermanent,
} from '../../services/firestoreSyncService';
import { reportSyncError } from '../../services/syncErrorReporter';
import { saveStateToIdb } from '../idbStorage';

const ERP_BROADCAST_CHANNEL = 'INTECKNO_ERP_SYNC_BUS';
import { INITIAL_JOB_POSITIONS } from '../../config/jobPositionsCatalog';
import type { ErpSliceDeps } from '../erpStoreTypes';
import type {
  User,
  Project,
  WBSTask,
  Partner,
  Product,
  EquipmentTool,
  PurchaseOrder,
  InternalRequisition,
  DailyProgressReport,
  TimesheetEntry,
  ExpenseEntry,
  BillingMilestone,
  ProjectBillingItem,
  Opportunity,
  CRMContact,
  ChatMessage,
  DocumentItem,
  CalendarEvent,
  TodoItem,
  TodoStatus,
  EmployeeRecord,
  PayrollNovelty,
  DispatchRemission,
  RemissionItem,
  ChatGroup,
  SstInspectionRecord,
  InventoryWriteOffRequest,
  JobPosition,
  JobApplicationCandidate,
} from '../../../types';

export function getDirectChatId(userId1: string, userId2: string): string {
  const sorted = [userId1, userId2].sort();
  return `dm-${sorted[0]}--${sorted[1]}`;
}

export function normalizeChannelId(channelId: string): string {
  if (!channelId) return 'general';
  if (channelId.startsWith('dm-')) {
    const raw = channelId.slice(3);
    const parts = raw.includes('--') ? raw.split('--') : raw.split('-');
    if (parts.length === 2) {
      return getDirectChatId(parts[0], parts[1]);
    }
    if (parts.length === 4) {
      return getDirectChatId(`${parts[0]}-${parts[1]}`, `${parts[2]}-${parts[3]}`);
    }
  }
  return channelId;
}

export function isProjectLinkedChatGroup(g: ChatGroup): {
  isProjectChannel: boolean;
  extractedCode?: string;
  extractedName?: string;
} {
  if (!g) return { isProjectChannel: false };
  const descMatch = g.description?.match(/Canal oficial del proyecto\s+(.+?)\s+para bit/i);
  const extractedCode = g.linkedProjectId || (descMatch ? descMatch[1].trim() : undefined);
  const hasCableCarEmoji = Boolean(g.name && (g.name.startsWith('🚠') || g.name.includes('🚠')));
  const extractedName = hasCableCarEmoji ? g.name.replace(/🚠/g, '').trim() : undefined;
  const isProjectChannel = Boolean(
    g.linkedProjectId ||
    g.category === 'proyecto' ||
    descMatch ||
    hasCableCarEmoji
  );
  return { isProjectChannel, extractedCode, extractedName };
}

export function sanitizeAndFilterChatGroups(
  rawGroups: ChatGroup[],
  activeProjects: Project[],
  purgeOrphans = true
): ChatGroup[] {
  if (!Array.isArray(rawGroups)) return [];
  const seenKeys = new Set<string>();
  const orphanIdsToPurge: string[] = [];
  const result: ChatGroup[] = [];

  for (const g of rawGroups) {
    if (!g || !g.id || isEntityDeletedPermanent(g.id)) continue;

    const { isProjectChannel, extractedCode, extractedName } = isProjectLinkedChatGroup(g);

    if (isProjectChannel && purgeOrphans) {
      const matchedProject = (activeProjects || []).find((p) => {
        if (!p || isEntityDeletedPermanent(p.id)) return false;
        if (extractedCode && (p.code === extractedCode || p.id === extractedCode)) return true;
        if (extractedName && p.name && p.name.trim().toLowerCase() === extractedName.toLowerCase()) return true;
        if (p.code && g.description && g.description.includes(p.code)) return true;
        return false;
      });

      if (!matchedProject) {
        orphanIdsToPurge.push(g.id);
        continue;
      }

      g.linkedProjectId = matchedProject.code;
      g.category = 'proyecto';
    }

    const dedupeKey = isProjectChannel
      ? `prj:${(g.linkedProjectId || extractedCode || g.name || '').trim().toLowerCase()}`
      : g.isDirect
      ? `dm:${normalizeChannelId(g.id)}`
      : `grp:${(g.name || '').trim().toLowerCase()}::${(g.description || '').trim().toLowerCase()}`;

    if (seenKeys.has(dedupeKey)) {
      orphanIdsToPurge.push(g.id);
      continue;
    }
    seenKeys.add(dedupeKey);
    result.push(g);
  }

  if (orphanIdsToPurge.length > 0) {
    markEntityAsDeletedPermanent(orphanIdsToPurge);
  }

  return result;
}

export function createProductivityActions(deps: ErpSliceDeps) {
  const setActiveChatChannel = (channelId: string) => {
    deps.setState((prev) => ({
      ...prev,
      activeChatChannelId: channelId,
    }));
  };


  const markChatAsRead =
    (channelId: string, userId?: string) => {
      const targetUserId = userId || deps.getState().currentUser.id;
      const normalizedChannel = normalizeChannelId(channelId);
      deps.setState((prev) => {
        let changed = false;
        const updatedMessages = prev.chatMessages.map((m) => {
          const mNorm = normalizeChannelId(m.channel);
          if ((m.channel === normalizedChannel || mNorm === normalizedChannel) && m.senderId !== targetUserId) {
            const currentReadBy = m.readBy || [m.senderId];
            if (!currentReadBy.includes(targetUserId)) {
              changed = true;
              return {
                ...m,
                readBy: [...currentReadBy, targetUserId],
              };
            }
          }
          return m;
        });

        if (!changed) return prev;
        return {
          ...prev,
          chatMessages: updatedMessages,
        };
      });

      // Notificar a otras ventanas abiertas que se leyeron los mensajes
      try {
        if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
          const bc = new BroadcastChannel(ERP_BROADCAST_CHANNEL);
          bc.postMessage({
            type: 'CHAT_MARK_READ',
            channelId: normalizedChannel,
            userId: targetUserId,
          });
          bc.close();
        }
      } catch (e) {}
  };

  const markAllChatsAsRead =
    (userId?: string) => {
      const targetUserId = userId || deps.getState().currentUser.id;
      deps.setState((prev) => {
        let changed = false;
        const updatedMessages = prev.chatMessages.map((m) => {
          if (m.senderId !== targetUserId) {
            const currentReadBy = m.readBy || [m.senderId];
            if (!currentReadBy.includes(targetUserId)) {
              changed = true;
              return {
                ...m,
                readBy: [...currentReadBy, targetUserId],
              };
            }
          }
          return m;
        });

        if (!changed) return prev;
        return {
          ...prev,
          chatMessages: updatedMessages,
        };
      });

      try {
        if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
          const bc = new BroadcastChannel(ERP_BROADCAST_CHANNEL);
          bc.postMessage({
            type: 'CHAT_MARK_ALL_READ',
            userId: targetUserId,
          });
          bc.close();
        }
      } catch (e) {}
  };

  const simulateColleagueMessage =
    (channelId?: string, customText?: string) => {
      const targetChannel = normalizeChannelId(channelId || deps.getState().activeChatChannelId || 'general');
      const targetGroup = deps.getState().chatGroups.find((g) => g.id === targetChannel);
      const channelName = targetGroup ? targetGroup.name : 'Chat General';

      let sender = deps.getState().users.find((u) => u.id !== deps.getState().currentUser.id);
      if (targetGroup?.isDirect) {
        const otherId = targetGroup.members.find((m) => m !== deps.getState().currentUser.id);
        const partner = deps.getState().users.find((u) => u.id === otherId);
        if (partner) sender = partner;
      }

      if (!sender) sender = deps.getState().users[0] || deps.getState().currentUser;

      const sampleReplies = [
        'Copiado. Recibido el reporte, procedo con la validación de campo.',
        'Enterado, ya registré el hito en la bitácora técnica de Inteckno.',
        'Perfecto, los datos coinciden con la calibración del dinamómetro.',
        'Excelente coordinación, quedo atento a cualquier actualización adicional.',
        'Confirmado el avance técnico. Muchas gracias por el seguimiento.',
      ];
      const replyText = customText || sampleReplies[Math.floor(Math.random() * sampleReplies.length)];

      const now = new Date();
      const hours = now.getHours().toString().padStart(2, '0');
      const mins = now.getMinutes().toString().padStart(2, '0');
      const ampm = Number(hours) >= 12 ? 'PM' : 'AM';
      const formattedTime = `Hoy ${hours}:${mins} ${ampm}`;

      const newMsg: ChatMessage = {
        id: `MSG-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        channel: targetChannel,
        senderId: sender.id,
        senderName: sender.name,
        senderRole: sender.roleLabel,
        avatarColor: sender.avatarColor,
        text: replyText,
        timestamp: formattedTime,
        readBy: [sender.id],
      };

      deps.setState((prev) => ({
        ...prev,
        chatMessages: [...prev.chatMessages, newMsg],
      }));

      deps.triggerChatToast({
        channelId: targetChannel,
        channelName,
        senderName: sender.name,
        senderRole: sender.roleLabel,
        senderAvatar: sender.avatar || sender.name.slice(0, 2).toUpperCase(),
        avatarColor: sender.avatarColor,
        text: replyText,
      });
  };

  const addChatMessage =
    (
      channel: string,
      text: string,
      replyTo?: ChatMessage['replyTo'],
      attachment?: ChatMessage['attachment'],
      extraMeta?: Partial<ChatMessage>
    ) => {
      const normalizedChannel = normalizeChannelId(channel);
      const now = new Date();
      const hours = now.getHours().toString().padStart(2, '0');
      const mins = now.getMinutes().toString().padStart(2, '0');
      const ampm = Number(hours) >= 12 ? 'PM' : 'AM';
      const formattedTime = `Hoy ${hours}:${mins} ${ampm}`;

      const newMsg: ChatMessage = {
        id: `MSG-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        channel: normalizedChannel,
        senderId: deps.getState().currentUser.id,
        senderName: deps.getState().currentUser.name.split(' ')[0] + ' ' + (deps.getState().currentUser.name.split(' ')[1] || ''),
        senderRole: deps.getState().currentUser.roleLabel,
        avatarColor: deps.getState().currentUser.avatarColor,
        text,
        timestamp: formattedTime,
        createdAt: Date.now(),
        readBy: [deps.getState().currentUser.id],
        replyTo,
        attachment,
        ...(extraMeta || {}),
      };

      const targetGroup = deps.getState().chatGroups.find((g) => g.id === normalizedChannel);

      deps.setState((prev) => ({
        ...prev,
        chatMessages: [...prev.chatMessages, newMsg],
      }));

      // TRANSMISIÓN INMEDIATA ENTRE VENTANAS/PESTAÑAS ABIERTAS (BroadcastChannel)
      try {
        if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
          const bc = new BroadcastChannel(ERP_BROADCAST_CHANNEL);
          bc.postMessage({
            type: 'CHAT_MESSAGE_SENT',
            message: newMsg,
            senderUserId: deps.getState().currentUser.id,
            group: targetGroup,
          });
          bc.close();
        }
      } catch (err) {
        console.warn('Error broadcasting message:', err);
      }

      // Sincronización en la nube con Cloud Firestore para que otros usuarios lo reciban
      syncChatMessageToCloud(newMsg).catch((err) => {
        console.warn('[CloudChatSync] Error sincronizando mensaje en la nube:', err);
      });

      // Si es un canal de emergencia o mensaje crítico, generar alerta prioritaria en el ERP
      if (normalizedChannel === 'canal-emergencias-stc' || extraMeta?.isEmergency) {
        deps.notify(
          'urgent',
          '🚨 ALERTA CRÍTICA STC EN CAMPO',
          `${newMsg.senderName} (${newMsg.senderRole}): ${text.slice(0, 100)}`
        );
      }
  };

  const updateChatMessage = (id: string, data: Partial<ChatMessage>) => {
    deps.setState((prev) => {
      let updatedTarget: ChatMessage | null = null;
      const updatedMessages = prev.chatMessages.map((m) => {
        if (m.id === id) {
          updatedTarget = { ...m, ...data };
          return updatedTarget;
        }
        return m;
      });

      if (updatedTarget) {
        // Sincronización en Cloud Firestore
        syncChatMessageToCloud(updatedTarget).catch((err) => {
          console.warn('[CloudChatSync] Error sincronizando mensaje actualizado en Cloud:', err);
        });

        // Transmisión inmediata entre pestañas locales
        try {
          if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
            const bc = new BroadcastChannel(ERP_BROADCAST_CHANNEL);
            bc.postMessage({
              type: 'CHAT_MESSAGE_UPDATED',
              message: updatedTarget,
            });
            bc.close();
          }
        } catch (e) {}
      }

      return {
        ...prev,
        chatMessages: updatedMessages,
      };
    });
  };


  const createChatGroup =
    (name: string, description: string, members: string[], extra?: Partial<ChatGroup>) => {
      const existing = deps.getState().chatGroups.find(
        (g) =>
          (extra?.linkedProjectId && g.linkedProjectId === extra.linkedProjectId) ||
          (g.name.trim().toLowerCase() === name.trim().toLowerCase() &&
            g.description.trim().toLowerCase() === description.trim().toLowerCase())
      );
      if (existing) {
        return existing.id;
      }

      const id = `grp-${Date.now()}`;
      const newGroup: ChatGroup = {
        id,
        name,
        description,
        createdBy: deps.getState().currentUser.id,
        createdAt: new Date().toISOString().split('T')[0],
        members: Array.from(new Set([deps.getState().currentUser.id, ...members])),
        isCustom: true,
        avatarColor: '#00668F',
        ...extra,
      };
      deps.setState((prev) => ({
        ...prev,
        chatGroups: [...prev.chatGroups, newGroup],
      }));
      deps.notify('success', 'Grupo Creado', `El grupo "${name}" se creó con ${newGroup.members.length} participantes.`);

      try {
        if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
          const bc = new BroadcastChannel(ERP_BROADCAST_CHANNEL);
          bc.postMessage({ type: 'CHAT_GROUP_CREATED', group: newGroup });
          bc.close();
        }
      } catch (e) {}

      return id;
  };

  const deleteChatGroup =
    (groupId: string) => {
      if (!groupId) return;
      markEntityAsDeletedPermanent([groupId]);

      const msgsInGroup = deps.getState().chatMessages.filter(
        (m) => m.channel === groupId || normalizeChannelId(m.channel) === normalizeChannelId(groupId)
      );
      msgsInGroup.forEach((m) => {
        deps.markDeletedChatId(m.id);
        deleteChatMessageFromCloud(m.id).catch((err) => reportSyncError('productivitySlice', err));
      });

      deleteGranularDoc(GRANULAR_COLLECTIONS.chatGroups, groupId).catch((err) => reportSyncError('productivitySlice', err));

      deps.setState((prev) => {
        const nextGroups = prev.chatGroups.filter((g) => g.id !== groupId);
        const nextMessages = prev.chatMessages.filter(
          (m) => m.channel !== groupId && normalizeChannelId(m.channel) !== normalizeChannelId(groupId)
        );
        const nextActiveId =
          prev.activeChatChannelId === groupId
            ? nextGroups[0]?.id || 'general'
            : prev.activeChatChannelId;

        syncModuleToCloud(
          'productivity',
          {
            todos: prev.todos,
            calendarEvents: prev.calendarEvents,
            documents: prev.documents,
            chatGroups: nextGroups,
          },
          prev.currentUser?.id
        ).catch((err) => reportSyncError('productivitySlice', err));

        return {
          ...prev,
          chatGroups: nextGroups,
          chatMessages: nextMessages,
          activeChatChannelId: nextActiveId,
        };
      });

      try {
        if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
          const bc = new BroadcastChannel(ERP_BROADCAST_CHANNEL);
          bc.postMessage({ type: 'CHAT_GROUP_DELETED', groupId });
          bc.close();
        }
      } catch (e) {}

      deps.notify('info', 'Canal / Grupo Eliminado', 'El grupo de conversación y su historial de mensajes fueron eliminados permanentemente.');
  };

  const addMembersToChatGroup =
    (groupId: string, newMembers: string[]) => {
      deps.setState((prev) => ({
        ...prev,
        chatGroups: prev.chatGroups.map((g) =>
          g.id === groupId
            ? { ...g, members: Array.from(new Set([...g.members, ...newMembers])) }
            : g
        ),
      }));
      deps.notify('success', 'Participantes Añadidos', 'Se actualizaron los miembros del grupo.');
  };

  const getOrCreateDirectChat =
    (partnerId: string) => {
      const directId = getDirectChatId(deps.getState().currentUser.id, partnerId);

      const existing = deps.getState().chatGroups.find(
        (g) =>
          g.id === directId ||
          (g.isDirect && g.members.includes(deps.getState().currentUser.id) && g.members.includes(partnerId))
      );

      if (existing) {
        if (existing.id !== directId) {
          deps.setState((prev) => ({
            ...prev,
            chatGroups: prev.chatGroups.map((g) => (g.id === existing.id ? { ...g, id: directId } : g)),
          }));
        }
        return directId;
      }

      const partner = deps.getState().users.find((u) => u.id === partnerId);
      const partnerName = partner ? partner.name : 'Colaborador';

      const newGroup: ChatGroup = {
        id: directId,
        name: partnerName,
        description: `Chat directo con ${partnerName} (${partner?.roleLabel || 'Equipo'})`,
        createdBy: deps.getState().currentUser.id,
        createdAt: new Date().toISOString().split('T')[0],
        members: [deps.getState().currentUser.id, partnerId],
        isCustom: true,
        isDirect: true,
        directPartnerId: partnerId,
        avatarColor: partner?.avatarColor || '#00668F',
      };

      deps.setState((prev) => ({
        ...prev,
        chatGroups: [newGroup, ...prev.chatGroups],
      }));

      try {
        if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
          const bc = new BroadcastChannel(ERP_BROADCAST_CHANNEL);
          bc.postMessage({ type: 'CHAT_GROUP_CREATED', group: newGroup });
          bc.close();
        }
      } catch (e) {}

      return directId;
  };

  const deleteChatMessage =
    (id: string) => {
      deps.markDeletedChatId(id);

      deps.setState((prev) => ({
        ...prev,
        chatMessages: prev.chatMessages.filter((m) => m.id !== id),
      }));

      // Broadcast eliminación a otras pestañas
      try {
        if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
          const bc = new BroadcastChannel(ERP_BROADCAST_CHANNEL);
          bc.postMessage({
            type: 'CHAT_MESSAGE_DELETED',
            messageId: id,
          });
          bc.close();
        }
      } catch (e) {}

      // Eliminar de Cloud Firestore para que se elimine para toda la empresa en tiempo real
      deleteChatMessageFromCloud(id).catch((err) => {
        console.warn('[CloudChatSync] Error eliminando mensaje de la nube:', err);
      });

      deps.notify('info', 'Mensaje Eliminado', 'El mensaje fue eliminado para todos los usuarios de la empresa.');
  };

  const deleteChatMessageForMe =
    (id: string, userId?: string) => {
      const targetUserId = userId || deps.getState().currentUser.id;

      let targetMsg: ChatMessage | null = null;
      deps.setState((prev) => {
        const updated = prev.chatMessages.map((m) => {
          if (m.id === id) {
            const currentDeletedFor = m.deletedForUserIds || [];
            if (!currentDeletedFor.includes(targetUserId)) {
              targetMsg = { ...m, deletedForUserIds: [...currentDeletedFor, targetUserId] };
              return targetMsg;
            }
          }
          return m;
        });
        return {
          ...prev,
          chatMessages: updated,
        };
      });

      if (targetMsg) {
        syncChatMessageToCloud(targetMsg).catch((err) => {
          console.warn('[CloudChatSync] Error sincronizando eliminación para mí:', err);
        });
      }

      deps.notify('info', 'Mensaje Eliminado para Ti', 'El mensaje ya no aparecerá en tu vista.');
  };

  const addDocument =
    (docData: Omit<DocumentItem, 'id' | 'date'>) => {
      const newDoc: DocumentItem = {
        ...docData,
        id: `DOC-${Date.now()}`,
        date: new Date().toISOString().split('T')[0],
      };
      if (deps.getState().currentUser) {
        undoRedoService.recordAction({
          userId: deps.getState().currentUser.id,
          userName: deps.getState().currentUser.name,
          actionType: 'create',
          collection: 'documents',
          entityName: `Documento: ${newDoc.title}`,
          description: `Subida de documento técnico ${newDoc.title}`,
          newData: newDoc,
        });
      }
      deps.setState((prev) => ({
        ...prev,
        documents: [newDoc, ...prev.documents],
      }));
      deps.notify('success', 'Documento en Repositorio', `${newDoc.title} archivado en el repositorio técnico.`);
  };

  const deleteDocument =
    (id: string) => {
      markEntityAsDeletedPermanent([id]);
      deps.setState((prev) => {
        const docToDelete = prev.documents.find((d) => d.id === id);
        if (docToDelete) {
          if (deps.getState().currentUser) {
            undoRedoService.recordAction({
              userId: deps.getState().currentUser.id,
              userName: deps.getState().currentUser.name,
              actionType: 'delete',
              collection: 'documents',
              entityName: `Documento: ${docToDelete.title}`,
              description: `Eliminación de documento técnico ${docToDelete.title}`,
              previousData: docToDelete,
            });
          }
          createSystemBackup(
            'documents',
            `Eliminación de documento ${docToDelete.title}`,
            docToDelete,
            deps.getState().currentUser?.id || 'system',
            deps.getState().currentUser?.name || 'Sistema'
          ).catch((err) => reportSyncError('productivitySlice', err));
        }
        deleteGranularDoc(GRANULAR_COLLECTIONS.documents, id).catch((err) => reportSyncError('productivitySlice', err));
        return {
          ...prev,
          documents: prev.documents.filter((d) => d.id !== id),
        };
      });
      deps.notify('info', 'Documento Eliminado', 'El archivo fue retirado del ERP (sigue guardado en SharePoint).');
  };

  const updateDocument =
    (id: string, data: Partial<DocumentItem>) => {
      deps.setState((prev) => ({
        ...prev,
        documents: prev.documents.map((d) => (d.id === id ? { ...d, ...data } : d)),
      }));
      deps.notify('success', 'Documento Actualizado', 'Los cambios en el documento fueron guardados.');
  };

  const addTodo =
    (
      title: string,
      priority: TodoItem['priority'],
      dueDate: string,
      assignedToUserId?: string,
      assignedToName?: string,
      projectCode?: string,
      notes?: string,
      extra?: Partial<TodoItem>
    ) => {
      const assignedUser = deps.getState().users.find((u) => u.id === assignedToUserId) || deps.getState().currentUser;
      const newTodo: TodoItem = {
        id: `TODO-${Date.now()}`,
        userId: deps.getState().currentUser.id,
        assignedToUserId: assignedUser.id,
        assignedToName: assignedToName || assignedUser.name,
        title,
        priority,
        dueDate,
        completed: false,
        status: 'pendiente',
        projectCode,
        notes,
        createdAt: new Date().toISOString(),
        ...extra,
      };
      deps.setState((prev) => {
        const nextTodos = [newTodo, ...prev.todos];
        saveStateToIdb({ ...prev, todos: nextTodos }).catch((err) => reportSyncError('productivitySlice', err));
        syncModuleToCloud('productivity', {
          todos: nextTodos,
          calendarEvents: prev.calendarEvents,
          documents: prev.documents,
          chatGroups: prev.chatGroups,
        }, prev.currentUser?.id).catch((err) => reportSyncError('productivitySlice', err));
        return {
          ...prev,
          todos: nextTodos,
        };
      });
      if (deps.getState().currentUser) {
        undoRedoService.recordAction({
          userId: deps.getState().currentUser.id,
          userName: deps.getState().currentUser.name,
          actionType: 'create',
          collection: 'todos',
          entityName: `Tarea: ${title}`,
          description: `Creación de tarea personal "${title}"`,
          newData: newTodo,
        });
      }
      // Notificación automática al responsable asignado
      deps.notify(
        'urgent',
        `Nueva Actividad Asignada (${newTodo.assignedToName})`,
        `"${title}" (Prioridad ${priority.toUpperCase()}) vence el ${dueDate}. Asignado por ${deps.getState().currentUser.name}.`
      );
  };

  const updateTodo = (id: string, data: Partial<TodoItem>) => {
    deps.setState((prev) => {
      const nowIso = new Date().toISOString();
      const updatedTodos = prev.todos.map((t) => {
        if (t.id === id) {
          const updated = { ...t, ...data, updatedAt: nowIso };
          if (data.status === 'completada' && !t.completed) {
            updated.completed = true;
            updated.completedAt = updated.completedAt || nowIso;
            updated.completedBy = updated.completedBy || prev.currentUser.name;
          } else if (data.status && data.status !== 'completada') {
            updated.completed = false;
          } else if (data.completed !== undefined) {
            updated.status = data.completed ? 'completada' : 'pendiente';
            if (data.completed) {
              updated.completedAt = updated.completedAt || nowIso;
              updated.completedBy = updated.completedBy || prev.currentUser.name;
            }
          }
          return updated;
        }
        return t;
      });

      // Sincronización durable a IndexedDB y la nube
      saveStateToIdb({ ...prev, todos: updatedTodos }).catch((err) => reportSyncError('productivitySlice', err));
      syncModuleToCloud('productivity', {
        todos: updatedTodos,
        calendarEvents: prev.calendarEvents,
        documents: prev.documents,
        chatGroups: prev.chatGroups,
      }, prev.currentUser?.id).catch((err) => reportSyncError('productivitySlice', err));

      return {
        ...prev,
        todos: updatedTodos,
      };
    });
  };

  const toggleTodo = (id: string) => {
    deps.setState((prev) => {
      const nowIso = new Date().toISOString();
      const updatedTodos = prev.todos.map((t) => {
        if (t.id === id) {
          const nextCompleted = !t.completed;
          return {
            ...t,
            completed: nextCompleted,
            status: (nextCompleted ? 'completada' : 'pendiente') as TodoStatus,
            completedAt: nextCompleted ? nowIso : undefined,
            completedBy: nextCompleted ? prev.currentUser.name : undefined,
            updatedAt: nowIso,
          };
        }
        return t;
      });

      // Sincronización durable a IndexedDB y la nube
      saveStateToIdb({ ...prev, todos: updatedTodos }).catch((err) => reportSyncError('productivitySlice', err));
      syncModuleToCloud('productivity', {
        todos: updatedTodos,
        calendarEvents: prev.calendarEvents,
        documents: prev.documents,
        chatGroups: prev.chatGroups,
      }, prev.currentUser?.id).catch((err) => reportSyncError('productivitySlice', err));

      return {
        ...prev,
        todos: updatedTodos,
      };
    });
  };

  const deleteTodo =
    (id: string) => {
      markEntityAsDeletedPermanent([id]);
      const target = deps.getState().todos.find((t) => t.id === id);
      if (target && deps.getState().currentUser) {
        undoRedoService.recordAction({
          userId: deps.getState().currentUser.id,
          userName: deps.getState().currentUser.name,
          actionType: 'delete',
          collection: 'todos',
          entityName: `Tarea: ${target.title}`,
          description: `Eliminación de la tarea "${target.title}"`,
          previousData: target,
        });
      }
      deleteGranularDoc(GRANULAR_COLLECTIONS.todos, id).catch((err) => reportSyncError('productivitySlice', err));
      deps.setState((prev) => {
        const remainingTodos = prev.todos.filter((t) => t.id !== id);
        saveStateToIdb({ ...prev, todos: remainingTodos }).catch((err) => reportSyncError('productivitySlice', err));
        syncModuleToCloud('productivity', {
          todos: remainingTodos,
          calendarEvents: prev.calendarEvents,
          documents: prev.documents,
          chatGroups: prev.chatGroups,
        }, prev.currentUser?.id).catch((err) => reportSyncError('productivitySlice', err));
        return {
          ...prev,
          todos: remainingTodos,
        };
      });
      deps.notify('info', 'Actividad Eliminada', 'La tarea fue eliminada de compromisos operativos.');
  };

  const createCalendarEvent =
    (eventData: Omit<CalendarEvent, 'id'>) => {
      const newEvt: CalendarEvent = {
        ...eventData,
        id: `EVT-${Date.now()}`,
      };
      deps.setState((prev) => ({
        ...prev,
        calendarEvents: [newEvt, ...prev.calendarEvents],
      }));
      deps.notify('success', 'Evento Agendado', `${newEvt.title} programado para el ${newEvt.date}.`);
  };

  const updateCalendarEvent =
    (id: string, data: Partial<CalendarEvent>) => {
      deps.setState((prev) => ({
        ...prev,
        calendarEvents: prev.calendarEvents.map((e) => (e.id === id ? { ...e, ...data } : e)),
      }));
      deps.notify('success', 'Evento Actualizado', 'Los cambios en el evento fueron guardados.');
  };

  const deleteCalendarEvent =
    (id: string) => {
      markEntityAsDeletedPermanent([id]);
      deleteGranularDoc(GRANULAR_COLLECTIONS.calendarEvents, id).catch((err) => reportSyncError('productivitySlice', err));
      deps.setState((prev) => ({
        ...prev,
        calendarEvents: prev.calendarEvents.filter((e) => e.id !== id),
      }));
      deps.notify('info', 'Evento Cancelado', 'El evento fue retirado del cronograma STC.');
  };

  const batchMergeCalendarEvents = (incomingEvents: CalendarEvent[]) => {
    deps.setState((prev) => {
      const map = new Map<string, CalendarEvent>();
      for (const e of prev.calendarEvents) {
        map.set(e.id, e);
        if (e.m365EventId) {
          map.set(e.m365EventId, e);
        }
      }
      for (const inc of incomingEvents) {
        const key = inc.m365EventId || inc.id;
        const existing = map.get(key) || map.get(inc.id);
        map.set(inc.id, existing ? { ...existing, ...inc } : inc);
      }
      return {
        ...prev,
        calendarEvents: Array.from(map.values()),
      };
    });
  };

  return { setActiveChatChannel, markChatAsRead, markAllChatsAsRead, simulateColleagueMessage, addChatMessage, updateChatMessage, createChatGroup, deleteChatGroup, addMembersToChatGroup, getOrCreateDirectChat, deleteChatMessage, deleteChatMessageForMe, addDocument, deleteDocument, updateDocument, addTodo, updateTodo, toggleTodo, deleteTodo, createCalendarEvent, updateCalendarEvent, deleteCalendarEvent, batchMergeCalendarEvents };
}

