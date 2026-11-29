import { DriveAuthError } from './googleDrive';
import { GoogleTask, GoogleTaskList, GoogleTaskStatus } from '../utils/tasksLogic';

const TASKS_API_BASE = 'https://tasks.googleapis.com/tasks/v1';

async function tasksFetchJson<T>(
  accessToken: string,
  url: string,
  init: RequestInit = {}
): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${accessToken}`);
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(url, { ...init, headers });

  if (res.status === 401) {
    throw new DriveAuthError('Google Tasks session expired. Please sign in with Google again.');
  }

  if (!res.ok) {
    const bodyText = await res.text().catch(() => '');
    let apiMessage = `Google Tasks API error (${res.status})`;
    try {
      const parsed = JSON.parse(bodyText);
      if (parsed?.error?.message) {
        apiMessage = parsed.error.message;
      }
    } catch {
      if (bodyText) apiMessage = bodyText.slice(0, 220);
    }
    throw new Error(apiMessage);
  }

  if (res.status === 204) {
    return undefined as T;
  }

  const text = await res.text();
  if (!text) return undefined as T;
  return JSON.parse(text) as T;
}

export async function listTaskLists(accessToken: string): Promise<GoogleTaskList[]> {
  const data = await tasksFetchJson<{ items?: GoogleTaskList[] }>(
    accessToken,
    `${TASKS_API_BASE}/users/@me/lists?maxResults=50`
  );
  return Array.isArray(data?.items) ? data.items : [];
}

export async function createTaskList(
  accessToken: string,
  title: string
): Promise<GoogleTaskList> {
  return tasksFetchJson<GoogleTaskList>(
    accessToken,
    `${TASKS_API_BASE}/users/@me/lists`,
    {
      method: 'POST',
      body: JSON.stringify({ title: title.trim() }),
    }
  );
}

export async function deleteTaskList(
  accessToken: string,
  taskListId: string
): Promise<void> {
  await tasksFetchJson<void>(
    accessToken,
    `${TASKS_API_BASE}/users/@me/lists/${encodeURIComponent(taskListId)}`,
    { method: 'DELETE' }
  );
}

export async function listTasksInList(
  accessToken: string,
  taskListId: string
): Promise<GoogleTask[]> {
  const params = new URLSearchParams({
    showCompleted: 'true',
    showHidden: 'true',
    maxResults: '100',
  });
  const data = await tasksFetchJson<{ items?: GoogleTask[] }>(
    accessToken,
    `${TASKS_API_BASE}/lists/${encodeURIComponent(taskListId)}/tasks?${params.toString()}`
  );
  return Array.isArray(data?.items) ? data.items : [];
}

export async function createTask(
  accessToken: string,
  taskListId: string,
  payload: {
    title: string;
    notes?: string;
    due?: string;
  }
): Promise<GoogleTask> {
  const body: Record<string, string> = {
    title: payload.title.trim(),
    status: 'needsAction',
  };
  if (payload.notes && payload.notes.trim()) {
    body.notes = payload.notes.trim();
  }
  if (payload.due) {
    body.due = payload.due;
  }

  return tasksFetchJson<GoogleTask>(
    accessToken,
    `${TASKS_API_BASE}/lists/${encodeURIComponent(taskListId)}/tasks`,
    {
      method: 'POST',
      body: JSON.stringify(body),
    }
  );
}

export async function updateTask(
  accessToken: string,
  taskListId: string,
  taskId: string,
  patch: {
    title?: string;
    notes?: string;
    due?: string | null;
    status?: GoogleTaskStatus;
    completed?: string | null;
  }
): Promise<GoogleTask> {
  const body: Record<string, unknown> = {};
  if (patch.title !== undefined) body.title = patch.title.trim();
  if (patch.notes !== undefined) body.notes = patch.notes;
  if (patch.due !== undefined) body.due = patch.due;
  if (patch.status !== undefined) {
    body.status = patch.status;
    if (patch.status === 'needsAction') {
      body.completed = null;
    } else if (patch.completed !== undefined) {
      body.completed = patch.completed;
    }
  }

  return tasksFetchJson<GoogleTask>(
    accessToken,
    `${TASKS_API_BASE}/lists/${encodeURIComponent(taskListId)}/tasks/${encodeURIComponent(taskId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(body),
    }
  );
}

export async function deleteTask(
  accessToken: string,
  taskListId: string,
  taskId: string
): Promise<void> {
  await tasksFetchJson<void>(
    accessToken,
    `${TASKS_API_BASE}/lists/${encodeURIComponent(taskListId)}/tasks/${encodeURIComponent(taskId)}`,
    { method: 'DELETE' }
  );
}

export async function clearCompletedTasks(
  accessToken: string,
  taskListId: string
): Promise<void> {
  await tasksFetchJson<void>(
    accessToken,
    `${TASKS_API_BASE}/lists/${encodeURIComponent(taskListId)}/clear`,
    { method: 'POST' }
  );
}
