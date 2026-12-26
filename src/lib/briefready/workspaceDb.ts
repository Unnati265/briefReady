import { detectProjectType, PROJECT_TYPE_LABELS, type ProjectType } from './checklists';
import {
  analyzeInstantPreview,
  computeReadiness,
  loadState,
  saveState,
  type BriefReadyState,
} from './clientStore';
import { computeScopeHash } from './scopeRadar';

export type ProjectStatus =
  | 'draft'
  | 'in_progress'
  | 'awaiting_client'
  | 'ready_to_freeze'
  | 'frozen'
  | 'archived';

export const PROJECT_STATUS_LABELS: Record<ProjectStatus, string> = {
  draft: 'Draft',
  in_progress: 'In Progress',
  awaiting_client: 'Awaiting Client',
  ready_to_freeze: 'Ready to Freeze',
  frozen: 'Frozen',
  archived: 'Archived',
};

export type ActivityEventType =
  | 'project_created'
  | 'message_submitted'
  | 'requirements_extracted'
  | 'brief_edited'
  | 'portal_shared'
  | 'client_reply_received'
  | 'scope_changed'
  | 'scope_frozen'
  | 'export_generated';

export interface WorkspaceActivity {
  id: string;
  type: ActivityEventType;
  description: string;
  section: 'intake' | 'analysis' | 'brief' | 'replies' | 'radar' | 'freeze' | 'export';
  timestamp: string;
  actor?: string;
}

export interface FrozenBaselineRecord {
  hash: string;
  frozenAt: string;
  confirmedValues: string[];
}

export interface ScopeComparisonEntry {
  message: string;
  added: string[];
  matched: string[];
  checkedAt: string;
}

export interface ProjectWorkspace {
  id: string;
  name: string;
  clientLabel: string;
  projectType: ProjectType;
  category: string;
  createdAt: string;
  updatedAt: string;
  archived: boolean;
  isSample: boolean;
  portalSharedAt?: string;
  state: BriefReadyState;
  frozenBaseline?: FrozenBaselineRecord;
  lastScopeHash?: string;
  lastScopeCheck?: ScopeComparisonEntry;
  activities: WorkspaceActivity[];
}

export interface DashboardPreferences {
  activeWorkspaceId?: string;
  viewMode: 'list' | 'grid';
  sidebarCollapsed: boolean;
  notificationsReadAt?: string;
}

const DB_NAME = 'briefready_db';
const DB_VERSION = 1;
const STORE_WORKSPACES = 'workspaces';
const PREFS_KEY = 'briefready_prefs_v1';
const LEGACY_FROZEN_KEY = 'briefready_frozen_baseline_v1';
const MIGRATED_FLAG_KEY = 'briefready_idb_migrated_v1';

// In-memory fallback for environments where IndexedDB is unavailable (e.g. SSR or restricted private contexts).
const memoryFallback = new Map<string, ProjectWorkspace>();

export function isIndexedDBAvailable(): boolean {
  return typeof window !== 'undefined' && typeof window.indexedDB !== 'undefined';
}

export function loadPreferences(): DashboardPreferences {
  const defaults: DashboardPreferences = {
    viewMode: 'list',
    sidebarCollapsed: false,
  };
  if (typeof window === 'undefined') return defaults;
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<DashboardPreferences>;
    return {
      activeWorkspaceId: typeof parsed.activeWorkspaceId === 'string' ? parsed.activeWorkspaceId : undefined,
      viewMode: parsed.viewMode === 'grid' ? 'grid' : 'list',
      sidebarCollapsed: Boolean(parsed.sidebarCollapsed),
      notificationsReadAt:
        typeof parsed.notificationsReadAt === 'string' ? parsed.notificationsReadAt : undefined,
    };
  } catch {
    return defaults;
  }
}

export function savePreferences(patch: Partial<DashboardPreferences>): DashboardPreferences {
  const current = loadPreferences();
  const next: DashboardPreferences = { ...current, ...patch };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(PREFS_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota / privacy restrictions for lightweight UI prefs
    }
  }
  return next;
}

function openWorkspaceDb(idbFactory?: IDBFactory): Promise<IDBDatabase> {
  const factory =
    idbFactory ?? (typeof window !== 'undefined' ? window.indexedDB : undefined);
  if (!factory) {
    return Promise.reject(new Error('IndexedDB is unavailable in this environment.'));
  }

  return new Promise((resolve, reject) => {
    const request = factory.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_WORKSPACES)) {
        const store = db.createObjectStore(STORE_WORKSPACES, { keyPath: 'id' });
        store.createIndex('updatedAt', 'updatedAt', { unique: false });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error('Failed to open IndexedDB workspace store.'));
  });
}

function runIdbTransaction<T>(
  mode: IDBTransactionMode,
  fn: (store: IDBObjectStore) => IDBRequest<T>,
  idbFactory?: IDBFactory
): Promise<T> {
  return openWorkspaceDb(idbFactory).then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(STORE_WORKSPACES, mode);
        const store = tx.objectStore(STORE_WORKSPACES);
        const req = fn(store);
        let result: T;
        req.onsuccess = () => {
          result = req.result;
        };
        tx.oncomplete = () => {
          db.close();
          resolve(result);
        };
        tx.onerror = () => {
          db.close();
          reject(tx.error ?? new Error('IndexedDB transaction failed.'));
        };
        tx.onabort = () => {
          db.close();
          reject(tx.error ?? new Error('IndexedDB transaction aborted.'));
        };
      })
  );
}

export function createWorkspaceId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `proj_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `proj_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

export function makeActivity(
  type: ActivityEventType,
  description: string,
  section: WorkspaceActivity['section'],
  actor?: string
): WorkspaceActivity {
  return {
    id: `act_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    type,
    description,
    section,
    timestamp: new Date().toISOString(),
    ...(actor ? { actor } : {}),
  };
}

export function deriveProjectName(state: BriefReadyState, fallback = 'Untitled Brief'): string {
  const raw = state.raw.trim();
  if (!raw) return fallback;

  const projectType = detectProjectType(raw);
  const audienceItem = state.items.find((it) => it.title === 'Target Audience' && it.quote);
  const deliverableItem = state.items.find((it) => it.title === 'What to Build' && it.quote);

  if (deliverableItem && audienceItem) {
    const cleanAudience = audienceItem.quote.replace(/^for\s+(?:my|our|a|an|the)\s+/i, '');
    return `${capitalize(cleanAudience)} ${capitalize(deliverableItem.quote)}`.slice(0, 56);
  }
  if (deliverableItem) {
    return capitalize(deliverableItem.quote).slice(0, 56);
  }
  if (projectType !== 'general') {
    return `${PROJECT_TYPE_LABELS[projectType]} Brief`;
  }
  const firstSentence = raw.split(/[.!?\n]/)[0]?.trim() || fallback;
  return firstSentence.length > 48 ? `${firstSentence.slice(0, 45)}...` : firstSentence;
}

function capitalize(s: string): string {
  if (!s) return s;
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function deriveWorkspaceStatus(ws: ProjectWorkspace): ProjectStatus {
  if (ws.archived) return 'archived';
  if (ws.frozenBaseline) return 'frozen';
  const hasContent = ws.state.raw.trim().length > 0 || ws.state.items.length > 0;
  if (!hasContent) return 'draft';

  const unclear = ws.state.items.filter((i) => i.type === 'UNCLEAR').length;
  const missing = ws.state.items.filter((i) => i.type === 'MISSING').length;
  if (ws.state.items.length > 0 && unclear === 0 && missing === 0) {
    return 'ready_to_freeze';
  }

  const totalQs = ws.state.questions.length;
  const answeredQs = Object.keys(ws.state.mcqPicks ?? {}).length;
  if (ws.portalSharedAt && totalQs > 0 && answeredQs < totalQs) {
    return 'awaiting_client';
  }

  return 'in_progress';
}

export function computeCanonicalScopeText(state: BriefReadyState): string {
  const confirmed = state.briefLines.filter(
    (l) => l.tag !== 'UNCLEAR' && l.tag !== 'TO BE CONFIRMED'
  );
  return (
    `CONFIRMED:${confirmed.map((l) => `${l.title}=${l.value}`).join('|')}` +
    `::RAW:${state.raw || ''}`
  );
}

export function hasPostFreezeChanges(ws: ProjectWorkspace): boolean {
  if (!ws.frozenBaseline || !ws.lastScopeHash) return false;
  return ws.frozenBaseline.hash !== ws.lastScopeHash;
}

export async function listWorkspaces(idbFactory?: IDBFactory): Promise<ProjectWorkspace[]> {
  if (!idbFactory && !isIndexedDBAvailable()) {
    return [...memoryFallback.values()].sort((a, b) =>
      b.updatedAt.localeCompare(a.updatedAt)
    );
  }
  try {
    const items = await runIdbTransaction<ProjectWorkspace[]>(
      'readonly',
      (store) => store.getAll(),
      idbFactory
    );
    return (items ?? []).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  } catch {
    return [...memoryFallback.values()].sort((a, b) =>
      b.updatedAt.localeCompare(a.updatedAt)
    );
  }
}

export async function getWorkspace(
  id: string,
  idbFactory?: IDBFactory
): Promise<ProjectWorkspace | null> {
  if (!id) return null;
  if (!idbFactory && !isIndexedDBAvailable()) {
    return memoryFallback.get(id) ?? null;
  }
  try {
    const item = await runIdbTransaction<ProjectWorkspace | undefined>(
      'readonly',
      (store) => store.get(id),
      idbFactory
    );
    return item ?? null;
  } catch {
    return memoryFallback.get(id) ?? null;
  }
}

export async function putWorkspace(
  ws: ProjectWorkspace,
  idbFactory?: IDBFactory
): Promise<ProjectWorkspace> {
  const scopeHash = await computeScopeHash(computeCanonicalScopeText(ws.state));
  const record: ProjectWorkspace = {
    ...ws,
    lastScopeHash: scopeHash,
  };
  memoryFallback.set(record.id, record);

  if (!idbFactory && !isIndexedDBAvailable()) {
    return record;
  }
  try {
    await runIdbTransaction(
      'readwrite',
      (store) => store.put(record),
      idbFactory
    );
  } catch {
    // Keep in-memory copy if IDB write fails
  }
  return record;
}

export async function deleteWorkspace(
  id: string,
  idbFactory?: IDBFactory
): Promise<void> {
  memoryFallback.delete(id);
  const prefs = loadPreferences();
  if (prefs.activeWorkspaceId === id) {
    savePreferences({ activeWorkspaceId: undefined });
  }
  if (!idbFactory && !isIndexedDBAvailable()) return;
  try {
    await runIdbTransaction(
      'readwrite',
      (store) => store.delete(id),
      idbFactory
    );
  } catch {
    // Ignore IDB delete error
  }
}

export async function createBlankWorkspace(
  options: { name?: string; clientLabel?: string; isSample?: boolean } = {},
  idbFactory?: IDBFactory
): Promise<ProjectWorkspace> {
  const now = new Date().toISOString();
  const emptyState: BriefReadyState = {
    raw: '',
    items: [],
    briefLines: [],
    questions: [],
    alarms: [],
    apiMode: 'ready',
  };
  const ws: ProjectWorkspace = {
    id: createWorkspaceId(),
    name: options.name || 'Untitled Project Brief',
    clientLabel: options.clientLabel || 'New Client',
    projectType: 'general',
    category: PROJECT_TYPE_LABELS.general,
    createdAt: now,
    updatedAt: now,
    archived: false,
    isSample: Boolean(options.isSample),
    state: emptyState,
    activities: [
      makeActivity('project_created', 'Workspace created', 'intake'),
    ],
  };
  await putWorkspace(ws, idbFactory);
  savePreferences({ activeWorkspaceId: ws.id });
  saveState(emptyState, { skipWorkspaceSync: true });
  return ws;
}

export async function createDemoWorkspace(
  idbFactory?: IDBFactory
): Promise<ProjectWorkspace> {
  const existing = await listWorkspaces(idbFactory);
  const existingDemo = existing.find((w) => w.isSample);
  if (existingDemo) {
    savePreferences({ activeWorkspaceId: existingDemo.id });
    saveState(existingDemo.state, { skipWorkspaceSync: true });
    return existingDemo;
  }

  const demoMsg =
    'Hey! I need an e-commerce website for my clothing brand. Customers should be able to browse products, add things to cart and pay online. Also need an admin panel. Something modern, maybe like Zara. Need it soon!';
  const analyzedState = analyzeInstantPreview(demoMsg);
  const now = new Date().toISOString();

  const ws: ProjectWorkspace = {
    id: createWorkspaceId(),
    name: 'Clothing Brand E-Commerce (Sample)',
    clientLabel: 'SAMPLE DATA · Fictional Client',
    projectType: detectProjectType(demoMsg),
    category: PROJECT_TYPE_LABELS[detectProjectType(demoMsg)],
    createdAt: now,
    updatedAt: now,
    archived: false,
    isSample: true,
    state: analyzedState,
    activities: [
      makeActivity('project_created', 'Sample workspace initialized', 'intake'),
      makeActivity(
        'requirements_extracted',
        `Extracted ${analyzedState.items.filter((i) => i.type === 'CONFIRMED').length} confirmed and ${analyzedState.items.filter((i) => i.type === 'UNCLEAR').length} unclear items from sample request`,
        'analysis'
      ),
    ],
  };

  await putWorkspace(ws, idbFactory);
  savePreferences({ activeWorkspaceId: ws.id });
  saveState(analyzedState, { skipWorkspaceSync: true });
  return ws;
}

export function activateWorkspaceInSession(ws: ProjectWorkspace): void {
  savePreferences({ activeWorkspaceId: ws.id });
  saveState(ws.state, { skipWorkspaceSync: true });
  if (typeof window !== 'undefined') {
    try {
      if (ws.frozenBaseline) {
        window.localStorage.setItem(LEGACY_FROZEN_KEY, JSON.stringify(ws.frozenBaseline));
      } else {
        window.localStorage.removeItem(LEGACY_FROZEN_KEY);
      }
    } catch {
      // Ignore storage error
    }
  }
}

/**
 * Migrates any existing single-project `sessionStorage` (`briefready_state_v1`)
 * or legacy frozen baseline into an IndexedDB workspace exactly once, without
 * creating empty duplicate workspaces.
 */
export async function migrateLegacySessionToIndexedDB(
  idbFactory?: IDBFactory
): Promise<ProjectWorkspace[]> {
  const existing = await listWorkspaces(idbFactory);
  if (typeof window === 'undefined') return existing;

  const alreadyMigrated = window.sessionStorage.getItem(MIGRATED_FLAG_KEY);
  if (existing.length > 0 || alreadyMigrated === '1') {
    return existing;
  }

  const legacyState = loadState();
  let legacyFrozen: FrozenBaselineRecord | undefined;
  try {
    const frozenRaw = window.localStorage.getItem(LEGACY_FROZEN_KEY);
    if (frozenRaw) legacyFrozen = JSON.parse(frozenRaw) as FrozenBaselineRecord;
  } catch {
    legacyFrozen = undefined;
  }

  window.sessionStorage.setItem(MIGRATED_FLAG_KEY, '1');

  if (!legacyState.raw.trim() && legacyState.items.length === 0 && !legacyFrozen) {
    return existing;
  }

  const now = new Date().toISOString();
  const projectType = detectProjectType(legacyState.raw || '');
  const ws: ProjectWorkspace = {
    id: createWorkspaceId(),
    name: deriveProjectName(legacyState, 'Recovered Workspace'),
    clientLabel: 'Client Brief',
    projectType,
    category: PROJECT_TYPE_LABELS[projectType],
    createdAt: now,
    updatedAt: now,
    archived: false,
    isSample: false,
    state: legacyState,
    ...(legacyFrozen ? { frozenBaseline: legacyFrozen } : {}),
    activities: [
      makeActivity('project_created', 'Migrated active brief into workspace storage', 'intake'),
      ...(legacyState.items.length > 0
        ? [
            makeActivity(
              'requirements_extracted',
              `${legacyState.items.filter((i) => i.type === 'CONFIRMED').length} confirmed, ${legacyState.items.filter((i) => i.type === 'UNCLEAR').length} unclear, ${legacyState.items.filter((i) => i.type === 'MISSING').length} missing`,
              'analysis'
            ),
          ]
        : []),
      ...(legacyFrozen
        ? [makeActivity('scope_frozen', 'Baseline frozen with SHA-256 fingerprint', 'freeze')]
        : []),
    ],
  };

  await putWorkspace(ws, idbFactory);
  savePreferences({ activeWorkspaceId: ws.id });
  return [ws];
}

/**
 * Syncs `BriefReadyState` edits made anywhere in `/paste`, `/verify`, `/brief`,
 * `/export`, or `/final` back into the active IndexedDB workspace.
 */
export async function syncActiveWorkspaceFromState(
  nextState: BriefReadyState,
  idbFactory?: IDBFactory
): Promise<ProjectWorkspace | null> {
  const hasPayload = nextState.raw.trim().length > 0 || nextState.items.length > 0;
  const prefs = loadPreferences();
  let ws = prefs.activeWorkspaceId
    ? await getWorkspace(prefs.activeWorkspaceId, idbFactory)
    : null;

  if (!ws && !hasPayload) {
    return null;
  }

  const now = new Date().toISOString();
  const detectedType = detectProjectType(nextState.raw || '');
  const category = PROJECT_TYPE_LABELS[detectedType];

  if (!ws) {
    ws = {
      id: createWorkspaceId(),
      name: deriveProjectName(nextState),
      clientLabel: 'Client Brief',
      projectType: detectedType,
      category,
      createdAt: now,
      updatedAt: now,
      archived: false,
      isSample: false,
      state: nextState,
      activities: [makeActivity('project_created', 'Workspace created from intake', 'intake')],
    };
    savePreferences({ activeWorkspaceId: ws.id });
  }

  const prev = ws.state;
  const nextActivities = [...ws.activities];

  if (nextState.raw.trim() && nextState.raw.trim() !== prev.raw.trim()) {
    nextActivities.unshift(
      makeActivity('message_submitted', 'Client message updated in intake', 'intake', 'Developer')
    );
  }

  const prevConf = prev.items.filter((i) => i.type === 'CONFIRMED').length;
  const nextConf = nextState.items.filter((i) => i.type === 'CONFIRMED').length;
  if (nextState.items.length > 0 && prev.items.length === 0) {
    nextActivities.unshift(
      makeActivity(
        'requirements_extracted',
        `Extracted ${nextConf} confirmed, ${nextState.items.filter((i) => i.type === 'UNCLEAR').length} unclear, ${nextState.items.filter((i) => i.type === 'MISSING').length} missing`,
        'analysis'
      )
    );
  } else if (nextState.clientNote && nextState.clientNote !== prev.clientNote) {
    nextActivities.unshift(
      makeActivity('client_reply_received', 'Client reply & note synced from portal', 'replies', 'Client Portal')
    );
  } else if (
    JSON.stringify(nextState.mcqPicks ?? {}) !== JSON.stringify(prev.mcqPicks ?? {})
  ) {
    nextActivities.unshift(
      makeActivity(
        'client_reply_received',
        `Clarification answered (${Object.keys(nextState.mcqPicks ?? {}).length}/${nextState.questions.length})`,
        'replies'
      )
    );
  } else if (
    JSON.stringify(nextState.briefLines) !== JSON.stringify(prev.briefLines) &&
    nextState.briefLines.some((l) => l.tag === 'EDITED BY YOU')
  ) {
    nextActivities.unshift(
      makeActivity('brief_edited', 'Brief lines edited manually', 'brief', 'Developer')
    );
  }

  // Auto-rename only if workspace still has a generic default name
  const isGenericName =
    ws.name === 'Untitled Project Brief' ||
    ws.name === 'Recovered Workspace' ||
    ws.name.endsWith(' Brief');

  const updated: ProjectWorkspace = {
    ...ws,
    name: isGenericName && nextState.raw.trim() ? deriveProjectName(nextState, ws.name) : ws.name,
    projectType: detectedType,
    category,
    updatedAt: now,
    state: nextState,
    activities: nextActivities.slice(0, 60),
  };

  return putWorkspace(updated, idbFactory);
}

export async function recordWorkspaceEvent(
  id: string,
  event: Omit<WorkspaceActivity, 'id' | 'timestamp'>,
  patch?: Partial<Pick<ProjectWorkspace, 'frozenBaseline' | 'portalSharedAt' | 'lastScopeCheck' | 'archived' | 'name' | 'clientLabel'>>,
  idbFactory?: IDBFactory
): Promise<ProjectWorkspace | null> {
  const ws = await getWorkspace(id, idbFactory);
  if (!ws) return null;
  const activity = makeActivity(event.type, event.description, event.section, event.actor);
  const updated: ProjectWorkspace = {
    ...ws,
    ...patch,
    updatedAt: new Date().toISOString(),
    activities: [activity, ...ws.activities].slice(0, 60),
  };
  return putWorkspace(updated, idbFactory);
}

export function getWorkspaceMetrics(ws: ProjectWorkspace) {
  const confirmed = ws.state.items.filter((i) => i.type === 'CONFIRMED').length;
  const unclear = ws.state.items.filter((i) => i.type === 'UNCLEAR').length;
  const missing = ws.state.items.filter((i) => i.type === 'MISSING').length;
  const readiness = computeReadiness(ws.state.items);
  const status = deriveWorkspaceStatus(ws);
  const totalQuestions = ws.state.questions.length;
  const answeredQuestions = Object.keys(ws.state.mcqPicks ?? {}).length;

  return {
    confirmed,
    unclear,
    missing,
    readiness,
    status,
    totalQuestions,
    answeredQuestions,
  };
}
