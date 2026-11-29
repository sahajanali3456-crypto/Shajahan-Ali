import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  AlertCircle,
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Circle,
  Clock,
  Edit3,
  FolderPlus,
  ListChecks,
  ListTodo,
  Loader2,
  LogOut,
  Package,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  ShoppingBag,
  Sparkles,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import {
  clearGoogleDriveAccessToken,
  DriveAuthError,
  getGoogleDriveAccessToken,
  initGoogleDriveAuth,
  signInWithGoogleDrive,
} from '../../lib/googleDrive';
import {
  clearCompletedTasks,
  createTask,
  createTaskList,
  deleteTask,
  deleteTaskList,
  listTaskLists,
  listTasksInList,
  updateTask,
} from '../../lib/googleTasks';
import { isExpiringSoon } from '../../utils/storeLogic';
import {
  buildExpiringStockAuditTaskTemplate,
  buildLowStockRestockTaskTemplate,
  buildPendingOrdersFollowupTaskTemplate,
  buildUdharCollectionTaskTemplate,
  computeTaskListStats,
  evaluateTaskDueDate,
  extractDueDateYmd,
  filterGoogleTasks,
  GoogleTask,
  GoogleTaskList,
  TaskDraftInput,
  TaskFilterMode,
  validateTaskInput,
} from '../../utils/tasksLogic';
import { GoogleSignInButton } from '../shared/GoogleSignInButton';

type PendingTaskMutation =
  | {
      kind: 'create-task';
      listId: string;
      listTitle: string;
      draft: TaskDraftInput;
      dueIso?: string;
    }
  | {
      kind: 'update-task';
      listId: string;
      taskId: string;
      title: string;
      notes: string;
      dueIso?: string | null;
    }
  | {
      kind: 'toggle-status';
      listId: string;
      task: GoogleTask;
      nextStatus: 'completed' | 'needsAction';
    }
  | {
      kind: 'delete-task';
      listId: string;
      task: GoogleTask;
    }
  | {
      kind: 'create-list';
      title: string;
    }
  | {
      kind: 'delete-list';
      list: GoogleTaskList;
    }
  | {
      kind: 'clear-completed';
      listId: string;
      listTitle: string;
      completedCount: number;
    };

export const GoogleTasksPanel: React.FC = () => {
  const {
    lang,
    products,
    orders,
    udharAccounts,
    notify,
  } = useStore();

  const [authUser, setAuthUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(() => getGoogleDriveAccessToken());
  const [authInitialized, setAuthInitialized] = useState(false);
  const [needsAuth, setNeedsAuth] = useState<boolean>(() => !getGoogleDriveAccessToken());
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  const [taskLists, setTaskLists] = useState<GoogleTaskList[]>([]);
  const [activeListId, setActiveListId] = useState<string>('');
  const [tasks, setTasks] = useState<GoogleTask[]>([]);
  const [loadingLists, setLoadingLists] = useState(false);
  const [loadingTasks, setLoadingTasks] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const [filterMode, setFilterMode] = useState<TaskFilterMode>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Create Task form
  const [showNewTaskForm, setShowNewTaskForm] = useState(false);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskNotes, setNewTaskNotes] = useState('');
  const [newTaskDue, setNewTaskDue] = useState('');

  // Edit Task inline state
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [editDue, setEditDue] = useState('');

  // New Task List form
  const [showNewListInput, setShowNewListInput] = useState(false);
  const [newListTitle, setNewListTitle] = useState('');

  // Mandatory Explicit Confirmation Modal before every mutating Google Tasks API call
  const [pendingMutation, setPendingMutation] = useState<PendingTaskMutation | null>(null);
  const [isMutating, setIsMutating] = useState(false);

  const lowStockProducts = useMemo(
    () => products.filter((p) => p.stock <= p.lowStockThreshold),
    [products]
  );

  const pendingOrders = useMemo(
    () => orders.filter((o) => o.status !== 'Delivered' && o.status !== 'Cancelled'),
    [orders]
  );

  const expiringProducts = useMemo(
    () =>
      products.filter((p) => {
        const res = isExpiringSoon(p.expiryDate, new Date(), 45);
        return res.expired || res.expiringSoon;
      }),
    [products]
  );

  const activeList = useMemo(
    () => taskLists.find((l) => l.id === activeListId) || null,
    [activeListId, taskLists]
  );

  const stats = useMemo(() => computeTaskListStats(tasks), [tasks]);
  const visibleTasks = useMemo(
    () => filterGoogleTasks(tasks, filterMode, searchQuery),
    [filterMode, searchQuery, tasks]
  );

  const handleApiError = useCallback(
    (err: unknown) => {
      if (err instanceof DriveAuthError) {
        clearGoogleDriveAccessToken();
        setAccessToken(null);
        setNeedsAuth(true);
        setErrorBanner(
          lang === 'bn'
            ? 'Google Tasks সেশনের মেয়াদ শেষ হয়েছে। আবার Google দিয়ে সাইন ইন করুন।'
            : 'Google Tasks session expired. Please sign in with Google again.'
        );
        return;
      }
      const message =
        err instanceof Error
          ? err.message
          : lang === 'bn'
            ? 'Google Tasks অনুরোধ ব্যর্থ হয়েছে।'
            : 'Google Tasks request failed.';
      setErrorBanner(message);
    },
    [lang]
  );

  const fetchTasksForList = useCallback(
    async (token: string, listId: string) => {
      if (!listId) {
        setTasks([]);
        return;
      }
      setLoadingTasks(true);
      setErrorBanner(null);
      try {
        const items = await listTasksInList(token, listId);
        setTasks(items);
      } catch (err) {
        handleApiError(err);
      } finally {
        setLoadingTasks(false);
      }
    },
    [handleApiError]
  );

  const fetchListsAndInitialTasks = useCallback(
    async (token: string, preferredListId?: string) => {
      setLoadingLists(true);
      setErrorBanner(null);
      try {
        const lists = await listTaskLists(token);
        setTaskLists(lists);
        const targetId =
          (preferredListId && lists.some((l) => l.id === preferredListId)
            ? preferredListId
            : lists[0]?.id) || '';
        setActiveListId(targetId);
        if (targetId) {
          await fetchTasksForList(token, targetId);
        } else {
          setTasks([]);
        }
      } catch (err) {
        handleApiError(err);
      } finally {
        setLoadingLists(false);
      }
    },
    [fetchTasksForList, handleApiError]
  );

  useEffect(() => {
    const unsub = initGoogleDriveAuth((user, token) => {
      setAuthUser(user);
      setAccessToken(token);
      setNeedsAuth(!user || !token);
      setAuthInitialized(true);
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (authInitialized && accessToken && !needsAuth) {
      fetchListsAndInitialTasks(accessToken, activeListId || undefined);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authInitialized, accessToken, needsAuth]);

  const handleGoogleSignIn = async () => {
    setIsLoggingIn(true);
    setErrorBanner(null);
    try {
      const result = await signInWithGoogleDrive();
      setAuthUser(result.user);
      setAccessToken(result.accessToken);
      setNeedsAuth(false);
      notify(
        lang === 'bn'
          ? `Google Tasks সংযুক্ত হয়েছে (${result.user.email || result.user.displayName})`
          : `Connected Google Tasks (${result.user.email || result.user.displayName})`,
        'success'
      );
      await fetchListsAndInitialTasks(result.accessToken);
    } catch (err) {
      handleApiError(err);
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleDisconnect = () => {
    clearGoogleDriveAccessToken();
    setAccessToken(null);
    setNeedsAuth(true);
    setTaskLists([]);
    setActiveListId('');
    setTasks([]);
    setEditingTaskId(null);
    notify(
      lang === 'bn' ? 'Google Tasks সেশন সংযোগ বিচ্ছিন্ন হয়েছে।' : 'Disconnected Google Tasks session.',
      'success'
    );
  };

  const handleSelectList = async (listId: string) => {
    setActiveListId(listId);
    setEditingTaskId(null);
    if (accessToken) {
      await fetchTasksForList(accessToken, listId);
    }
  };

  const queueCreateTaskFromDraft = (draft: TaskDraftInput) => {
    if (!activeList) {
      notify(
        lang === 'bn' ? 'প্রথমে একটি টাস্ক লিস্ট নির্বাচন করুন।' : 'Please select a task list first.',
        'warning'
      );
      return;
    }
    const validation = validateTaskInput(draft);
    if (!validation.valid) {
      notify(validation.error || 'Invalid task details.', 'warning');
      return;
    }
    setPendingMutation({
      kind: 'create-task',
      listId: activeList.id,
      listTitle: activeList.title,
      draft: {
        title: validation.normalizedTitle,
        notes: validation.normalizedNotes,
        dueDateYmd: draft.dueDateYmd,
      },
      dueIso: validation.dueIso,
    });
  };

  const handleSubmitNewTask = (e: React.FormEvent) => {
    e.preventDefault();
    queueCreateTaskFromDraft({
      title: newTaskTitle,
      notes: newTaskNotes,
      dueDateYmd: newTaskDue,
    });
  };

  const handleOpenEditTask = (task: GoogleTask) => {
    setEditingTaskId(task.id);
    setEditTitle(task.title || '');
    setEditNotes(task.notes || '');
    setEditDue(extractDueDateYmd(task.due));
  };

  const handleSubmitEditTask = (e: React.FormEvent, taskId: string) => {
    e.preventDefault();
    if (!activeList) return;
    const validation = validateTaskInput({
      title: editTitle,
      notes: editNotes,
      dueDateYmd: editDue,
    });
    if (!validation.valid) {
      notify(validation.error || 'Invalid task input.', 'warning');
      return;
    }
    setPendingMutation({
      kind: 'update-task',
      listId: activeList.id,
      taskId,
      title: validation.normalizedTitle,
      notes: validation.normalizedNotes,
      dueIso: validation.dueIso ?? null,
    });
  };

  const handleSubmitNewList = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newListTitle.trim();
    if (!trimmed) {
      notify(
        lang === 'bn' ? 'টাস্ক লিস্টের নাম লিখুন।' : 'Please enter a task list title.',
        'warning'
      );
      return;
    }
    setPendingMutation({ kind: 'create-list', title: trimmed });
  };

  const executeConfirmedMutation = async () => {
    if (!pendingMutation || !accessToken) return;
    setIsMutating(true);
    setErrorBanner(null);
    try {
      switch (pendingMutation.kind) {
        case 'create-task': {
          await createTask(accessToken, pendingMutation.listId, {
            title: pendingMutation.draft.title,
            notes: pendingMutation.draft.notes,
            due: pendingMutation.dueIso,
          });
          setNewTaskTitle('');
          setNewTaskNotes('');
          setNewTaskDue('');
          setShowNewTaskForm(false);
          notify(
            lang === 'bn'
              ? 'Google Tasks-এ নতুন টাস্ক যোগ হয়েছে।'
              : 'Task created in Google Tasks.',
            'success'
          );
          await fetchTasksForList(accessToken, pendingMutation.listId);
          break;
        }
        case 'update-task': {
          await updateTask(accessToken, pendingMutation.listId, pendingMutation.taskId, {
            title: pendingMutation.title,
            notes: pendingMutation.notes,
            due: pendingMutation.dueIso,
          });
          setEditingTaskId(null);
          notify(
            lang === 'bn' ? 'টাস্ক আপডেট হয়েছে।' : 'Task updated in Google Tasks.',
            'success'
          );
          await fetchTasksForList(accessToken, pendingMutation.listId);
          break;
        }
        case 'toggle-status': {
          await updateTask(accessToken, pendingMutation.listId, pendingMutation.task.id, {
            status: pendingMutation.nextStatus,
            completed:
              pendingMutation.nextStatus === 'completed' ? new Date().toISOString() : null,
          });
          notify(
            pendingMutation.nextStatus === 'completed'
              ? lang === 'bn'
                ? 'টাস্ক সম্পন্ন হিসেবে চিহ্নিত হয়েছে।'
                : 'Task marked as completed.'
              : lang === 'bn'
                ? 'টাস্ক পুনরায় খোলা হয়েছে।'
                : 'Task reopened.',
            'success'
          );
          await fetchTasksForList(accessToken, pendingMutation.listId);
          break;
        }
        case 'delete-task': {
          await deleteTask(accessToken, pendingMutation.listId, pendingMutation.task.id);
          if (editingTaskId === pendingMutation.task.id) setEditingTaskId(null);
          notify(
            lang === 'bn' ? 'টাস্ক মুছে ফেলা হয়েছে।' : 'Task deleted from Google Tasks.',
            'success'
          );
          await fetchTasksForList(accessToken, pendingMutation.listId);
          break;
        }
        case 'create-list': {
          const created = await createTaskList(accessToken, pendingMutation.title);
          setNewListTitle('');
          setShowNewListInput(false);
          notify(
            lang === 'bn'
              ? `নতুন টাস্ক লিস্ট তৈরি হয়েছে: ${created.title}`
              : `Created task list: ${created.title}`,
            'success'
          );
          await fetchListsAndInitialTasks(accessToken, created.id);
          break;
        }
        case 'delete-list': {
          await deleteTaskList(accessToken, pendingMutation.list.id);
          notify(
            lang === 'bn'
              ? `টাস্ক লিস্ট মুছে ফেলা হয়েছে: ${pendingMutation.list.title}`
              : `Deleted task list: ${pendingMutation.list.title}`,
            'success'
          );
          await fetchListsAndInitialTasks(accessToken);
          break;
        }
        case 'clear-completed': {
          await clearCompletedTasks(accessToken, pendingMutation.listId);
          notify(
            lang === 'bn'
              ? 'সম্পন্ন টাস্কগুলো পরিষ্কার করা হয়েছে।'
              : 'Cleared completed tasks from list.',
            'success'
          );
          await fetchTasksForList(accessToken, pendingMutation.listId);
          break;
        }
      }
      setPendingMutation(null);
    } catch (err) {
      handleApiError(err);
      setPendingMutation(null);
    } finally {
      setIsMutating(false);
    }
  };

  return (
    <div className="space-y-4" data-testid="tasks-panel">
      {/* Header Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-[#F0FDF4] via-white to-[#F0FDF4] border border-emerald-200 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-xl bg-emerald-100 border border-emerald-200 text-[#15803D] flex items-center justify-center shrink-0">
            <ListTodo className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-lg font-extrabold text-[#14532D] tracking-tight">
              {lang === 'bn'
                ? 'Google Tasks — স্টোর টু-ডু ও চেকলিস্ট'
                : 'Google Tasks — Store To-Dos & Checklists'}
            </h2>
            <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
              {lang === 'bn'
                ? 'দোকানের রিস্টক, পেন্ডিং অর্ডার ফলো-আপ, উধার আদায় এবং মেয়াদোত্তীর্ণ পণ্যের অডিট টাস্ক সরাসরি Google Tasks-এ ম্যানেজ করুন।'
                : 'Organize restock lists, pending order follow-ups, Udhar collection reminders, and expiry audits synced with Google Tasks.'}
            </p>
          </div>
        </div>

        {!needsAuth && authUser && (
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => accessToken && fetchListsAndInitialTasks(accessToken, activeListId)}
              disabled={loadingLists || loadingTasks}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-white px-3 py-2 text-xs font-bold text-[#14532D] hover:bg-emerald-50 disabled:opacity-50"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${loadingLists || loadingTasks ? 'animate-spin' : ''}`}
              />
              <span>{lang === 'bn' ? 'রিফ্রেশ' : 'Refresh'}</span>
            </button>
            <button
              type="button"
              onClick={handleDisconnect}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-600 hover:text-red-600 hover:border-red-200"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>{lang === 'bn' ? 'সংযোগ বিচ্ছিন্ন' : 'Disconnect'}</span>
            </button>
          </div>
        )}
      </div>

      {/* Error Banner */}
      {errorBanner && (
        <div
          role="alert"
          className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 flex items-start justify-between gap-3 text-xs text-red-800"
        >
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <span>{errorBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorBanner(null)}
            className="text-red-500 hover:text-red-700"
            aria-label="Dismiss error"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Auth Gate */}
      {needsAuth || !accessToken ? (
        <div
          data-testid="tasks-auth-gate"
          className="rounded-2xl bg-white border border-slate-200 p-6 sm:p-10 text-center max-w-xl mx-auto space-y-5 shadow-sm"
        >
          <div className="w-14 h-14 mx-auto rounded-2xl bg-[#F0FDF4] border border-emerald-200 text-[#15803D] flex items-center justify-center">
            <ListChecks className="w-7 h-7" />
          </div>
          <div className="space-y-1.5">
            <h3 className="text-lg font-extrabold text-slate-900">
              {lang === 'bn'
                ? 'Google Tasks সংযুক্ত করতে Google দিয়ে সাইন ইন করুন'
                : 'Sign in with Google to Connect Google Tasks'}
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed max-w-md mx-auto">
              {lang === 'bn'
                ? 'আপনার দোকানের দৈনিক টাস্ক লিস্ট, রিস্টক রিমাইন্ডার এবং বাকি আদায়ের চেকলিস্ট সিঙ্ক করুন। প্রতিটি টাস্ক তৈরি, পরিবর্তন বা মুছার আগে আপনার অনুমতি নেওয়া হবে।'
                : 'View and organize store to-do lists, restock checklists, and Udhar collection reminders. Every task creation, update, completion, or deletion requires explicit confirmation.'}
            </p>
          </div>

          <div className="flex justify-center pt-1">
            <GoogleSignInButton
              onClick={handleGoogleSignIn}
              loading={isLoggingIn}
              label={lang === 'bn' ? 'Google দিয়ে সাইন ইন করুন' : 'Sign in with Google'}
              testId="tasks-google-signin-btn"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-3 border-t border-slate-100 text-left">
            <div className="rounded-xl bg-[#F0FDF4] p-3">
              <div className="text-xs font-bold text-[#14532D]">
                {lang === 'bn' ? 'স্টোর টাস্ক লিস্ট' : 'Store Task Lists'}
              </div>
              <div className="text-[11px] text-slate-600 mt-0.5">
                {lang === 'bn'
                  ? 'একাধিক লিস্ট ও ডেডলাইন ট্র্যাক করুন'
                  : 'Manage multiple lists & due dates'}
              </div>
            </div>
            <div className="rounded-xl bg-[#F0FDF4] p-3">
              <div className="text-xs font-bold text-[#14532D]">
                {lang === 'bn' ? '১-ক্লিক স্টোর চেকলিস্ট' : '1-Click Store Checklists'}
              </div>
              <div className="text-[11px] text-slate-600 mt-0.5">
                {lang === 'bn'
                  ? 'রিস্টক, পেন্ডিং অর্ডার ও উধার টাস্ক'
                  : 'Restock, orders, Udhar & expiry'}
              </div>
            </div>
            <div className="rounded-xl bg-[#F0FDF4] p-3">
              <div className="text-xs font-bold text-[#14532D]">
                {lang === 'bn' ? 'নিরাপদ কনফার্মেশন' : 'Safe Confirmations'}
              </div>
              <div className="text-[11px] text-slate-600 mt-0.5">
                {lang === 'bn'
                  ? 'প্রতিটি পরিবর্তনের আগে যাচাই'
                  : 'Explicit approval before changes'}
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* Connected Tasks Workspace */
        <div className="space-y-4">
          {/* Account & KPI Strip */}
          <div className="rounded-xl bg-white border border-slate-200 p-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-bold text-slate-900 truncate">
                  {authUser?.displayName || 'Google Account'}
                </div>
                <div className="text-[11px] text-slate-500 truncate">{authUser?.email}</div>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
              <span className="rounded-lg bg-slate-100 text-slate-700 px-2.5 py-1 font-mono">
                {lang === 'bn' ? 'মোট' : 'Total'}: {stats.total}
              </span>
              <span className="rounded-lg bg-emerald-50 text-[#14532D] border border-emerald-200 px-2.5 py-1 font-mono">
                {lang === 'bn' ? 'বাকি' : 'Pending'}: {stats.pending}
              </span>
              {stats.overdue > 0 && (
                <span className="rounded-lg bg-red-50 text-red-700 border border-red-200 px-2.5 py-1 font-mono">
                  {lang === 'bn' ? 'মেয়াদোত্তীর্ণ' : 'Overdue'}: {stats.overdue}
                </span>
              )}
              <span className="rounded-lg bg-slate-50 text-slate-600 border border-slate-200 px-2.5 py-1 font-mono">
                {lang === 'bn' ? 'সম্পন্ন' : 'Done'}: {stats.completed}
              </span>
            </div>
          </div>

          {/* 1-Click Shajahan Mini Super Store Quick Task Generators */}
          <div className="rounded-xl bg-[#F0FDF4] border border-emerald-200 p-3.5 space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-extrabold text-[#14532D]">
              <Sparkles className="w-4 h-4 text-[#15803D]" />
              <span>
                {lang === 'bn'
                  ? '১-ক্লিক স্টোর চেকলিস্ট টাস্ক তৈরি করুন'
                  : '1-Click Store Action Checklists'}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2">
              <button
                type="button"
                onClick={() =>
                  queueCreateTaskFromDraft(
                    buildLowStockRestockTaskTemplate(lowStockProducts, lang)
                  )
                }
                className="flex items-center gap-2 rounded-xl bg-white border border-emerald-200 px-3 py-2 text-left text-xs font-bold text-[#14532D] hover:bg-emerald-50 transition-colors"
              >
                <Package className="w-4 h-4 text-[#15803D] shrink-0" />
                <span className="truncate">
                  {lang === 'bn'
                    ? `রিস্টক চেকলিস্ট (${lowStockProducts.length})`
                    : `Restock List (${lowStockProducts.length})`}
                </span>
              </button>

              <button
                type="button"
                onClick={() =>
                  queueCreateTaskFromDraft(
                    buildPendingOrdersFollowupTaskTemplate(pendingOrders, lang)
                  )
                }
                className="flex items-center gap-2 rounded-xl bg-white border border-emerald-200 px-3 py-2 text-left text-xs font-bold text-[#14532D] hover:bg-emerald-50 transition-colors"
              >
                <ShoppingBag className="w-4 h-4 text-[#15803D] shrink-0" />
                <span className="truncate">
                  {lang === 'bn'
                    ? `পেন্ডিং অর্ডার (${pendingOrders.length})`
                    : `Pending Orders (${pendingOrders.length})`}
                </span>
              </button>

              <button
                type="button"
                onClick={() =>
                  queueCreateTaskFromDraft(
                    buildUdharCollectionTaskTemplate(udharAccounts, lang)
                  )
                }
                className="flex items-center gap-2 rounded-xl bg-white border border-emerald-200 px-3 py-2 text-left text-xs font-bold text-[#14532D] hover:bg-emerald-50 transition-colors"
              >
                <Wallet className="w-4 h-4 text-[#15803D] shrink-0" />
                <span className="truncate">
                  {lang === 'bn' ? 'উধার খাতা আদায়' : 'Udhar Collection'}
                </span>
              </button>

              <button
                type="button"
                onClick={() =>
                  queueCreateTaskFromDraft(
                    buildExpiringStockAuditTaskTemplate(expiringProducts, lang)
                  )
                }
                className="flex items-center gap-2 rounded-xl bg-white border border-emerald-200 px-3 py-2 text-left text-xs font-bold text-[#14532D] hover:bg-emerald-50 transition-colors"
              >
                <Clock className="w-4 h-4 text-[#EA580C] shrink-0" />
                <span className="truncate">
                  {lang === 'bn'
                    ? `মেয়াদ অডিট (${expiringProducts.length})`
                    : `Expiry Audit (${expiringProducts.length})`}
                </span>
              </button>
            </div>
          </div>

          {/* Two-Column Split: Task Lists Sidebar + Active List Tasks */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Task Lists Sidebar */}
            <div className="lg:col-span-4 rounded-2xl bg-white border border-slate-200 p-3.5 space-y-3 h-fit">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                  {lang === 'bn' ? 'টাস্ক লিস্ট সমূহ' : 'Task Lists'}
                </span>
                <button
                  type="button"
                  onClick={() => setShowNewListInput((prev) => !prev)}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#F0FDF4] border border-emerald-200 px-2.5 py-1 text-[11px] font-bold text-[#14532D] hover:bg-emerald-100"
                >
                  <FolderPlus className="w-3.5 h-3.5" />
                  <span>{lang === 'bn' ? 'নতুন লিস্ট' : 'New List'}</span>
                </button>
              </div>

              {showNewListInput && (
                <form onSubmit={handleSubmitNewList} className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={newListTitle}
                    onChange={(e) => setNewListTitle(e.target.value)}
                    placeholder={lang === 'bn' ? 'যেমন: দৈনিক রিস্টক' : 'e.g. Daily Store Restock'}
                    className="flex-1 min-w-0 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs focus:border-[#15803D] focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="rounded-lg bg-[#15803D] px-2.5 py-1.5 text-xs font-bold text-white hover:bg-[#14532D]"
                  >
                    {lang === 'bn' ? 'যোগ' : 'Add'}
                  </button>
                </form>
              )}

              {loadingLists ? (
                <div className="py-6 flex items-center justify-center gap-2 text-xs text-slate-500">
                  <Loader2 className="w-4 h-4 animate-spin text-[#15803D]" />
                  <span>{lang === 'bn' ? 'লিস্ট লোড হচ্ছে...' : 'Loading lists...'}</span>
                </div>
              ) : taskLists.length === 0 ? (
                <div className="py-6 text-center text-xs text-slate-500">
                  {lang === 'bn' ? 'কোনো টাস্ক লিস্ট পাওয়া যায়নি।' : 'No task lists found.'}
                </div>
              ) : (
                <div className="space-y-1">
                  {taskLists.map((list, idx) => {
                    const selected = list.id === activeListId;
                    return (
                      <div
                        key={list.id}
                        className={`flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs font-bold transition-colors ${
                          selected
                            ? 'bg-[#15803D] text-white'
                            : 'text-slate-700 hover:bg-[#F0FDF4] hover:text-[#14532D]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => handleSelectList(list.id)}
                          className="flex items-center gap-2 flex-1 min-w-0 text-left"
                        >
                          <ListTodo className="w-4 h-4 shrink-0" />
                          <span className="truncate">{list.title}</span>
                        </button>
                        {idx > 0 && (
                          <button
                            type="button"
                            onClick={() => setPendingMutation({ kind: 'delete-list', list })}
                            title={lang === 'bn' ? 'লিস্ট মুছুন' : 'Delete list'}
                            className={`p-1 rounded-md ${
                              selected
                                ? 'text-white/80 hover:text-white hover:bg-white/15'
                                : 'text-slate-400 hover:text-red-600 hover:bg-red-50'
                            }`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Active Task List Main Pane */}
            <div className="lg:col-span-8 rounded-2xl bg-white border border-slate-200 p-4 space-y-4">
              {/* List Header + Add Task + Clear Completed */}
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">
                    {activeList?.title || (lang === 'bn' ? 'টাস্ক লিস্ট' : 'Tasks')}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    {lang === 'bn'
                      ? `${stats.pending} টি বাকি · ${stats.completed} টি সম্পন্ন`
                      : `${stats.pending} pending · ${stats.completed} completed`}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {stats.completed > 0 && activeList && (
                    <button
                      type="button"
                      onClick={() =>
                        setPendingMutation({
                          kind: 'clear-completed',
                          listId: activeList.id,
                          listTitle: activeList.title,
                          completedCount: stats.completed,
                        })
                      }
                      className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-red-50 hover:text-red-700 hover:border-red-200"
                    >
                      {lang === 'bn' ? 'সম্পন্ন মুছুন' : 'Clear Completed'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowNewTaskForm((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#15803D] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#14532D]"
                  >
                    <Plus className="w-4 h-4" />
                    <span>{lang === 'bn' ? 'নতুন টাস্ক' : 'Add Task'}</span>
                  </button>
                </div>
              </div>

              {/* Inline Create Task Form */}
              {showNewTaskForm && (
                <form
                  onSubmit={handleSubmitNewTask}
                  className="rounded-xl bg-[#F0FDF4] border border-emerald-200 p-3.5 space-y-3"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <input
                      type="text"
                      value={newTaskTitle}
                      onChange={(e) => setNewTaskTitle(e.target.value)}
                      placeholder={
                        lang === 'bn' ? 'টাস্কের শিরোনাম লিখুন...' : 'Task title (e.g. Order 20 bags Miniket Rice)'
                      }
                      className="sm:col-span-2 rounded-lg border border-emerald-200 bg-white px-3 py-2 text-xs font-semibold focus:border-[#15803D] focus:outline-none"
                      required
                    />
                    <input
                      type="date"
                      value={newTaskDue}
                      onChange={(e) => setNewTaskDue(e.target.value)}
                      className="rounded-lg border border-emerald-200 bg-white px-3 py-2 text-xs font-semibold focus:border-[#15803D] focus:outline-none"
                    />
                  </div>
                  <textarea
                    rows={2}
                    value={newTaskNotes}
                    onChange={(e) => setNewTaskNotes(e.target.value)}
                    placeholder={
                      lang === 'bn' ? 'অতিরিক্ত নোট (ঐচ্ছিক)...' : 'Notes / supplier phone / details (optional)...'
                    }
                    className="w-full rounded-lg border border-emerald-200 bg-white px-3 py-2 text-xs focus:border-[#15803D] focus:outline-none"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowNewTaskForm(false)}
                      className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-50"
                    >
                      {lang === 'bn' ? 'বাতিল' : 'Cancel'}
                    </button>
                    <button
                      type="submit"
                      className="rounded-lg bg-[#15803D] px-4 py-1.5 text-xs font-bold text-white hover:bg-[#14532D]"
                    >
                      {lang === 'bn' ? 'টাস্ক সংরক্ষণ করুন' : 'Save Task'}
                    </button>
                  </div>
                </form>
              )}

              {/* Filter Tabs + Search */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="inline-flex rounded-xl bg-slate-100 p-1 gap-1 w-fit">
                  {(
                    [
                      { id: 'all', labelEn: 'All', labelBn: 'সব' },
                      { id: 'pending', labelEn: 'Pending', labelBn: 'বাকি' },
                      { id: 'overdue', labelEn: 'Overdue', labelBn: 'মেয়াদোত্তীর্ণ' },
                      { id: 'completed', labelEn: 'Completed', labelBn: 'সম্পন্ন' },
                    ] as { id: TaskFilterMode; labelEn: string; labelBn: string }[]
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setFilterMode(f.id)}
                      className={`rounded-lg px-2.5 py-1 text-xs font-bold transition-colors ${
                        filterMode === f.id
                          ? 'bg-white text-[#14532D] shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {lang === 'bn' ? f.labelBn : f.labelEn}
                    </button>
                  ))}
                </div>

                <div className="relative flex-1 sm:max-w-xs">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={lang === 'bn' ? 'টাস্ক খুঁজুন...' : 'Search tasks...'}
                    className="w-full rounded-xl border border-slate-200 pl-8 pr-3 py-1.5 text-xs focus:border-[#15803D] focus:outline-none"
                  />
                </div>
              </div>

              {/* Task Items List */}
              {loadingTasks ? (
                <div className="py-10 flex items-center justify-center gap-2 text-xs text-slate-500">
                  <Loader2 className="w-5 h-5 animate-spin text-[#15803D]" />
                  <span>{lang === 'bn' ? 'টাস্ক লোড হচ্ছে...' : 'Loading tasks...'}</span>
                </div>
              ) : visibleTasks.length === 0 ? (
                <div className="py-10 text-center space-y-2 rounded-xl border border-dashed border-slate-200 bg-slate-50/50">
                  <ListChecks className="w-8 h-8 text-slate-300 mx-auto" />
                  <div className="text-xs font-bold text-slate-600">
                    {lang === 'bn' ? 'এই ফিল্টারে কোনো টাস্ক নেই।' : 'No tasks match this filter.'}
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  {visibleTasks.map((task) => {
                    const isDone = task.status === 'completed';
                    const dueInfo = evaluateTaskDueDate(task.due, task.status, new Date(), lang);
                    const isEditing = editingTaskId === task.id;

                    if (isEditing) {
                      return (
                        <form
                          key={task.id}
                          onSubmit={(e) => handleSubmitEditTask(e, task.id)}
                          className="rounded-xl border border-emerald-300 bg-[#F0FDF4] p-3 space-y-2.5"
                        >
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                            <input
                              type="text"
                              value={editTitle}
                              onChange={(e) => setEditTitle(e.target.value)}
                              className="sm:col-span-2 rounded-lg border border-emerald-200 bg-white px-2.5 py-1.5 text-xs font-bold"
                              required
                            />
                            <input
                              type="date"
                              value={editDue}
                              onChange={(e) => setEditDue(e.target.value)}
                              className="rounded-lg border border-emerald-200 bg-white px-2.5 py-1.5 text-xs font-semibold"
                            />
                          </div>
                          <textarea
                            rows={3}
                            value={editNotes}
                            onChange={(e) => setEditNotes(e.target.value)}
                            className="w-full rounded-lg border border-emerald-200 bg-white px-2.5 py-1.5 text-xs"
                          />
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingTaskId(null)}
                              className="rounded-lg border border-slate-200 bg-white px-3 py-1 text-xs font-bold text-slate-600"
                            >
                              {lang === 'bn' ? 'বাতিল' : 'Cancel'}
                            </button>
                            <button
                              type="submit"
                              className="rounded-lg bg-[#15803D] px-3 py-1 text-xs font-bold text-white"
                            >
                              {lang === 'bn' ? 'আপডেট করুন' : 'Update Task'}
                            </button>
                          </div>
                        </form>
                      );
                    }

                    return (
                      <div
                        key={task.id}
                        className={`rounded-xl border p-3 flex items-start gap-3 transition-colors ${
                          isDone
                            ? 'bg-slate-50 border-slate-200 opacity-75'
                            : dueInfo.isOverdue
                              ? 'bg-red-50/40 border-red-200'
                              : 'bg-white border-slate-200 hover:border-emerald-200'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() =>
                            activeList &&
                            setPendingMutation({
                              kind: 'toggle-status',
                              listId: activeList.id,
                              task,
                              nextStatus: isDone ? 'needsAction' : 'completed',
                            })
                          }
                          aria-label={isDone ? 'Mark pending' : 'Mark completed'}
                          className="mt-0.5 text-[#15803D] hover:scale-105 transition-transform shrink-0"
                        >
                          {isDone ? (
                            <CheckCircle2 className="w-5 h-5 text-[#15803D]" />
                          ) : (
                            <Circle className="w-5 h-5 text-slate-400 hover:text-[#15803D]" />
                          )}
                        </button>

                        <div className="flex-1 min-w-0 space-y-1">
                          <div
                            className={`text-sm font-bold leading-snug ${
                              isDone ? 'line-through text-slate-500' : 'text-slate-900'
                            }`}
                          >
                            {task.title}
                          </div>
                          {task.notes && (
                            <pre className="whitespace-pre-wrap font-sans text-xs text-slate-600 leading-relaxed">
                              {task.notes}
                            </pre>
                          )}
                          {dueInfo.hasDue && (
                            <div className="pt-0.5">
                              <span
                                className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-bold ${
                                  dueInfo.isOverdue
                                    ? 'bg-red-100 text-red-700'
                                    : dueInfo.isDueToday
                                      ? 'bg-amber-100 text-amber-800'
                                      : 'bg-emerald-50 text-[#14532D]'
                                }`}
                              >
                                <Calendar className="w-3 h-3" />
                                <span>{dueInfo.label}</span>
                              </span>
                            </div>
                          )}
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleOpenEditTask(task)}
                            title={lang === 'bn' ? 'এডিট করুন' : 'Edit task'}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-[#14532D] hover:bg-emerald-50"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              activeList &&
                              setPendingMutation({
                                kind: 'delete-task',
                                listId: activeList.id,
                                task,
                              })
                            }
                            title={lang === 'bn' ? 'মুছে ফেলুন' : 'Delete task'}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Explicit Confirmation Modal before ANY Google Tasks write/update/delete */}
      {pendingMutation && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          data-testid="tasks-confirm-modal"
        >
          <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl p-5 space-y-4">
            <div className="flex items-start gap-3">
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                  pendingMutation.kind === 'delete-task' ||
                  pendingMutation.kind === 'delete-list' ||
                  pendingMutation.kind === 'clear-completed'
                    ? 'bg-red-100 text-red-600'
                    : 'bg-emerald-100 text-[#15803D]'
                }`}
              >
                {pendingMutation.kind === 'delete-task' ||
                pendingMutation.kind === 'delete-list' ||
                pendingMutation.kind === 'clear-completed' ? (
                  <AlertTriangle className="w-5 h-5" />
                ) : (
                  <ShieldAlert className="w-5 h-5" />
                )}
              </div>
              <div className="space-y-1 min-w-0">
                <h4 className="text-sm font-extrabold text-slate-900">
                  {pendingMutation.kind === 'create-task' &&
                    (lang === 'bn'
                      ? 'Google Tasks-এ নতুন টাস্ক তৈরি করবেন?'
                      : 'Create Task in Google Tasks?')}
                  {pendingMutation.kind === 'update-task' &&
                    (lang === 'bn' ? 'টাস্ক আপডেট নিশ্চিত করুন' : 'Confirm Task Update')}
                  {pendingMutation.kind === 'toggle-status' &&
                    (pendingMutation.nextStatus === 'completed'
                      ? lang === 'bn'
                        ? 'টাস্কটি সম্পন্ন হিসেবে চিহ্নিত করবেন?'
                        : 'Mark Task as Completed?'
                      : lang === 'bn'
                        ? 'টাস্কটি পুনরায় চালু করবেন?'
                        : 'Reopen This Task?')}
                  {pendingMutation.kind === 'delete-task' &&
                    (lang === 'bn' ? 'টাস্ক স্থায়ীভাবে মুছবেন?' : 'Delete Task Permanently?')}
                  {pendingMutation.kind === 'create-list' &&
                    (lang === 'bn' ? 'নতুন টাস্ক লিস্ট তৈরি করবেন?' : 'Create New Task List?')}
                  {pendingMutation.kind === 'delete-list' &&
                    (lang === 'bn' ? 'টাস্ক লিস্ট মুছবেন?' : 'Delete Task List?')}
                  {pendingMutation.kind === 'clear-completed' &&
                    (lang === 'bn'
                      ? 'সব সম্পন্ন টাস্ক পরিষ্কার করবেন?'
                      : 'Clear All Completed Tasks?')}
                </h4>
                <p className="text-xs text-slate-600 leading-relaxed break-words">
                  {pendingMutation.kind === 'create-task' && (
                    <>
                      <strong>{pendingMutation.draft.title}</strong> ({pendingMutation.listTitle})
                    </>
                  )}
                  {pendingMutation.kind === 'update-task' && (
                    <>
                      <strong>{pendingMutation.title}</strong>
                    </>
                  )}
                  {pendingMutation.kind === 'toggle-status' && (
                    <>
                      <strong>{pendingMutation.task.title}</strong>
                    </>
                  )}
                  {pendingMutation.kind === 'delete-task' && (
                    <>
                      <strong>{pendingMutation.task.title}</strong>
                    </>
                  )}
                  {pendingMutation.kind === 'create-list' && (
                    <>
                      <strong>{pendingMutation.title}</strong>
                    </>
                  )}
                  {pendingMutation.kind === 'delete-list' && (
                    <>
                      <strong>{pendingMutation.list.title}</strong> —{' '}
                      {lang === 'bn'
                        ? 'এই লিস্টের সব টাস্ক মুছে যাবে।'
                        : 'All tasks inside this list will be removed.'}
                    </>
                  )}
                  {pendingMutation.kind === 'clear-completed' && (
                    <>
                      {lang === 'bn'
                        ? `"${pendingMutation.listTitle}" থেকে ${pendingMutation.completedCount} টি সম্পন্ন টাস্ক লুকানো/পরিষ্কার করা হবে।`
                        : `This will clear ${pendingMutation.completedCount} completed task(s) from "${pendingMutation.listTitle}".`}
                    </>
                  )}
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                disabled={isMutating}
                onClick={() => setPendingMutation(null)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                {lang === 'bn' ? 'বাতিল করুন' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={isMutating}
                onClick={executeConfirmedMutation}
                data-testid="tasks-confirm-submit-btn"
                className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white disabled:opacity-50 ${
                  pendingMutation.kind === 'delete-task' ||
                  pendingMutation.kind === 'delete-list' ||
                  pendingMutation.kind === 'clear-completed'
                    ? 'bg-red-600 hover:bg-red-700'
                    : 'bg-[#15803D] hover:bg-[#14532D]'
                }`}
              >
                {isMutating && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{lang === 'bn' ? 'নিশ্চিত করুন' : 'Confirm'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
