import { proxyGeminiFetch, AiTaskType } from '../aiProxyClient';
import type { User, Project, CalendarEvent, TodoItem, ExpenseEntry, InternalRequisition, Opportunity, CRMContact, Product, InventoryAuditLog, EquipmentTool, PurchaseOrder, DispatchRemission, DailyProgressReport, TimesheetEntry, BillingMilestone, WBSTask, DocumentItem } from '../../../types';

export function callLucianaProxy(
  model: string,
  body: Record<string, any>,
  taskType: AiTaskType = 'engineering',
  timeoutMs = 35000
): Promise<Response> {
  return proxyGeminiFetch({ taskType, model, body, timeoutMs });
}

export interface LucianaAttachment {
  name: string;
  type: string;
  size?: string;
  dataUrl?: string; // base64 data url for preview
  base64Data?: string; // pure base64 without prefix for Gemini API
}

export interface LucianaAudio {
  url?: string;
  blob?: Blob;
  mimeType: string;
  base64Data?: string;
  duration?: number;
}

export interface LucianaAction {
  type:
    | 'create_calendar_event'
    | 'delete_calendar_event'
    | 'clear_calendar_events_by_date'
    | 'navigate_module'
    | 'create_todo'
    | 'submit_expense'
    | 'create_requisition'
    | 'create_opportunity'
    | 'create_contact'
    | 'submit_ddr'
    | 'submit_timesheet'
    | 'add_document'
    | 'loan_equipment'
    | 'update_project_status'
    | 'send_chat_message';
  targetModule: string;
  description: string;
  parameters: Record<string, any>;
}

export interface LucianaMessage {
  id: string;
  sender: 'user' | 'luciana';
  text: string;
  timestamp: string;
  transcription?: string;
  audio?: LucianaAudio;
  attachment?: LucianaAttachment;
  actionExecuted?: {
    type: string;
    description: string;
    success: boolean;
    targetModule?: string;
    data?: any;
    errorReason?: string;
    m365Synced?: boolean;
    teamsMeetingUrl?: string;
    outlookWebLink?: string;
    outlookWebComposeUrl?: string;
  };
}

export interface LucianaContext {
  currentUser: User;
  users: User[];
  projects: Project[];
  calendarEvents?: CalendarEvent[];
  activeModuleTitle?: string;
  activeModuleId?: string;
  currentDate?: string; // YYYY-MM-DD
  products?: Product[];
  inventoryAuditLogs?: InventoryAuditLog[];
  opportunities?: Opportunity[];
  contacts?: CRMContact[];
  equipment?: EquipmentTool[];
  purchaseOrders?: PurchaseOrder[];
  requisitions?: InternalRequisition[];
  milestones?: BillingMilestone[];
  timesheets?: TimesheetEntry[];
  ddrs?: DailyProgressReport[];
  documents?: DocumentItem[];
}

export interface LucianaStoreHandlers {
  createCalendarEvent: (event: Omit<CalendarEvent, 'id'>) => void;
  deleteCalendarEvent: (id: string) => void;
  updateCalendarEvent?: (id: string, data: Partial<CalendarEvent>) => void;
  setActiveModule: (moduleId: string) => void;
  addTodo: (
    title: string,
    priority: TodoItem['priority'],
    dueDate: string,
    assignedToUserId?: string,
    assignedToName?: string,
    projectCode?: string,
    notes?: string,
    extra?: Partial<TodoItem>
  ) => void;
  submitExpense?: (entry: Omit<ExpenseEntry, 'id' | 'status'>) => void;
  createRequisition?: (req: any) => { success: boolean; poNumber?: string };
  addChatMessage?: (channel: string, text: string) => void;
  createOpportunity?: (opp: any) => any;
  createContact?: (contact: any) => void;
  submitDDR?: (ddr: any) => void;
  submitTimesheet?: (ts: any) => void;
  addDocument?: (doc: any) => void;
  loanEquipment?: (toolId: string, projectId: string, userId: string) => { success: boolean; error?: string };
  updateProjectStatus?: (projectId: string, status: Project['status']) => void;
}

export interface LucianaResponseResult {
  reply: string;
  transcription?: string;
  action?: LucianaAction | null;
  actionExecuted?: {
    type: string;
    description: string;
    success: boolean;
    targetModule?: string;
    data?: any;
    errorReason?: string;
  };
}

/**
 * Limpia asteriscos (*) y formatos markdown no deseados
 */

export function extractJsonFromModelResponse(raw: string): any {
  if (!raw) return null;
  const trimmed = raw.trim();
  try { return JSON.parse(trimmed); } catch { /* fallback */ }
  const match = trimmed.match(/`(?:json)?\s*([\s\S]*?)\s*`/i);
  if (match && match[1]) {
    try { return JSON.parse(match[1].trim()); } catch { /* fallback */ }
  }
  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
    try { return JSON.parse(trimmed.substring(firstBrace, lastBrace + 1)); } catch { return null; }
  }
  return null;
}
