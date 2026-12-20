"use client";

import type {
  GameProgressMetrics,
  GameProgressReport,
  GameProgressStatus,
  buildHubStats,
} from "@/lib/hub-progress";
import type { PlayerProgress, PuzzleCompletionRecord } from "@/lib/progress";

export type { GameProgressMetrics, GameProgressReport, GameProgressStatus };

export interface HubProgressExtras {
  stats?: ReturnType<typeof buildHubStats>;
  progress?: PlayerProgress;
  completions?: PuzzleCompletionRecord[];
}

export const HUB_BRIDGE_CHANNEL = "GAME_HUB_BRIDGE_V1" as const;
export const HUB_LIFECYCLE_CHANNEL = "GAME_HUB_LIFECYCLE_V1" as const;
export const HUB_AUTH_CHANNEL = "GAME_HUB_AUTH_V1" as const;

export type RewardedPlacement = "hint" | "undo" | "extra_try" | "archive_unlock";
export type BreakPointReason = "round_complete" | "game_over" | "return_to_menu";
export type LifecycleEventType = "pause" | "resume";

export interface Entitlements {
  adFree: boolean;
  isNativeHub: boolean;
}

export interface HubAuthUser {
  id: string;
  email: string;
  name: string;
  image?: string | null;
}

export interface HubAuthSession {
  user: HubAuthUser;
  accessToken: string;
  expiresAt?: number | null;
}

export interface RewardedAdResult {
  granted: boolean;
  reason?: "completed" | "dismissed" | "unavailable" | "offline" | "timeout";
}

export interface HubBridge {
  readonly isEmbedded: boolean;
  getEntitlements(): Promise<Entitlements>;
  getAuthSession(): Promise<HubAuthSession | null>;
  isRewardedAdReady(placement: RewardedPlacement): Promise<boolean>;
  requestRewardedAd(placement: RewardedPlacement): Promise<RewardedAdResult>;
  notifyBreakPoint(reason: BreakPointReason): Promise<void>;
  reportProgress(
    reports: GameProgressReport | GameProgressReport[],
    extra?: HubProgressExtras,
  ): Promise<void>;
  exitToHub(): void;
  onLifecycle(listener: (event: LifecycleEventType) => void): () => void;
  onAuthChange(listener: (session: HubAuthSession | null) => void): () => void;
  destroy(): void;
}

let configuredHubApiBase = "";
let isHubStaticBundle = false;
let currentHubAuthToken: string | null = null;
let requestSequence = 0;

export function setHubAuthToken(token: string | null): void {
  currentHubAuthToken = token;
}

export function configureHubApi(apiBase: string): void {
  isHubStaticBundle = true;
  configuredHubApiBase = apiBase.trim().replace(/\/+$/, "");
}

export function hasHubApiBackend(): boolean {
  return !isHubStaticBundle || configuredHubApiBase !== "";
}

export function apiUrl(path: `/api/${string}`): string {
  return `${configuredHubApiBase}${path}`;
}

export function apiFetch(path: `/api/${string}`, init?: RequestInit): Promise<Response> {
  if (!hasHubApiBackend()) return Promise.reject(new Error("No Hub API configured"));
  if (!isHubStaticBundle) return fetch(apiUrl(path), init);
  const headers = new Headers(init?.headers);
  if (
    currentHubAuthToken &&
    (path === "/api/progress" ||
      path === "/api/ai-coach" ||
      path === "/api/hub-summary" ||
      path.startsWith("/api/hub-summary?"))
  ) {
    headers.set("Authorization", `Bearer ${currentHubAuthToken}`);
  }
  return fetch(apiUrl(path), { ...init, credentials: "omit", headers });
}

export function isEmbeddedInHub(): boolean {
  if (typeof window === "undefined") return false;
  try {
    if (window.self === window.top) return false;
    return new URLSearchParams(window.location.search).get("hub") === "1";
  } catch {
    return false;
  }
}

export function createHubBridge(): HubBridge {
  const embedded = isEmbeddedInHub();
  const lifecycleListeners = new Set<(event: LifecycleEventType) => void>();
  const authListeners = new Set<(session: HubAuthSession | null) => void>();

  if (!embedded) {
    return {
      isEmbedded: false,
      getEntitlements: () => Promise.resolve({ adFree: false, isNativeHub: false }),
      getAuthSession: () => Promise.resolve(null),
      isRewardedAdReady: () => Promise.resolve(false),
      requestRewardedAd: () => Promise.resolve({ granted: false, reason: "unavailable" }),
      notifyBreakPoint: () => Promise.resolve(),
      reportProgress: () => Promise.resolve(),
      exitToHub: () => {},
      onLifecycle(listener) {
        lifecycleListeners.add(listener);
        return () => {
          lifecycleListeners.delete(listener);
        };
      },
      onAuthChange(listener) {
        authListeners.add(listener);
        return () => {
          authListeners.delete(listener);
        };
      },
      destroy() {
        lifecycleListeners.clear();
        authListeners.clear();
      },
    };
  }

  const targetOrigin = window.location.origin;
  let paused = false;
  const pending = new Map<
    string,
    { resolve: (value: unknown) => void; reject: (err: Error) => void; timer: number }
  >();

  const handleMessage = (event: MessageEvent) => {
    if (event.origin !== targetOrigin || event.source !== window.parent) return;
    const data = event.data as Record<string, unknown> | null;
    if (!data || typeof data !== "object") return;

    if (data.channel === HUB_LIFECYCLE_CHANNEL) {
      const evt = data.event;
      if (evt === "pause" || evt === "resume") {
        paused = evt === "pause";
        for (const listener of lifecycleListeners) {
          listener(evt);
        }
      }
      return;
    }

    if (data.channel === HUB_AUTH_CHANNEL) {
      const session = (data.session as HubAuthSession | null | undefined) ?? null;
      for (const listener of authListeners) {
        listener(session);
      }
      return;
    }

    if (
      data.channel === HUB_BRIDGE_CHANNEL &&
      data.type === "response" &&
      typeof data.id === "string"
    ) {
      const entry = pending.get(data.id);
      if (!entry) return;
      pending.delete(data.id);
      window.clearTimeout(entry.timer);
      if (data.ok === true) {
        entry.resolve(data.result);
      } else {
        entry.reject(new Error(typeof data.error === "string" ? data.error : "Bridge error"));
      }
    }
  };

  window.addEventListener("message", handleMessage);

  function call<T>(method: string, params?: Record<string, unknown>, timeoutMs = 30_000): Promise<T> {
    const id = `hub_chroma_${++requestSequence}`;
    return new Promise<T>((resolve, reject) => {
      const timer = window.setTimeout(() => {
        pending.delete(id);
        reject(new Error(`Hub bridge timeout for ${method}`));
      }, timeoutMs);

      pending.set(id, {
        resolve: (value) => resolve(value as T),
        reject,
        timer,
      });

      window.parent.postMessage(
        {
          channel: HUB_BRIDGE_CHANNEL,
          type: "request",
          id,
          method,
          ...(params !== undefined ? { params } : {}),
        },
        targetOrigin,
      );
    });
  }

  return {
    isEmbedded: true,
    getEntitlements: () => call<Entitlements>("getEntitlements"),
    getAuthSession: () => call<HubAuthSession | null>("getAuthSession").catch(() => null),
    isRewardedAdReady: (placement) => call<boolean>("isRewardedAdReady", { placement }),
    requestRewardedAd: (placement) =>
      call<RewardedAdResult>("requestRewardedAd", { placement }, 90_000).catch(() => ({
        granted: false,
        reason: "timeout",
      })),
    notifyBreakPoint: (reason) => call<void>("notifyBreakPoint", { reason }),
    reportProgress: (input, extra) => {
      const reports = Array.isArray(input) ? input : [input];
      const hasExtras = Boolean(extra && (extra.progress || extra.completions?.length || extra.stats));
      if (reports.length === 0 && !hasExtras) return Promise.resolve();
      return call<void>("reportProgress", {
        reports,
        ...(extra?.stats ? { stats: extra.stats } : {}),
        ...(extra?.progress ? { progress: extra.progress } : {}),
        ...(extra?.completions ? { completions: extra.completions } : {}),
      }).catch(() => {});
    },
    exitToHub: () => {
      window.parent.postMessage({
        channel: HUB_BRIDGE_CHANNEL,
        type: "request",
        id: `hub_chroma_${++requestSequence}`,
        method: "exitToHub",
      }, targetOrigin);
    },
    onLifecycle(listener) {
      lifecycleListeners.add(listener);
      if (paused) listener("pause");
      return () => {
        lifecycleListeners.delete(listener);
      };
    },
    onAuthChange(listener) {
      authListeners.add(listener);
      return () => {
        authListeners.delete(listener);
      };
    },
    destroy() {
      window.removeEventListener("message", handleMessage);
      for (const entry of pending.values()) {
        window.clearTimeout(entry.timer);
        entry.reject(new Error("Hub bridge closed"));
      }
      pending.clear();
      lifecycleListeners.clear();
      authListeners.clear();
    },
  };
}
