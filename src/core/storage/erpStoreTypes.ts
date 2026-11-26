import type React from 'react';
import type { DueDiligenceRecord } from '../../types/compliance';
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
  AppNotification,
  Opportunity,
  CRMContact,
  ChatMessage,
  DocumentItem,
  CalendarEvent,
  CalendarReminderToast,
  TodoItem,
  InternationalLead,
  EmployeeRecord,
  PayrollNovelty,
  DispatchRemission,
  RemissionItem,
  ChatGroup,
  UserPreferences,
  InventoryAuditLog,
  SstInspectionRecord,
  InventoryWriteOffRequest,
  JobPosition,
  JobApplicationCandidate,
  PayrollRunRecord,
  ContractSettlementRecord,
  InternationalAssignmentRecord,
} from '../../types';
import type { UserUndoAction } from '../services/undoRedoService';

export interface ChatNotificationToast {
  id: string;
  channelId: string;
  channelName: string;
  senderName: string;
  senderRole?: string;
  senderAvatar: string;
  avatarColor: string;
  text: string;
  timestamp: string;
}

export interface ErpState {
  isAuthenticated: boolean;
  currentUser: User;
  activeModuleId: string;
  users: User[];
  projects: Project[];
  tasks: WBSTask[];
  partners: Partner[];
  products: Product[];
  equipment: EquipmentTool[];
  purchaseOrders: PurchaseOrder[];
  requisitions: InternalRequisition[];
  milestones: BillingMilestone[];
  timesheets: TimesheetEntry[];
  expenses: ExpenseEntry[];
  ddrs: DailyProgressReport[];
  notifications: AppNotification[];
  remissions: DispatchRemission[];
  inventoryAuditLogs: InventoryAuditLog[];
  inventoryWriteOffs: InventoryWriteOffRequest[];
  sstInspections: SstInspectionRecord[];
  jobPositions: JobPosition[];
  candidates: JobApplicationCandidate[];
  opportunities: Opportunity[];
  contacts: CRMContact[];
  chatMessages: ChatMessage[];
  chatGroups: ChatGroup[];
  activeChatChannelId: string;
  activeChatToast: ChatNotificationToast | null;
  activeCalendarToast: CalendarReminderToast | null;
  documents: DocumentItem[];
  todos: TodoItem[];
  calendarEvents: CalendarEvent[];
  leads: InternationalLead[];
  employees: EmployeeRecord[];
  novelties: PayrollNovelty[];
  payrollRuns?: PayrollRunRecord[];
  contractSettlements?: ContractSettlementRecord[];
  internationalAssignments?: InternationalAssignmentRecord[];
  navigationContext: {
    targetModule: string;
    action: string;
    data?: any;
    timestamp: number;
  } | null;
}

export interface ErpContextType extends ErpState {
  logout: () => Promise<void>;
  authenticate: (
    emailOrUser: string,
    password: string
  ) => Promise<{ success: boolean; user?: User; error?: string; mfaRequired?: boolean; mfaResolver?: unknown }>;
  completeMfaSignIn: (fbUserEmail: string) => Promise<{ success: boolean; user?: User; error?: string }>;
  updateUserProfile: (userId: string, data: Partial<User>) => void;
  updateUserPreferences: (prefs: Partial<UserPreferences>) => void;
  resetUserPassword: (userId: string) => Promise<{ success: boolean; error?: string }>;
  changeOwnPassword: (currentPassword: string, newPassword: string) => Promise<{ success: boolean; error?: string }>;
  sendPasswordReset: (emailOrUser: string) => Promise<{ success: boolean; error?: string }>;
  createUserAccount: (user: Omit<User, 'id'>, tempPassword?: string) => User;
  deleteUserAccount: (userId: string) => void;
  toggleUserStatus: (userId: string) => void;
  setActiveModule: (moduleId: string) => void;
  navigateWithContext: (targetModule: string, action: string, data?: any) => void;
  clearNavigationContext: () => void;
  notify: (type: AppNotification['type'], title: string, message: string, extra?: Partial<AppNotification>) => void;
  dismissNotification: (id: string) => void;
  markNotificationAsRead: (id: string) => void;
  markAllNotificationsAsRead: (forUserId?: string) => void;

  setActiveChatChannel: (channelId: string) => void;
  markChatAsRead: (channelId: string, userId?: string) => void;
  markAllChatsAsRead: (userId?: string) => void;
  triggerChatToast: (toast: Omit<ChatNotificationToast, 'id' | 'timestamp'>) => void;
  dismissChatToast: () => void;
  simulateColleagueMessage: (channelId?: string, text?: string) => void;

  createInventoryWriteOff: (solicitud: Omit<InventoryWriteOffRequest, 'id' | 'fechaSolicitud'>) => InventoryWriteOffRequest;
  approveInventoryWriteOff: (id: string, approverId: string, approverName: string) => void;
  rejectInventoryWriteOff: (id: string, reason: string) => void;

  createSstInspection: (insp: Omit<SstInspectionRecord, 'id' | 'createdAt'>) => SstInspectionRecord;
  deleteSstInspection: (id: string) => void;
  saveJobPosition: (pos: JobPosition) => void;
  assignJobPosition: (posId: string, employeeOrUserId: string) => void;
  unassignJobPosition: (employeeOrUserId: string) => void;
  deleteJobPosition: (id: string) => void;
  saveCandidate: (cand: JobApplicationCandidate) => void;
  deleteCandidate: (id: string) => void;
  updateCandidateStage: (id: string, stage: JobApplicationCandidate['stage']) => void;

  createOpportunity: (opp: Omit<Opportunity, 'id' | 'code' | 'createdAt'>) => Opportunity;
  updateOpportunity: (id: string, data: Partial<Opportunity>) => void;
  deleteOpportunity: (id: string) => void;
  awardOpportunity: (
    id: string,
    customData?: Partial<Project>,
    options?: { dueDiligenceRecords?: DueDiligenceRecord[] }
  ) => { success: boolean; projectId?: string; projectCode?: string };
  createContact: (contact: Omit<CRMContact, 'id'>) => void;
  updateContact: (id: string, data: Partial<CRMContact>) => void;
  deleteContact: (id: string) => void;

  createProject: (prj: Omit<Project, 'id' | 'spi' | 'cpi' | 'cv' | 'earnedValueEV' | 'actualCostAC'>) => Project;
  updateProject: (id: string, data: Partial<Project>) => void;
  deleteProject: (id: string) => void;
  addWbsTask: (task: Omit<WBSTask, 'id' | 'actualHours'>) => void;
  updateTask: (id: string, data: Partial<WBSTask>) => void;
  deleteTask: (id: string) => void;
  updateProjectStatus: (projectId: string, status: Project['status']) => void;
  assignTechnician: (projectId: string, userId: string) => { success: boolean; error?: string; warning?: string };
  submitDDR: (ddr: Omit<DailyProgressReport, 'id' | 'reportNumber' | 'approvedByLeader'>) => void;
  approveDDR: (id: string) => void;
  deleteDDR: (id: string) => void;

  submitTimesheet: (entry: Omit<TimesheetEntry, 'id' | 'status'>) => void;
  approveTimesheet: (id: string) => void;
  rejectTimesheet: (id: string, reason: string) => void;
  deleteTimesheet: (id: string) => void;

  createPurchaseOrder: (
    po: Omit<PurchaseOrder, 'id' | 'orderNumber' | 'status' | 'gmApproved'>,
    options?: { dueDiligenceRecords?: DueDiligenceRecord[] }
  ) => {
    success: boolean;
    error?: string;
    requiresGMApproval?: boolean;
  };
  approvePurchaseOrderGM: (
    poId: string,
    options?: { dueDiligenceRecords?: DueDiligenceRecord[] }
  ) => void;
  receivePurchaseOrder: (poId: string) => { success: boolean; error?: string };
  receivePurchaseOrderPartial: (
    poId: string,
    itemReceipts: { sku: string; receivedQty: number }[],
    metadata?: {
      date: string;
      warehouseCode: string;
      guideNumber: string;
      carrierName?: string;
      receivedBy: string;
      qualityStatus: 'Conforme' | 'Con Novedad / Dañado';
      notes?: string;
      invoiceNumber?: string;
      invoiceTotalCOP?: number;
      attachmentName?: string;
      attachmentDataUrl?: string;
    }
  ) => { success: boolean; error?: string };
  deletePurchaseOrder: (id: string) => void;
  updatePurchaseOrder: (id: string, data: Partial<PurchaseOrder>) => void;
  createRequisition: (req: Omit<InternalRequisition, 'id' | 'reqNumber' | 'createdAt' | 'status'> & { status?: InternalRequisition['status'] }) => {
    success: boolean;
    autoPoCreated: boolean;
    poNumber?: string;
    requisition?: InternalRequisition;
  };
  updateRequisition: (id: string, data: Partial<InternalRequisition>) => void;
  deleteRequisition: (id: string) => void;
  createPartner: (partner: Omit<Partner, 'id'>) => void;
  updatePartner: (id: string, data: Partial<Partner>) => void;
  deletePartner: (id: string) => void;
  createProduct: (product: Omit<Product, 'id'>) => void;
  updateProduct: (id: string, data: Partial<Product>) => void;
  deleteProduct: (id: string) => void;
  setAllProducts: (products: Product[]) => void;
  clearInventory: () => void;
  adjustProductStock: (productId: string, delta: number, reason?: string, projectCode?: string, source?: InventoryAuditLog['source']) => void;
  updateProductStockDirect: (productId: string, newStock: number, reason?: string, projectCode?: string, source?: InventoryAuditLog['source']) => void;
  recordInventoryAuditLog: (logData: Omit<InventoryAuditLog, 'id' | 'timestamp'>) => Promise<InventoryAuditLog>;
  loanEquipment: (toolId: string, projectId: string, userId: string) => { success: boolean; error?: string };
  returnEquipment: (toolId: string) => void;

  setAllRemissions: (remissions: DispatchRemission[]) => void;
  createDispatchRemission: (remData: Omit<DispatchRemission, 'id' | 'remissionNumber' | 'status' | 'totalDispatchedItems' | 'totalReturnedItems' | 'totalConsumedValueUSD' | 'totalConsumedValueCOP'>) => {
    success: boolean;
    remissionNumber: string;
  };
  processReturnRemission: (
    remissionId: string,
    returnedItems: { id: string; qtyReturned: number; condition?: RemissionItem['condition']; notes?: string }[],
    returnNotes: string,
    returnDate?: string,
    returnSignature?: {
      signatureUrl?: string;
      timestamp?: string;
      signerName?: string;
      signerDoc?: string;
    }
  ) => {
    success: boolean;
    consumedCostUSD: number;
    consumedCostCOP: number;
  };

  submitExpense: (entry: Omit<ExpenseEntry, 'id' | 'status'>) => void;
  approveExpense: (id: string) => void;
  deleteExpense: (id: string) => void;
  createMilestone: (milestoneData: Partial<BillingMilestone>) => void;
  signMilestoneAct: (milestoneId: string, signerData?: { signerName: string; signerId: string; signerRole: string; gps?: { lat: number; lng: number }; signatureHash?: string }) => void;
  issueMilestoneInvoice: (
    milestoneId: string,
    invoiceNumber: string,
    aiuConfig?: { isAiu: boolean; adminPct: number; unforeseenPct: number; utilityPct: number }
  ) => void;
  markMilestonePaid: (milestoneId: string, paymentData?: {
    paidAt?: string;
    paymentReference?: string;
    paymentAmountCOP?: number;
    bankAccount?: string;
    reteFuenteCOP?: number;
    reteIcaCOP?: number;
    reteIvaCOP?: number;
    netReceivedCOP?: number;
    notes?: string;
    attachmentName?: string;
    attachmentDataUrl?: string;
  }) => void;
  deleteMilestone: (milestoneId: string) => void;

  addChatMessage: (
    channel: string,
    text: string,
    replyTo?: ChatMessage['replyTo'],
    attachment?: ChatMessage['attachment'],
    extraMeta?: Partial<ChatMessage>
  ) => void;
  updateChatMessage: (id: string, data: Partial<ChatMessage>) => void;
  deleteChatMessage: (id: string) => void;
  deleteChatMessageForMe: (id: string, userId?: string) => void;
  createChatGroup: (name: string, description: string, members: string[], extra?: Partial<ChatGroup>) => string;
  deleteChatGroup: (groupId: string) => void;
  addMembersToChatGroup: (groupId: string, newMembers: string[]) => void;
  getOrCreateDirectChat: (partnerId: string) => string;
  addDocument: (doc: Omit<DocumentItem, 'id' | 'date'>) => void;
  updateDocument: (id: string, data: Partial<DocumentItem>) => void;
  deleteDocument: (id: string) => void;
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
  updateTodo: (id: string, data: Partial<TodoItem>) => void;
  toggleTodo: (id: string) => void;
  deleteTodo: (id: string) => void;
  createCalendarEvent: (event: Omit<CalendarEvent, 'id'>) => void;
  updateCalendarEvent: (id: string, data: Partial<CalendarEvent>) => void;
  deleteCalendarEvent: (id: string) => void;
  batchMergeCalendarEvents: (events: CalendarEvent[]) => void;
  triggerCalendarReminderToast: (toast: CalendarReminderToast) => void;
  dismissCalendarReminderToast: () => void;

  createEmployee: (emp: Omit<EmployeeRecord, 'id'>) => void;
  updateEmployee: (id: string, data: Partial<EmployeeRecord>) => void;
  deleteEmployee: (id: string) => void;
  seedEmployeesFromUsers: () => void;
  upsertEquipment: (eq: EquipmentTool) => void;
  upsertPurchaseOrderRecord: (po: PurchaseOrder) => void;
  upsertMilestoneRecord: (m: BillingMilestone) => void;
  requestPayrollNovelty: (novelty: Omit<PayrollNovelty, 'id' | 'status' | 'requestedAt'>) => { success: boolean; id?: string };
  approvePayrollNovelty: (id: string, approverName: string) => void;
  rejectPayrollNovelty: (id: string, approverName: string, reason?: string) => void;
  deletePayrollNovelty: (id: string) => void;
  savePayrollRun: (run: PayrollRunRecord) => PayrollRunRecord;
  approvePayrollRun: (id: string, approverName: string) => void;
  saveContractSettlement: (settlement: ContractSettlementRecord) => ContractSettlementRecord;
  approveContractSettlement: (id: string, approverName: string) => void;
  saveInternationalAssignment: (assignment: InternationalAssignmentRecord) => InternationalAssignmentRecord;

  canUndo: boolean;
  canRedo: boolean;
  getLastUndoAction: () => UserUndoAction | null;
  getNextRedoAction: () => UserUndoAction | null;
  executeUndo: () => { success: boolean; message: string };
  executeRedo: () => { success: boolean; message: string };
}

export interface ErpSliceDeps {
  getState: () => ErpState;
  setState: React.Dispatch<React.SetStateAction<ErpState>>;
  notify: ErpContextType['notify'];
  isCloudLoaded: () => boolean;
  recordInventoryAuditLog: ErpContextType['recordInventoryAuditLog'];
  triggerChatToast: (toast: Omit<ChatNotificationToast, 'id' | 'timestamp'>) => void;
  markDeletedChatId: (id: string) => void;
}
