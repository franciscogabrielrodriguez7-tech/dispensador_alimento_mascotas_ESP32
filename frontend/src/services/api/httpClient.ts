import type { ZodType } from 'zod';
import type { ApiWireCase } from '@/config/env';
import { loginResponseSchema } from '@/schemas/apiSchemas';
import { ApiError, parseApiErrorResponse } from './errors';
import { saveTabSession } from './sessionCache';
import { keysToCamel, keysToSnake } from './wireCodec';

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  headers?: Record<string, string>;
  skipAuth?: boolean;
  allowRefreshRetry?: boolean;
  signal?: AbortSignal;
  transformResponse?: (normalizedJson: unknown) => unknown;
}

/**
 * Contract-enforcing HTTP client:
 * - Access token kept strictly in memory (never localStorage/sessionStorage).
 * - Refresh token delegated to HttpOnly cookies via `credentials: 'include'`.
 * - Runtime Zod schema validation on every JSON payload.
 * - Never auto-retries physical/mutating POST commands on network error.
 */
export class HttpClient {
  private readonly baseUrl: string;
  private readonly wireCase: ApiWireCase;
  private accessToken: string | null = null;
  private refreshPromise: Promise<string | null> | null = null;

  constructor(baseUrl: string, wireCase: ApiWireCase = 'camel') {
    this.baseUrl = baseUrl.endsWith('/') ? baseUrl.slice(0, -1) : baseUrl;
    this.wireCase = wireCase;
  }

  public setAccessToken(token: string | null): void {
    this.accessToken = token;
  }

  public getAccessToken(): string | null {
    return this.accessToken;
  }

  public async request<T>(
    path: string,
    schema: ZodType<T>,
    options: RequestOptions = {}
  ): Promise<T> {
    const response = await this.execute(path, options);
    const contentType = response.headers.get('content-type') ?? '';
    if (!contentType.includes('application/json')) {
      throw new ApiError(
        500,
        'INVALID_RESPONSE',
        'El servidor devolvió un formato no esperado.'
      );
    }

    let json: unknown;
    try {
      json = await response.json();
    } catch {
      throw new ApiError(
        500,
        'INVALID_RESPONSE',
        'No se pudo interpretar la respuesta del servidor.'
      );
    }

    const camelJson = keysToCamel(json);
    const payload = options.transformResponse
      ? options.transformResponse(camelJson)
      : camelJson;

    const parsed = schema.safeParse(payload);
    if (!parsed.success) {
      throw new ApiError(
        500,
        'INVALID_RESPONSE',
        'La respuesta del servidor no coincide con el contrato API v1.0.0.'
      );
    }

    return parsed.data;
  }

  public async requestVoid(
    path: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.execute(path, options);
  }

  private async execute(
    path: string,
    options: RequestOptions
  ): Promise<Response> {
    const {
      method = 'GET',
      body,
      headers = {},
      skipAuth = false,
      allowRefreshRetry = true,
      signal,
    } = options;

    const finalHeaders: Record<string, string> = {
      Accept: 'application/json',
      ...headers,
    };

    const serializedBody =
      body !== undefined
        ? JSON.stringify(this.wireCase === 'snake' ? keysToSnake(body) : body)
        : undefined;

    if (serializedBody !== undefined) {
      finalHeaders['Content-Type'] = 'application/json';
    }

    if (!skipAuth && this.accessToken) {
      finalHeaders.Authorization = `Bearer ${this.accessToken}`;
    }

    let response: Response;
    try {
      response = await fetch(`${this.baseUrl}${path}`, {
        method,
        headers: finalHeaders,
        body: serializedBody,
        credentials: 'include',
        signal,
      });
    } catch {
      throw new ApiError(
        0,
        'NETWORK_ERROR',
        'No se pudo conectar con el servidor. Verifica tu conexión.'
      );
    }

    if (
      response.status === 401 &&
      !skipAuth &&
      allowRefreshRetry &&
      method === 'GET'
    ) {
      const refreshed = await this.tryRefresh();
      if (refreshed) {
        return this.execute(path, { ...options, allowRefreshRetry: false });
      }
    }

    if (!response.ok) {
      throw await parseApiErrorResponse(response);
    }

    return response;
  }

  private async tryRefresh(): Promise<string | null> {
    if (this.refreshPromise) {
      return this.refreshPromise;
    }

    this.refreshPromise = (async () => {
      try {
        const res = await fetch(`${this.baseUrl}/auth/refresh`, {
          method: 'POST',
          headers: { Accept: 'application/json' },
          credentials: 'include',
        });
        if (!res.ok) {
          this.accessToken = null;
          return null;
        }
        const json: unknown = await res.json();
        const parsed = loginResponseSchema.safeParse(keysToCamel(json));
        if (!parsed.success) {
          this.accessToken = null;
          return null;
        }
        this.accessToken = parsed.data.accessToken;
        saveTabSession(parsed.data.accessToken, parsed.data.expiresIn, 'http');
        return this.accessToken;
      } catch {
        return null;
      } finally {
        this.refreshPromise = null;
      }
    })();

    return this.refreshPromise;
  }
}
