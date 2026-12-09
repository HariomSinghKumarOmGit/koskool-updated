import type {
  CoreKeepAlive,
  HealthCheckResult,
  KeepAliveOptions,
  KeepAliveStatusSnapshot
} from '../core';

export type { CoreKeepAlive, HealthCheckResult, KeepAliveOptions, KeepAliveStatusSnapshot };

export declare function createKeepAlive(options?: KeepAliveOptions): CoreKeepAlive;
export declare function getOrCreateKeepAlive(options?: KeepAliveOptions): CoreKeepAlive;
export declare function resetKeepAliveSingleton(): CoreKeepAlive | undefined;
export declare function initNextJsKeepAlive(options?: KeepAliveOptions): Promise<CoreKeepAlive | null>;

export declare function createNextRouteHandler(
  instanceOrOptions?: CoreKeepAlive | KeepAliveOptions,
  routeOptions?: { secret?: string }
): {
  GET: () => Promise<Response>;
  POST: (request: Request) => Promise<Response>;
};

export declare function createExpressStatusHandler(
  instance: CoreKeepAlive
): (req: any, res: any) => void;

export declare function createExpressTriggerHandler(
  instance: CoreKeepAlive,
  routeOptions?: { secret?: string }
): (req: any, res: any) => Promise<void>;
