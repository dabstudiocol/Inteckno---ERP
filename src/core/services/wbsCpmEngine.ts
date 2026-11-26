import { DependencyType, TimesheetEntry, WBSTask } from '../../types';

export interface CalculatedTask extends WBSTask {
  computedStart: Date;
  computedEnd: Date;
  computedDurationDays: number;
  earlyStartDays: number;
  earlyFinishDays: number;
  lateStartDays: number;
  lateFinishDays: number;
  totalFloatDays: number;
  autoIsCritical: boolean;
}

export interface WbsCpmResult {
  tasksWithCpm: CalculatedTask[];
  criticalPathIds: string[];
  cycleDetected: boolean;
  cycleTaskCodes: string[];
}

export function parseISODateSafe(isoStr?: string): Date {
  if (!isoStr) {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }
  const [y, m, d] = isoStr.split('T')[0].split('-').map(Number);
  if (!y || !m || !d) return new Date();
  return new Date(y, m - 1, d);
}

export function addDays(date: Date, days: number): Date {
  const result = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  result.setDate(result.getDate() + days);
  return result;
}

export function formatDateStr(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function calculateDaysDiff(startStr: string, endStr: string): number {
  const s = parseISODateSafe(startStr);
  const e = parseISODateSafe(endStr);
  const diff = Math.round((e.getTime() - s.getTime()) / (1000 * 60 * 60 * 24));
  return Math.max(1, diff);
}

interface CpmNode {
  task: WBSTask;
  duration: number;
  es: number;
  ef: number;
  ls: number;
  lf: number;
  preds: { code: string; type: DependencyType; lag: number }[];
  succs: string[];
}

function detectCycles(nodes: Map<string, CpmNode>): { cycleDetected: boolean; cycleTaskCodes: string[] } {
  const inDegree = new Map<string, number>();
  nodes.forEach((node, code) => {
    const validPreds = node.preds.filter((p) => nodes.has(p.code));
    inDegree.set(code, validPreds.length);
  });

  const queue: string[] = [];
  inDegree.forEach((deg, code) => {
    if (deg === 0) queue.push(code);
  });

  const visited = new Set<string>();
  while (queue.length > 0) {
    const curr = queue.shift()!;
    visited.add(curr);
    const node = nodes.get(curr);
    if (!node) continue;
    node.succs.forEach((succCode) => {
      const nextDeg = (inDegree.get(succCode) ?? 0) - 1;
      inDegree.set(succCode, nextDeg);
      if (nextDeg === 0) queue.push(succCode);
    });
  }

  const cycleTaskCodes = Array.from(nodes.keys()).filter((code) => !visited.has(code));
  return {
    cycleDetected: cycleTaskCodes.length > 0,
    cycleTaskCodes,
  };
}

export function computeTaskTimesheetHours(
  task: WBSTask,
  globalTimesheets: TimesheetEntry[]
): number {
  const cleanTaskName = task.name?.trim().toLowerCase() || '';
  const cleanTaskCode = task.code?.trim().toLowerCase() || '';

  return globalTimesheets
    .filter((e) => {
      if (!e || e.isDeleted || e.status !== 'approved') return false;
      if (task.projectId && e.projectId && e.projectId !== task.projectId) return false;
      const matchId = Boolean(e.taskId && (e.taskId === task.id || e.taskId === task.code));
      const eName = e.taskName ? e.taskName.trim().toLowerCase() : '';
      const matchName = Boolean(
        eName &&
          cleanTaskName &&
          (eName === cleanTaskName || eName.includes(cleanTaskName) || cleanTaskName.includes(eName))
      );
      const matchCode = Boolean(cleanTaskCode && e.taskId?.trim().toLowerCase() === cleanTaskCode);
      return matchId || matchName || matchCode;
    })
    .reduce((sum, e) => sum + (Number(e.hours) || 0), 0);
}

export function calculateWbsCpm(
  tasks: WBSTask[],
  projectStartDate: string | Date,
  globalTimesheets: TimesheetEntry[] = []
): WbsCpmResult {
  if (tasks.length === 0) {
    return { tasksWithCpm: [], criticalPathIds: [], cycleDetected: false, cycleTaskCodes: [] };
  }

  const projStartDate =
    typeof projectStartDate === 'string' ? parseISODateSafe(projectStartDate) : projectStartDate;

  const getTaskDuration = (t: WBSTask): number => {
    if (t.isMilestone) return 0;
    if (t.durationDays && t.durationDays > 0) return t.durationDays;
    if (t.startDate && t.endDate) return calculateDaysDiff(t.startDate, t.endDate);
    return Math.max(1, Math.round((t.plannedHours || 8) / 8));
  };

  const nodes = new Map<string, CpmNode>();

  tasks.forEach((t) => {
    const duration = getTaskDuration(t);
    const parsedPreds: { code: string; type: DependencyType; lag: number }[] = [];

    if (t.predecessorLinks && t.predecessorLinks.length > 0) {
      t.predecessorLinks.forEach((link) => {
        const trimmed = link.taskCode.trim();
        if (trimmed) {
          parsedPreds.push({
            code: trimmed,
            type: link.type || 'FC',
            lag: link.lagDays || 0,
          });
        }
      });
    } else if (t.predecessorDetails && t.predecessorDetails.length > 0) {
      t.predecessorDetails.forEach((det) => {
        const trimmed = det.taskCode.trim();
        if (trimmed) {
          parsedPreds.push({
            code: trimmed,
            type: det.type || 'FC',
            lag: det.lagDays || 0,
          });
        }
      });
    } else if (t.predecessors && t.predecessors.length > 0) {
      t.predecessors.forEach((pStr) => {
        const trimmed = pStr.trim();
        if (trimmed) {
          parsedPreds.push({
            code: trimmed,
            type: t.dependencyType || 'FC',
            lag: t.lagDays || 0,
          });
        }
      });
    }

    nodes.set(t.code, {
      task: t,
      duration,
      es: 0,
      ef: duration,
      ls: 0,
      lf: 0,
      preds: parsedPreds,
      succs: [],
    });
  });

  nodes.forEach((node, code) => {
    node.preds.forEach((p) => {
      const parentNode = nodes.get(p.code);
      if (parentNode) parentNode.succs.push(code);
    });
  });

  const { cycleDetected, cycleTaskCodes } = detectCycles(nodes);

  // Forward Pass (acotado para evitar bucles infinitos ante ciclos)
  let changed = true;
  let iterations = 0;
  while (changed && iterations < tasks.length * 4) {
    changed = false;
    iterations++;

    nodes.forEach((node) => {
      let earlyStartCandidate = 0;
      if (node.preds.length === 0) {
        if (node.task.startDate) {
          const taskInit = parseISODateSafe(node.task.startDate);
          earlyStartCandidate = Math.max(
            0,
            Math.round((taskInit.getTime() - projStartDate.getTime()) / (1000 * 60 * 60 * 24))
          );
        }
      } else {
        let maxPredConstraint = 0;
        node.preds.forEach((p) => {
          const predNode = nodes.get(p.code);
          if (!predNode) return;
          const lag = p.lag || 0;
          let reqStart = 0;
          if (p.type === 'FC') reqStart = predNode.ef + lag;
          else if (p.type === 'CC') reqStart = predNode.es + lag;
          else if (p.type === 'FF') reqStart = predNode.ef + lag - node.duration;
          else if (p.type === 'CF') reqStart = predNode.es + lag - node.duration;
          maxPredConstraint = Math.max(maxPredConstraint, reqStart);
        });
        earlyStartCandidate = Math.max(0, maxPredConstraint);
      }

      const newEf = earlyStartCandidate + node.duration;
      if (node.es !== earlyStartCandidate || node.ef !== newEf) {
        node.es = earlyStartCandidate;
        node.ef = newEf;
        changed = true;
      }
    });
  }

  let projectMaxEf = 0;
  nodes.forEach((n) => {
    projectMaxEf = Math.max(projectMaxEf, n.ef);
  });

  // Backward Pass
  nodes.forEach((n) => {
    n.lf = projectMaxEf;
    n.ls = n.lf - n.duration;
  });

  changed = true;
  iterations = 0;
  while (changed && iterations < tasks.length * 4) {
    changed = false;
    iterations++;

    nodes.forEach((node) => {
      if (node.succs.length === 0) {
        node.lf = projectMaxEf;
        node.ls = node.lf - node.duration;
      } else {
        let minSuccLf = projectMaxEf;
        node.succs.forEach((succCode) => {
          const succNode = nodes.get(succCode);
          if (!succNode) return;
          const rel = succNode.preds.find((p) => p.code === node.task.code);
          const lag = rel?.lag || 0;
          const type = rel?.type || 'FC';
          let allowedFinish = projectMaxEf;
          if (type === 'FC') allowedFinish = succNode.ls - lag;
          else if (type === 'CC') allowedFinish = succNode.ls - lag + node.duration;
          else if (type === 'FF') allowedFinish = succNode.lf - lag;
          else if (type === 'CF') allowedFinish = succNode.lf - lag + node.duration;
          minSuccLf = Math.min(minSuccLf, allowedFinish);
        });

        const newLf = Math.max(node.ef, minSuccLf);
        const newLs = newLf - node.duration;
        if (node.lf !== newLf || node.ls !== newLs) {
          node.lf = newLf;
          node.ls = newLs;
          changed = true;
        }
      }
    });
  }

  const criticalPathIds: string[] = [];
  const tasksWithCpm: CalculatedTask[] = tasks.map((task) => {
    const node = nodes.get(task.code)!;
    const totalFloat = Math.max(0, node.ls - node.es);
    const isAutoCritical = totalFloat === 0;
    if (isAutoCritical) criticalPathIds.push(task.id);

    const computedStart = addDays(projStartDate, node.es);
    const computedEnd = addDays(projStartDate, node.ef);
    const timesheetHours = computeTaskTimesheetHours(task, globalTimesheets);
    const effectiveActualHours = Math.max(task.actualHours || 0, timesheetHours);
    const planned = task.plannedHours || node.duration * 8 || 40;
    const computedPctFromHours =
      planned > 0 ? Math.min(100, Math.round((effectiveActualHours / planned) * 100)) : 0;

    const effectiveProgressPct =
      task.progressMethod === 'hours' || !task.progressPct || task.progressPct === 0
        ? computedPctFromHours
        : Math.max(task.progressPct, computedPctFromHours);

    let effectiveStatus = task.status;
    if (effectiveProgressPct >= 100) effectiveStatus = 'completed';
    else if (effectiveProgressPct > 0 && effectiveStatus === 'pending') effectiveStatus = 'in_progress';

    return {
      ...task,
      actualHours: effectiveActualHours,
      progressPct: effectiveProgressPct,
      status: effectiveStatus,
      computedStart,
      computedEnd,
      computedDurationDays: node.duration,
      earlyStartDays: node.es,
      earlyFinishDays: node.ef,
      lateStartDays: node.ls,
      lateFinishDays: node.lf,
      totalFloatDays: totalFloat,
      autoIsCritical: isAutoCritical,
      isCriticalPath: isAutoCritical,
    };
  });

  return { tasksWithCpm, criticalPathIds, cycleDetected, cycleTaskCodes };
}
