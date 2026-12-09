/// <mls fileReference="_102020_/l2/agentMaterializeL2/testing/sharedRunner/nodeDom.ts" enhancement="_blank"/>

// Enough DOM for the generated shared to import and for Lit's node build to construct.
// Page open skips performUpdate: a real render needs a document the runner does not have.

export interface PageLocation {
  href: string;
  pathname: string;
  search: string;
  hash: string;
  origin: string;
  host: string;
}

interface Storage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function storage(): Storage {
  const values = new Map<string, string>();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => { values.set(key, value); },
    removeItem: (key) => { values.delete(key); },
  };
}

function applyUrl(location: PageLocation, url: string | URL): void {
  const next = new URL(String(url), location.origin);
  location.href = next.href;
  location.pathname = next.pathname;
  location.search = next.search;
  location.hash = next.hash;
  location.host = next.host;
}

export function installNodeDom(): PageLocation {
  const location: PageLocation = {
    href: 'http://localhost/',
    pathname: '/',
    search: '',
    hash: '',
    origin: 'http://localhost',
    host: 'localhost',
  };
  const history = {
    state: null as unknown,
    replaceState(state: unknown, _title: string, url?: string | URL): void {
      history.state = state ?? null;
      if (url !== undefined) applyUrl(location, url);
    },
    pushState(state: unknown, _title: string, url?: string | URL): void {
      history.state = state ?? null;
      if (url !== undefined) applyUrl(location, url);
    },
  };
  // A host record, not a Window. The generated shared only reads the members below.
  const g = globalThis as unknown as Record<string, unknown>;
  g.window = g;
  g.addEventListener = () => {};
  g.removeEventListener = () => {};
  g.dispatchEvent = () => true;
  g.localStorage = storage();
  g.sessionStorage = storage();
  g.location = location;
  g.history = history;
  try {
    Object.defineProperty(g, 'navigator', {
      value: { userAgent: 'node', language: 'en', languages: ['en'] },
      configurable: true,
    });
  } catch (error) {
    console.error('[sharedRunner] navigator could not be installed', error);
  }
  const node = () => ({
    style: {},
    setAttribute() {},
    getAttribute() { return null; },
    addEventListener() {},
    removeEventListener() {},
    append() {},
    insertBefore(child: unknown) { return child; },
    remove() {},
  });
  g.document = {
    documentElement: { lang: 'en' },
    addEventListener() {},
    removeEventListener() {},
    readyState: 'complete',
    cookie: '',
    head: node(),
    body: node(),
    createTreeWalker: () => ({ nextNode: () => null, currentNode: null }),
    createComment: () => node(),
    createTextNode: () => node(),
    importNode: (value: unknown) => value,
    createElement: () => node(),
  };
  (g as { collabPluginMonitor: { reportStart: () => void; reportDone: () => void } }).collabPluginMonitor = {
    reportStart() {},
    reportDone() {},
  };
  return location;
}

export function openPage(location: PageLocation, moduleName: string, page: string): void {
  location.pathname = `/${moduleName}/${page}`;
  location.search = '';
  location.hash = '';
  location.href = `${location.origin}${location.pathname}`;
}

export interface SharedInstance {
  connectedCallback(): void;
  performUpdate?: () => void;
  tagName?: string;
}

/** Lit's node build schedules a render from connectedCallback. The runner does not paint. */
export function prepareInstance(instance: SharedInstance): void {
  Object.defineProperty(instance, 'tagName', { value: 'DIV', configurable: true });
  instance.performUpdate = () => {};
}
