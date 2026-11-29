import { clearGoogleDriveAccessToken, DriveAuthError } from './googleDrive';
import {
  buildRfc2822RawEmail,
  ComposeEmailPayload,
  GmailMessageSummary,
  parseGmailMessageSummary,
  RawGmailMessage,
} from '../utils/gmailLogic';

const GMAIL_API_BASE = 'https://gmail.googleapis.com/gmail/v1/users/me';

export interface GmailProfile {
  emailAddress: string;
  messagesTotal: number;
  threadsTotal: number;
}

export interface GmailLabel {
  id: string;
  name: string;
  type?: string;
  messagesUnread?: number;
}

async function gmailFetch(
  url: string,
  accessToken: string,
  init: RequestInit = {}
): Promise<Response> {
  const headers = new Headers(init.headers || {});
  headers.set('Authorization', `Bearer ${accessToken}`);
  const response = await fetch(url, { ...init, headers });

  if (response.status === 401) {
    clearGoogleDriveAccessToken();
    throw new DriveAuthError('Google session expired. Please sign in with Google again.');
  }

  if (!response.ok) {
    let detail = `Gmail API error (${response.status})`;
    try {
      const errJson = (await response.json()) as { error?: { message?: string } };
      if (errJson?.error?.message) {
        detail = errJson.error.message;
      }
    } catch {
      // keep status detail
    }
    throw new Error(detail);
  }

  return response;
}

export async function getGmailProfile(accessToken: string): Promise<GmailProfile> {
  const res = await gmailFetch(`${GMAIL_API_BASE}/profile`, accessToken);
  const data = (await res.json()) as Partial<GmailProfile>;
  return {
    emailAddress: data.emailAddress || '',
    messagesTotal: Number(data.messagesTotal || 0),
    threadsTotal: Number(data.threadsTotal || 0),
  };
}

export async function listGmailLabels(accessToken: string): Promise<GmailLabel[]> {
  const res = await gmailFetch(`${GMAIL_API_BASE}/labels`, accessToken);
  const data = (await res.json()) as { labels?: GmailLabel[] };
  return Array.isArray(data.labels) ? data.labels : [];
}

/**
 * Lists recent Gmail messages and hydrates headers & snippets in parallel.
 */
export async function listGmailMessages(
  accessToken: string,
  options: { labelId?: string; query?: string; maxResults?: number } = {}
): Promise<GmailMessageSummary[]> {
  const params = new URLSearchParams({
    maxResults: String(options.maxResults ?? 15),
  });
  if (options.labelId && options.labelId !== 'ALL') {
    params.set('labelIds', options.labelId);
  }
  if (options.query && options.query.trim()) {
    params.set('q', options.query.trim());
  }

  const listRes = await gmailFetch(`${GMAIL_API_BASE}/messages?${params.toString()}`, accessToken);
  const listData = (await listRes.json()) as { messages?: { id: string; threadId?: string }[] };
  const refs = Array.isArray(listData.messages) ? listData.messages : [];
  if (refs.length === 0) return [];

  const metaParams = new URLSearchParams({ format: 'metadata' });
  metaParams.append('metadataHeaders', 'From');
  metaParams.append('metadataHeaders', 'To');
  metaParams.append('metadataHeaders', 'Subject');
  metaParams.append('metadataHeaders', 'Date');

  const settled = await Promise.all(
    refs.map(async (ref) => {
      const res = await gmailFetch(
        `${GMAIL_API_BASE}/messages/${encodeURIComponent(ref.id)}?${metaParams.toString()}`,
        accessToken
      );
      const raw = (await res.json()) as RawGmailMessage;
      return parseGmailMessageSummary(raw);
    })
  );

  return settled;
}

/**
 * Fetches full message details (headers + decoded plain-text body) for reading.
 */
export async function getGmailMessageFull(
  accessToken: string,
  messageId: string
): Promise<GmailMessageSummary> {
  const res = await gmailFetch(
    `${GMAIL_API_BASE}/messages/${encodeURIComponent(messageId)}?format=full`,
    accessToken
  );
  const raw = (await res.json()) as RawGmailMessage;
  return parseGmailMessageSummary(raw);
}

/**
 * Sends a new email via Gmail API v1 (MUST only be called after explicit user confirmation).
 */
export async function sendGmailMessage(
  accessToken: string,
  payload: ComposeEmailPayload
): Promise<{ id: string; threadId?: string }> {
  const raw = buildRfc2822RawEmail(payload);
  const res = await gmailFetch(`${GMAIL_API_BASE}/messages/send`, accessToken, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ raw }),
  });
  return (await res.json()) as { id: string; threadId?: string };
}

/**
 * Saves an email draft in Gmail (MUST only be called after explicit user confirmation).
 */
export async function createGmailDraft(
  accessToken: string,
  payload: ComposeEmailPayload
): Promise<{ id: string }> {
  const raw = buildRfc2822RawEmail(payload);
  const res = await gmailFetch(`${GMAIL_API_BASE}/drafts`, accessToken, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: { raw } }),
  });
  return (await res.json()) as { id: string };
}

/**
 * Modifies labels on a message (e.g., mark read/unread, star/unstar, archive).
 */
export async function modifyGmailMessageLabels(
  accessToken: string,
  messageId: string,
  changes: { addLabelIds?: string[]; removeLabelIds?: string[] }
): Promise<GmailMessageSummary> {
  const res = await gmailFetch(
    `${GMAIL_API_BASE}/messages/${encodeURIComponent(messageId)}/modify`,
    accessToken,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        addLabelIds: changes.addLabelIds || [],
        removeLabelIds: changes.removeLabelIds || [],
      }),
    }
  );
  const raw = (await res.json()) as RawGmailMessage;
  return parseGmailMessageSummary(raw);
}

/**
 * Moves a Gmail message to Trash (MUST only be called after explicit user confirmation).
 */
export async function trashGmailMessage(accessToken: string, messageId: string): Promise<void> {
  await gmailFetch(
    `${GMAIL_API_BASE}/messages/${encodeURIComponent(messageId)}/trash`,
    accessToken,
    { method: 'POST' }
  );
}
