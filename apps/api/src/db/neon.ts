import { Pool } from '@neondatabase/serverless';
import type { AppEnv } from '../config/env.js';

export interface DbError {
  code?: string;
  message: string;
}

export interface DbResult<T = unknown> {
  data: T;
  error: DbError | null;
  count?: number | null;
}

type FilterOp =
  | { type: 'eq'; field: string; value: unknown }
  | { type: 'neq'; field: string; value: unknown }
  | { type: 'in'; field: string; values: unknown[] }
  | { type: 'is'; field: string; value: unknown }
  | { type: 'gte'; field: string; value: unknown }
  | { type: 'lte'; field: string; value: unknown }
  | { type: 'lt'; field: string; value: unknown }
  | { type: 'gt'; field: string; value: unknown }
  | { type: 'ilike'; field: string; pattern: string };

interface OrderSpec {
  field: string;
  ascending: boolean;
}

const IDENT_RE = /^[a-zA-Z_][a-zA-Z0-9_]*$/;
const JSONB_COLUMNS = new Set(['state', 'payload', 'result', 'data', 'emotions', 'soul_card']);

function quoteIdent(name: string): string {
  if (!IDENT_RE.test(name)) {
    throw new Error(`Invalid SQL identifier: ${name}`);
  }
  return `"${name}"`;
}

function serializeValue(col: string, val: unknown): unknown {
  if (val === undefined) return null;
  if (val === null || val instanceof Date || Buffer.isBuffer(val)) return val;
  if (JSONB_COLUMNS.has(col) && typeof val === 'object') {
    return JSON.stringify(val);
  }
  if (typeof val === 'object' && !Array.isArray(val)) {
    return JSON.stringify(val);
  }
  return val;
}

export function isNeonConfigured(env: AppEnv): boolean {
  return Boolean(env.DATABASE_URL && env.DATABASE_URL.trim().length > 0);
}

const poolCache = new Map<string, Pool>();

function getPool(env: AppEnv): Pool | null {
  const url = env.DATABASE_URL?.trim();
  if (!url) return null;
  let pool = poolCache.get(url);
  if (!pool) {
    pool = new Pool({ connectionString: url });
    poolCache.set(url, pool);
  }
  return pool;
}

class NeonQueryBuilder implements PromiseLike<DbResult<any>> {
  private op: 'select' | 'insert' | 'upsert' | 'update' | 'delete' = 'select';
  private selectCols = '*';
  private payload: Record<string, unknown> | Record<string, unknown>[] | null = null;
  private upsertOpts: { onConflict?: string; ignoreDuplicates?: boolean } = {};
  private filters: FilterOp[] = [];
  private orders: OrderSpec[] = [];
  private limitCount: number | null = null;
  private rangeStart: number | null = null;
  private rangeEnd: number | null = null;
  private headOnly = false;
  private wantCount = false;
  private singleMode: 'none' | 'single' | 'maybeSingle' = 'none';

  constructor(
    private readonly pool: Pool,
    private readonly tableName: string
  ) {}

  select(columns = '*', options?: { count?: 'exact' | 'planned' | 'estimated'; head?: boolean }): this {
    this.selectCols = columns;
    if (options?.head) this.headOnly = true;
    if (options?.count) this.wantCount = true;
    return this;
  }

  insert(values: Record<string, unknown> | Record<string, unknown>[]): this {
    this.op = 'insert';
    this.payload = values;
    return this;
  }

  upsert(
    values: Record<string, unknown> | Record<string, unknown>[],
    options?: { onConflict?: string; ignoreDuplicates?: boolean }
  ): this {
    this.op = 'upsert';
    this.payload = values;
    this.upsertOpts = options ?? {};
    return this;
  }

  update(values: Record<string, unknown>): this {
    this.op = 'update';
    this.payload = values;
    return this;
  }

  delete(): this {
    this.op = 'delete';
    return this;
  }

  eq(field: string, value: unknown): this {
    this.filters.push({ type: 'eq', field, value });
    return this;
  }

  neq(field: string, value: unknown): this {
    this.filters.push({ type: 'neq', field, value });
    return this;
  }

  in(field: string, values: unknown[]): this {
    this.filters.push({ type: 'in', field, values });
    return this;
  }

  is(field: string, value: unknown): this {
    this.filters.push({ type: 'is', field, value });
    return this;
  }

  gte(field: string, value: unknown): this {
    this.filters.push({ type: 'gte', field, value });
    return this;
  }

  lte(field: string, value: unknown): this {
    this.filters.push({ type: 'lte', field, value });
    return this;
  }

  lt(field: string, value: unknown): this {
    this.filters.push({ type: 'lt', field, value });
    return this;
  }

  gt(field: string, value: unknown): this {
    this.filters.push({ type: 'gt', field, value });
    return this;
  }

  ilike(field: string, pattern: string): this {
    this.filters.push({ type: 'ilike', field, pattern });
    return this;
  }

  order(field: string, options?: { ascending?: boolean }): this {
    this.orders.push({ field, ascending: options?.ascending ?? true });
    return this;
  }

  limit(count: number): this {
    this.limitCount = count;
    return this;
  }

  range(from: number, to: number): this {
    this.rangeStart = from;
    this.rangeEnd = to;
    return this;
  }

  single(): this {
    this.singleMode = 'single';
    return this;
  }

  maybeSingle(): this {
    this.singleMode = 'maybeSingle';
    return this;
  }

  then<TResult1 = DbResult<any>, TResult2 = never>(
    onfulfilled?: ((value: DbResult<any>) => TResult1 | PromiseLike<TResult1>) | null,
    onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null
  ): Promise<TResult1 | TResult2> {
    return this.execute().then(onfulfilled, onrejected);
  }

  private buildWhere(params: unknown[]): string {
    if (this.filters.length === 0) return '';
    const clauses: string[] = [];
    for (const f of this.filters) {
      const col = quoteIdent(f.field);
      switch (f.type) {
        case 'eq':
          params.push(f.value);
          clauses.push(`${col} = $${params.length}`);
          break;
        case 'neq':
          params.push(f.value);
          clauses.push(`${col} <> $${params.length}`);
          break;
        case 'in':
          if (f.values.length === 0) {
            clauses.push('FALSE');
          } else {
            params.push(f.values);
            clauses.push(`${col} = ANY($${params.length})`);
          }
          break;
        case 'is':
          if (f.value === null) {
            clauses.push(`${col} IS NULL`);
          } else {
            params.push(f.value);
            clauses.push(`${col} IS NOT DISTINCT FROM $${params.length}`);
          }
          break;
        case 'gte':
          params.push(f.value);
          clauses.push(`${col} >= $${params.length}`);
          break;
        case 'lte':
          params.push(f.value);
          clauses.push(`${col} <= $${params.length}`);
          break;
        case 'lt':
          params.push(f.value);
          clauses.push(`${col} < $${params.length}`);
          break;
        case 'gt':
          params.push(f.value);
          clauses.push(`${col} > $${params.length}`);
          break;
        case 'ilike':
          params.push(f.pattern);
          clauses.push(`${col} ILIKE $${params.length}`);
          break;
      }
    }
    return ` WHERE ${clauses.join(' AND ')}`;
  }

  private buildSelectList(): string {
    const raw = this.selectCols.trim();
    if (!raw || raw === '*') return '*';
    const cols = raw
      .split(',')
      .map((c) => c.trim())
      .filter((c) => IDENT_RE.test(c));
    return cols.length > 0 ? cols.map(quoteIdent).join(', ') : '*';
  }

  private finalizeRows(rows: Record<string, unknown>[], countValue?: number): DbResult<any> {
    if (this.headOnly) {
      return { data: null, count: countValue ?? rows.length, error: null };
    }
    if (this.singleMode === 'single') {
      if (rows.length === 0) {
        return { data: null, error: { code: 'PGRST116', message: 'Row not found' } };
      }
      return { data: rows[0], count: this.wantCount ? (countValue ?? rows.length) : undefined, error: null };
    }
    if (this.singleMode === 'maybeSingle') {
      return { data: rows[0] ?? null, count: this.wantCount ? (countValue ?? rows.length) : undefined, error: null };
    }
    return { data: rows, count: this.wantCount ? (countValue ?? rows.length) : undefined, error: null };
  }

  private async execute(): Promise<DbResult<any>> {
    try {
      const tbl = `public.${quoteIdent(this.tableName)}`;
      const params: unknown[] = [];

      if (this.op === 'select') {
        const whereSql = this.buildWhere(params);
        if (this.headOnly) {
          const res = await this.pool.query<{ cnt: number }>(
            `SELECT count(*)::int AS cnt FROM ${tbl}${whereSql}`,
            params
          );
          return { data: null, count: res.rows[0]?.cnt ?? 0, error: null };
        }

        const colsSql = this.buildSelectList();
        let sql = `SELECT ${colsSql} FROM ${tbl}${whereSql}`;

        if (this.orders.length > 0) {
          const orderParts = this.orders.map(
            (o) => `${quoteIdent(o.field)} ${o.ascending ? 'ASC' : 'DESC'}`
          );
          sql += ` ORDER BY ${orderParts.join(', ')}`;
        }

        if (this.rangeStart !== null && this.rangeEnd !== null) {
          const limit = Math.max(0, this.rangeEnd - this.rangeStart + 1);
          sql += ` LIMIT ${limit} OFFSET ${Math.max(0, this.rangeStart)}`;
        } else if (this.limitCount !== null) {
          sql += ` LIMIT ${Math.max(0, this.limitCount)}`;
        }

        const res = await this.pool.query(sql, params);
        return this.finalizeRows(res.rows as Record<string, unknown>[]);
      }

      if (this.op === 'insert' || this.op === 'upsert') {
        const items = Array.isArray(this.payload) ? this.payload : [this.payload ?? {}];
        if (items.length === 0) return this.finalizeRows([]);

        const colSet = new Set<string>();
        for (const item of items) {
          for (const [k, v] of Object.entries(item)) {
            if (v !== undefined) colSet.add(k);
          }
        }
        const cols = Array.from(colSet);
        const colsSql = cols.map(quoteIdent).join(', ');
        const valueGroups: string[] = [];

        for (const item of items) {
          const placeholders: string[] = [];
          for (const col of cols) {
            params.push(serializeValue(col, item[col]));
            placeholders.push(`$${params.length}`);
          }
          valueGroups.push(`(${placeholders.join(', ')})`);
        }

        let sql = `INSERT INTO ${tbl} (${colsSql}) VALUES ${valueGroups.join(', ')}`;

        if (this.op === 'upsert') {
          const conflictCols = (this.upsertOpts.onConflict ?? 'id')
            .split(',')
            .map((c) => c.trim())
            .filter(Boolean);
          const conflictSql = conflictCols.map(quoteIdent).join(', ');
          if (this.upsertOpts.ignoreDuplicates) {
            sql += ` ON CONFLICT (${conflictSql}) DO NOTHING`;
          } else {
            const updateCols = cols.filter((c) => !conflictCols.includes(c));
            if (updateCols.length > 0) {
              const setSql = updateCols
                .map((c) => `${quoteIdent(c)} = EXCLUDED.${quoteIdent(c)}`)
                .join(', ');
              sql += ` ON CONFLICT (${conflictSql}) DO UPDATE SET ${setSql}`;
            } else {
              sql += ` ON CONFLICT (${conflictSql}) DO NOTHING`;
            }
          }
        }

        sql += ' RETURNING *';
        const res = await this.pool.query(sql, params);
        return this.finalizeRows(res.rows as Record<string, unknown>[]);
      }

      if (this.op === 'update') {
        const patch = (this.payload ?? {}) as Record<string, unknown>;
        const entries = Object.entries(patch).filter(([, v]) => v !== undefined);
        if (entries.length === 0) return this.finalizeRows([]);

        const setParts: string[] = [];
        for (const [col, val] of entries) {
          params.push(serializeValue(col, val));
          setParts.push(`${quoteIdent(col)} = $${params.length}`);
        }
        const whereSql = this.buildWhere(params);
        const sql = `UPDATE ${tbl} SET ${setParts.join(', ')}${whereSql} RETURNING *`;
        const res = await this.pool.query(sql, params);
        return this.finalizeRows(res.rows as Record<string, unknown>[]);
      }

      if (this.op === 'delete') {
        const whereSql = this.buildWhere(params);
        const sql = `DELETE FROM ${tbl}${whereSql} RETURNING *`;
        const res = await this.pool.query(sql, params);
        return this.finalizeRows(res.rows as Record<string, unknown>[]);
      }

      return { data: null, error: { message: 'Unsupported operation' } };
    } catch (err) {
      const pgErr = err as { code?: string; message?: string };
      return {
        data: null,
        error: {
          code: pgErr?.code,
          message: pgErr?.message ?? 'Postgres query failed',
        },
      };
    }
  }
}

class PostgresStorageBucket {
  constructor(
    private readonly pool: Pool,
    private readonly bucketName: string
  ) {}

  async upload(
    objectPath: string,
    body: Buffer | Uint8Array | string,
    options?: { contentType?: string; upsert?: boolean }
  ): Promise<{ data: { path: string } | null; error: DbError | null }> {
    try {
      const buf = typeof body === 'string' ? Buffer.from(body, 'utf8') : Buffer.from(body);
      const b64 = buf.toString('base64');
      const contentType = options?.contentType || 'application/octet-stream';
      await this.pool.query(
        `INSERT INTO public.storage_objects (bucket, path, content_type, data)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (bucket, path) DO UPDATE
           SET content_type = EXCLUDED.content_type, data = EXCLUDED.data, updated_at = now()`,
        [this.bucketName, objectPath, contentType, b64]
      );
      return { data: { path: objectPath }, error: null };
    } catch (err) {
      return {
        data: null,
        error: { message: err instanceof Error ? err.message : 'Storage upload failed' },
      };
    }
  }

  async list(prefix?: string): Promise<{ data: Array<{ name: string }> | null; error: DbError | null }> {
    try {
      const normalized = prefix ? `${prefix.replace(/^\/+|\/+$/g, '')}/` : '';
      const res = await this.pool.query<{ path: string }>(
        `SELECT path FROM public.storage_objects WHERE bucket = $1 AND path LIKE $2`,
        [this.bucketName, `${normalized}%`]
      );
      const items = res.rows.map((r) => ({
        name: r.path.startsWith(normalized) ? r.path.slice(normalized.length) : r.path,
      }));
      return { data: items, error: null };
    } catch (err) {
      return {
        data: null,
        error: { message: err instanceof Error ? err.message : 'Storage list failed' },
      };
    }
  }

  async remove(paths: string[]): Promise<{ data: unknown[] | null; error: DbError | null }> {
    try {
      if (paths.length === 0) return { data: [], error: null };
      await this.pool.query(
        `DELETE FROM public.storage_objects WHERE bucket = $1 AND path = ANY($2)`,
        [this.bucketName, paths]
      );
      return { data: [], error: null };
    } catch (err) {
      return {
        data: null,
        error: { message: err instanceof Error ? err.message : 'Storage delete failed' },
      };
    }
  }

  async createSignedUrl(
    objectPath: string,
    _expiresInSec: number
  ): Promise<{ data: { signedUrl: string } | null; error: DbError | null }> {
    try {
      const res = await this.pool.query<{ content_type: string; data: string }>(
        `SELECT content_type, data FROM public.storage_objects WHERE bucket = $1 AND path = $2 LIMIT 1`,
        [this.bucketName, objectPath]
      );
      const row = res.rows[0];
      if (!row) {
        return { data: null, error: { message: 'Object not found' } };
      }
      return {
        data: { signedUrl: `data:${row.content_type};base64,${row.data}` },
        error: null,
      };
    } catch (err) {
      return {
        data: null,
        error: { message: err instanceof Error ? err.message : 'Signed URL failed' },
      };
    }
  }
}

export class NeonDbClient {
  public readonly storage: { from: (bucketName: string) => PostgresStorageBucket };

  constructor(public readonly pool: Pool) {
    this.storage = {
      from: (bucketName: string) => new PostgresStorageBucket(this.pool, bucketName),
    };
  }

  from(tableName: string): NeonQueryBuilder {
    return new NeonQueryBuilder(this.pool, tableName);
  }

  async rpc(fnName: string): Promise<DbResult<any>> {
    if (fnName !== 'claim_job') {
      return { data: null, error: { message: `Unknown RPC: ${fnName}` } };
    }
    try {
      const res = await this.pool.query(`SELECT * FROM public.claim_job()`);
      return { data: res.rows, error: null };
    } catch (err) {
      return {
        data: null,
        error: { message: err instanceof Error ? err.message : 'claim_job failed' },
      };
    }
  }
}

export function getServiceClient(env: AppEnv): NeonDbClient | null {
  const pool = getPool(env);
  if (!pool) return null;
  return new NeonDbClient(pool);
}

export function createUserClient(env: AppEnv, _accessToken: string): NeonDbClient {
  const client = getServiceClient(env);
  if (!client) {
    throw new Error('DATABASE_URL must be configured');
  }
  return client;
}
