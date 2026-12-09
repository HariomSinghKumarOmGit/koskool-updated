export type CheckMode = 'read' | 'endpoint' | 'rpc' | 'auto' | 'write';
export type LogLevel = 'debug' | 'info' | 'warn' | 'error' | 'silent';
export type LogFormat = 'pretty' | 'json';

export interface KeepAliveOptions {
  supabaseUrl?: string;
  supabaseKey?: string;
  supabaseAnonKey?: string;
  enabled?: boolean;
  intervalHours?: number;
  intervalMs?: number;
  retryCount?: number;
  retryBaseDelayMs?: number;
  timeoutMs?: number;
  timeout?: number;
  checkMode?: CheckMode;
  tableName?: string;
  rpcName?: string;
  runOnStart?: boolean;
  logLevel?: LogLevel;
  logFormat?: LogFormat;
  stateFile?: string | null;
  lockFile?: string | null;
  dedupeWindowMs?: number;
  maxErrorHistory?: number;
  unrefTimer?: boolean;
  registerSignalHandlers?: boolean;
  allowServiceRole?: boolean;
  component?: string;
  fetcher?: typeof fetch;
}

export interface KeepAliveErrorRecord {
  timestamp: string;
  code: string;
  message: string;
  httpStatus: number | null;
  attempts: number;
  durationMs: number | null;
}

export interface KeepAliveStatusSnapshot {
  version: number;
  schedulerStatus: 'stopped' | 'running' | 'checking' | 'retrying' | 'disabled';
  projectStatus: 'unknown' | 'healthy' | 'degraded' | 'paused' | 'unreachable' | 'error';
  startedAt: string | null;
  lastCheckAt: string | null;
  lastSuccessAt: string | null;
  lastFailureAt: string | null;
  nextScheduledAt: string | null;
  totalChecks: number;
  totalSuccesses: number;
  totalFailures: number;
  consecutiveFailures: number;
  lastLatencyMs: number | null;
  averageResponseTimeMs: number | null;
  lastCheckMode: string;
  lastHttpStatus: number | null;
  lastError: KeepAliveErrorRecord | null;
  errorHistory: KeepAliveErrorRecord[];
}

export interface HealthCheckResult {
  ok: boolean;
  projectStatus: string;
  httpStatus?: number;
  durationMs: number;
  timestamp: string;
  mode?: string;
  target?: string;
  attempts?: number;
  errorCode?: string;
  errorMessage?: string;
  warning?: string;
}

export declare class CoreKeepAlive {
  constructor(options?: KeepAliveOptions);
  start(): Promise<{ started: boolean; alreadyRunning?: boolean; reason?: string; initialResult?: HealthCheckResult | null; status: KeepAliveStatusSnapshot }>;
  checkNow(meta?: Record<string, unknown>): Promise<HealthCheckResult>;
  stop(): Promise<void>;
  getStatus(): KeepAliveStatusSnapshot;
  on(event: string, listener: (...args: any[]) => void): this;
  off(event: string, listener: (...args: any[]) => void): this;
}

export declare function createCoreKeepAlive(options?: KeepAliveOptions): CoreKeepAlive;
export declare function resolveConfig(options?: KeepAliveOptions, env?: Record<string, string | undefined>): Record<string, any>;
export declare function validateConfig(config: Record<string, any>): { valid: boolean; errors: string[] };
export declare function inspectSupabaseKeyRole(key: string): string | null;
export declare function performHealthCheck(config: Record<string, any>, signal?: AbortSignal): Promise<HealthCheckResult>;
