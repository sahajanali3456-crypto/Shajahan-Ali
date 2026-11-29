import { Lang, Order, Product, UdharCustomer } from '../types/store';
import { STORE_INFO } from '../data/storeConfig';

export interface GoogleTaskList {
  id: string;
  title: string;
  updated?: string;
  selfLink?: string;
}

export type GoogleTaskStatus = 'needsAction' | 'completed';

export interface GoogleTask {
  id: string;
  title: string;
  notes?: string;
  status: GoogleTaskStatus;
  due?: string;
  completed?: string;
  updated?: string;
  position?: string;
  parent?: string;
  deleted?: boolean;
  hidden?: boolean;
}

export type TaskFilterMode = 'all' | 'pending' | 'overdue' | 'completed';

export interface TaskDraftInput {
  title: string;
  notes?: string;
  dueDateYmd?: string; // YYYY-MM-DD from <input type="date" />
}

export interface TaskDueEvaluation {
  hasDue: boolean;
  dateYmd: string;
  label: string;
  isOverdue: boolean;
  isDueToday: boolean;
}

export interface TaskListStats {
  total: number;
  pending: number;
  completed: number;
  overdue: number;
  dueToday: number;
}

/**
 * Converts a YYYY-MM-DD date string into strict RFC 3339 midnight UTC timestamp
 * required by the Google Tasks API `due` field.
 */
export function toGoogleTasksDueIso(dateYmd?: string | null): string | undefined {
  const trimmed = String(dateYmd || '').trim();
  if (!trimmed) return undefined;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return undefined;
  const [y, m, d] = trimmed.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d, 0, 0, 0, 0));
  if (
    Number.isNaN(dt.getTime()) ||
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() !== m - 1 ||
    dt.getUTCDate() !== d
  ) {
    return undefined;
  }
  return `${trimmed}T00:00:00.000Z`;
}

/**
 * Extracts YYYY-MM-DD from a Google Tasks RFC 3339 due timestamp.
 */
export function extractDueDateYmd(dueIso?: string | null): string {
  if (!dueIso) return '';
  const match = String(dueIso).match(/^(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : '';
}

/**
 * Evaluates due date status relative to `now` (date-only comparison, matching Google Tasks semantics).
 */
export function evaluateTaskDueDate(
  dueIso?: string | null,
  status: GoogleTaskStatus = 'needsAction',
  now: Date = new Date(),
  lang: Lang = 'en'
): TaskDueEvaluation {
  const ymd = extractDueDateYmd(dueIso);
  if (!ymd) {
    return {
      hasDue: false,
      dateYmd: '',
      label: lang === 'bn' ? 'কোনো নির্ধারিত তারিখ নেই' : 'No due date',
      isOverdue: false,
      isDueToday: false,
    };
  }

  const todayYmd = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;

  const isDueToday = ymd === todayYmd;
  const isOverdue = status !== 'completed' && ymd < todayYmd;

  if (isDueToday) {
    return {
      hasDue: true,
      dateYmd: ymd,
      label: lang === 'bn' ? `আজ (${ymd})` : `Today (${ymd})`,
      isOverdue: false,
      isDueToday: true,
    };
  }

  return {
    hasDue: true,
    dateYmd: ymd,
    label: isOverdue
      ? lang === 'bn'
        ? `মেয়াদোত্তীর্ণ · ${ymd}`
        : `Overdue · ${ymd}`
      : ymd,
    isOverdue,
    isDueToday: false,
  };
}

/**
 * Validates task title and optional due date before creating/updating in Google Tasks.
 */
export function validateTaskInput(input: TaskDraftInput): {
  valid: boolean;
  error?: string;
  normalizedTitle: string;
  normalizedNotes: string;
  dueIso?: string;
} {
  const normalizedTitle = String(input.title || '').trim();
  if (!normalizedTitle) {
    return {
      valid: false,
      error: 'Task title is required.',
      normalizedTitle: '',
      normalizedNotes: '',
    };
  }
  if (normalizedTitle.length > 200) {
    return {
      valid: false,
      error: 'Task title must be 200 characters or fewer.',
      normalizedTitle,
      normalizedNotes: String(input.notes || '').trim(),
    };
  }

  const rawDate = String(input.dueDateYmd || '').trim();
  const dueIso = rawDate ? toGoogleTasksDueIso(rawDate) : undefined;
  if (rawDate && !dueIso) {
    return {
      valid: false,
      error: 'Invalid due date format (expected YYYY-MM-DD).',
      normalizedTitle,
      normalizedNotes: String(input.notes || '').trim(),
    };
  }

  return {
    valid: true,
    normalizedTitle,
    normalizedNotes: String(input.notes || '').trim(),
    dueIso,
  };
}

/**
 * Sorts tasks: pending (`needsAction`) first (earliest due date first, then position),
 * followed by completed tasks (most recently completed first).
 */
export function sortGoogleTasks(tasks: GoogleTask[]): GoogleTask[] {
  return [...tasks]
    .filter((t) => !t.deleted)
    .sort((a, b) => {
      const aDone = a.status === 'completed' ? 1 : 0;
      const bDone = b.status === 'completed' ? 1 : 0;
      if (aDone !== bDone) return aDone - bDone;

      if (aDone === 0) {
        const aDue = extractDueDateYmd(a.due);
        const bDue = extractDueDateYmd(b.due);
        if (aDue && bDue && aDue !== bDue) return aDue.localeCompare(bDue);
        if (aDue && !bDue) return -1;
        if (!aDue && bDue) return 1;
        return String(a.position || '').localeCompare(String(b.position || ''));
      }

      const aComp = a.completed || a.updated || '';
      const bComp = b.completed || b.updated || '';
      return bComp.localeCompare(aComp);
    });
}

/**
 * Filters tasks by status mode and free-text query across title and notes.
 */
export function filterGoogleTasks(
  tasks: GoogleTask[],
  mode: TaskFilterMode,
  searchQuery: string,
  now: Date = new Date()
): GoogleTask[] {
  const q = String(searchQuery || '').trim().toLowerCase();
  return sortGoogleTasks(tasks).filter((task) => {
    if (mode === 'pending' && task.status === 'completed') return false;
    if (mode === 'completed' && task.status !== 'completed') return false;
    if (mode === 'overdue') {
      const due = evaluateTaskDueDate(task.due, task.status, now, 'en');
      if (!due.isOverdue) return false;
    }
    if (q) {
      const haystack = `${task.title || ''} ${task.notes || ''}`.toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
}

/**
 * Computes live summary counts for a task list.
 */
export function computeTaskListStats(
  tasks: GoogleTask[],
  now: Date = new Date()
): TaskListStats {
  const visible = tasks.filter((t) => !t.deleted);
  let pending = 0;
  let completed = 0;
  let overdue = 0;
  let dueToday = 0;

  for (const task of visible) {
    if (task.status === 'completed') {
      completed += 1;
    } else {
      pending += 1;
      const evalDue = evaluateTaskDueDate(task.due, task.status, now, 'en');
      if (evalDue.isOverdue) overdue += 1;
      if (evalDue.isDueToday) dueToday += 1;
    }
  }

  return {
    total: visible.length,
    pending,
    completed,
    overdue,
    dueToday,
  };
}

function getTodayYmd(now: Date = new Date()): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
}

/**
 * Store Quick Task Template 1: Low-Stock Restock Checklist.
 */
export function buildLowStockRestockTaskTemplate(
  lowStockProducts: Product[],
  lang: Lang,
  now: Date = new Date()
): TaskDraftInput {
  const count = lowStockProducts.length;
  const itemLines =
    count > 0
      ? lowStockProducts
          .slice(0, 12)
          .map(
            (p) =>
              `- [${p.sku}] ${lang === 'bn' ? p.nameBn : p.nameEn} (${p.unit}): ${p.stock} left`
          )
      : [lang === 'bn' ? '- সব পণ্য পর্যাপ্ত স্টকে আছে।' : '- All products are currently above low-stock threshold.'];

  return {
    title:
      lang === 'bn'
        ? `কম স্টক রিস্টক অর্ডার (${count} টি পণ্য)`
        : `Restock Low-Stock Items (${count} products)`,
    notes: [
      `${STORE_INFO.name} (${STORE_INFO.location})`,
      ...itemLines,
      count > 12 ? `... +${count - 12} more items` : '',
    ]
      .filter(Boolean)
      .join('\n'),
    dueDateYmd: getTodayYmd(now),
  };
}

/**
 * Store Quick Task Template 2: Pending Orders Dispatch Follow-up.
 */
export function buildPendingOrdersFollowupTaskTemplate(
  pendingOrders: Order[],
  lang: Lang,
  now: Date = new Date()
): TaskDraftInput {
  const count = pendingOrders.length;
  const orderLines =
    count > 0
      ? pendingOrders
          .slice(0, 10)
          .map(
            (o) =>
              `- ${o.orderCode} | ${o.customerName} (${o.customerPhone}) — ₹${o.total.toFixed(0)} [${o.status}]`
          )
      : [lang === 'bn' ? '- কোনো পেন্ডিং অর্ডার বাকি নেই।' : '- No pending orders waiting right now.'];

  return {
    title:
      lang === 'bn'
        ? `পেন্ডিং অর্ডার প্যাকিং ও ডেলিভারি ফলো-আপ (${count} টি)`
        : `Dispatch Pending Store Orders (${count} open)`,
    notes: [
      `${STORE_INFO.name} — 30–60 Min Jathigram Delivery`,
      ...orderLines,
    ].join('\n'),
    dueDateYmd: getTodayYmd(now),
  };
}

/**
 * Store Quick Task Template 3: Udhar Khata (Credit Due) Collection Follow-up.
 */
export function buildUdharCollectionTaskTemplate(
  udharAccounts: UdharCustomer[],
  lang: Lang,
  now: Date = new Date()
): TaskDraftInput {
  const dueAccounts = udharAccounts
    .filter((c) => c.currentDue > 0)
    .sort((a, b) => b.currentDue - a.currentDue);
  const totalDue = dueAccounts.reduce((sum, c) => sum + c.currentDue, 0);

  const lines =
    dueAccounts.length > 0
      ? dueAccounts
          .slice(0, 10)
          .map(
            (c) =>
              `- ${c.name} (${c.phone}): ₹${c.currentDue.toFixed(0)}`
          )
      : [lang === 'bn' ? '- কোনো বাকি টাকা পাওনা নেই।' : '- No outstanding Udhar balances today.'];

  return {
    title:
      lang === 'bn'
        ? `উধার খাতা বাকি আদায় (মোট ₹${totalDue.toFixed(0)})`
        : `Udhar Khata Collection Follow-up (₹${totalDue.toFixed(0)} due)`,
    notes: [
      `${STORE_INFO.name} — Official UPI: ${STORE_INFO.upiId}`,
      ...lines,
    ].join('\n'),
    dueDateYmd: getTodayYmd(now),
  };
}

/**
 * Store Quick Task Template 4: Expiring Stock Shelf Audit.
 */
export function buildExpiringStockAuditTaskTemplate(
  expiringProducts: Product[],
  lang: Lang,
  now: Date = new Date()
): TaskDraftInput {
  const count = expiringProducts.length;
  const lines =
    count > 0
      ? expiringProducts
          .slice(0, 12)
          .map(
            (p) =>
              `- [${p.sku}] ${lang === 'bn' ? p.nameBn : p.nameEn} · Batch ${p.batchNo} · Exp: ${p.expiryDate} (Qty: ${p.stock})`
          )
      : [lang === 'bn' ? '- আগামী ৪৫ দিনে কোনো পণ্যের মেয়াদ শেষ হচ্ছে না।' : '- No items expiring within the next 45 days.'];

  return {
    title:
      lang === 'bn'
        ? `মেয়াদোত্তীর্ণ পণ্যের শেলফ অডিট (${count} টি)`
        : `Shelf Expiry Audit (${count} products)`,
    notes: [
      `${STORE_INFO.name} — Verify batch dates & clearance offers`,
      ...lines,
    ].join('\n'),
    dueDateYmd: getTodayYmd(now),
  };
}
