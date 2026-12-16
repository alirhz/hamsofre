import { drizzle } from 'drizzle-orm/node-postgres';
import { getTableName, getTableColumns } from 'drizzle-orm';
import { Pool } from 'pg';
import fs from 'fs';
import path from 'path';
import * as schema from './schema.ts';

type DbInstance = ReturnType<typeof drizzle<typeof schema>>;

const hasDatabaseConfig = Boolean(process.env.DATABASE_URL || process.env.SQL_HOST);

export const createPool = () => {
  if (process.env.DATABASE_URL) {
    const useSsl = !/localhost|127\.0\.0\.1/i.test(process.env.DATABASE_URL);
    return new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: useSsl ? { rejectUnauthorized: false } : undefined,
      connectionTimeoutMillis: 15000,
      max: process.env.VERCEL === "1" ? 1 : 10,
      idleTimeoutMillis: 10000,
    });
  }

  return new Pool({
    host: process.env.SQL_HOST,
    user: process.env.SQL_USER,
    password: process.env.SQL_PASSWORD,
    database: process.env.SQL_DB_NAME,
    connectionTimeoutMillis: 15000,
    max: process.env.VERCEL === "1" ? 1 : 10,
    idleTimeoutMillis: 10000,
  });
};

// In-memory mock store for Drizzle ORM when no PostgreSQL database is configured
function createInMemoryDb(): DbInstance {
  const tables: Record<string, any[]> = {
    users: [],
    recipes: [],
    saved_recipes: [],
    generated_history: [],
  };
  const counters: Record<string, number> = {
    users: 1,
    saved_recipes: 1,
    generated_history: 1,
  };

  // Map SQL column names (e.g. user_id) -> Drizzle JS property names (e.g. userId)
  const columnMapByTable: Record<string, Record<string, string>> = {};
  for (const tbl of [schema.users, schema.recipes, schema.savedRecipes, schema.generatedHistory]) {
    const tName = getTableName(tbl);
    const cols = getTableColumns(tbl);
    const colMap: Record<string, string> = {};
    for (const [jsKey, colObj] of Object.entries(cols)) {
      colMap[(colObj as any).name] = jsKey;
    }
    columnMapByTable[tName] = colMap;
  }

  // Pre-seed demo users from users_db.json if available
  try {
    const usersPath = path.join(process.cwd(), 'users_db.json');
    if (fs.existsSync(usersPath)) {
      const parsedUsers = JSON.parse(fs.readFileSync(usersPath, 'utf-8'));
      if (Array.isArray(parsedUsers)) {
        for (const u of parsedUsers) {
          const id = counters.users++;
          tables.users.push({
            id,
            uid: u.uid || u.id || `user-${id}`,
            email: (u.email || '').toLowerCase(),
            password: u.password || '',
            dietaryPreferences: u.dietaryPreferences || 'همه غذاها (بدون محدودیت)',
            name: u.name || '',
            role: u.role || 'user',
            createdAt: u.createdAt ? new Date(u.createdAt) : new Date(),
          });
          if (Array.isArray(u.savedRecipes)) {
            for (const recipeId of u.savedRecipes) {
              tables.saved_recipes.push({
                id: counters.saved_recipes++,
                userId: id,
                recipeId,
                createdAt: new Date(),
              });
            }
          }
        }
      }
    }
  } catch (err) {
    console.warn('[AI Studio] Could not pre-seed mock users:', err);
  }

  function resolveJsKey(tableName: string, sqlColName: string): string {
    return columnMapByTable[tableName]?.[sqlColName] || sqlColName;
  }

  // Evaluate Drizzle SQL condition (eq / and) against row context
  function matchCondition(cond: any, rowByTable: Record<string, any>): boolean {
    if (!cond) return true;
    const chunks: any[] = cond.queryChunks;
    if (!Array.isArray(chunks)) return true;

    // Check for compound AND expressions (nested SQL chunks)
    const nestedSql = chunks.filter((c) => c && typeof c === 'object' && Array.isArray(c.queryChunks));
    if (nestedSql.length > 0) {
      return nestedSql.every((sub) => matchCondition(sub, rowByTable));
    }

    // Simple binary comparison: col = param OR col1 = col2
    const cols = chunks.filter((c) => c && typeof c === 'object' && c.name && c.table);
    const params = chunks.filter((c) => c && typeof c === 'object' && 'value' in c && c.encoder);

    if (cols.length === 1 && params.length === 1) {
      const tName = getTableName(cols[0].table);
      const jsKey = resolveJsKey(tName, cols[0].name);
      const row = rowByTable[tName];
      return row ? row[jsKey] === params[0].value : false;
    }

    if (cols.length === 2) {
      const t1 = getTableName(cols[0].table);
      const k1 = resolveJsKey(t1, cols[0].name);
      const t2 = getTableName(cols[1].table);
      const k2 = resolveJsKey(t2, cols[1].name);
      const r1 = rowByTable[t1];
      const r2 = rowByTable[t2];
      return Boolean(r1 && r2 && r1[k1] === r2[k2]);
    }

    return true;
  }

  const mockDb = {
    select(fields?: Record<string, any>) {
      let fromTableName = '';
      let joinTableName = '';
      let joinCond: any = null;
      let whereCond: any = null;
      let limitVal: number | null = null;

      const execute = async () => {
        const baseRows = tables[fromTableName] || [];
        let results: any[] = [];

        if (joinTableName) {
          const joinRows = tables[joinTableName] || [];
          for (const baseRow of baseRows) {
            for (const joinRow of joinRows) {
              const ctx = { [fromTableName]: baseRow, [joinTableName]: joinRow };
              if (matchCondition(joinCond, ctx) && matchCondition(whereCond, ctx)) {
                if (fields) {
                  const projected: Record<string, any> = {};
                  for (const [alias, target] of Object.entries(fields)) {
                    const targetTableName = getTableName(target);
                    projected[alias] = { ...ctx[targetTableName] };
                  }
                  results.push(projected);
                } else {
                  results.push({ ...baseRow });
                }
              }
            }
          }
        } else {
          for (const baseRow of baseRows) {
            const ctx = { [fromTableName]: baseRow };
            if (matchCondition(whereCond, ctx)) {
              results.push({ ...baseRow });
            }
          }
        }

        if (limitVal !== null) {
          results = results.slice(0, limitVal);
        }
        return results;
      };

      const builder: any = {
        from(table: any) {
          fromTableName = getTableName(table);
          return builder;
        },
        innerJoin(table: any, cond: any) {
          joinTableName = getTableName(table);
          joinCond = cond;
          return builder;
        },
        where(cond: any) {
          whereCond = cond;
          return builder;
        },
        limit(n: number) {
          limitVal = n;
          return builder;
        },
        then(resolve: any, reject: any) {
          return execute().then(resolve, reject);
        },
      };
      return builder;
    },

    insert(table: any) {
      const tableName = getTableName(table);
      let itemsToInsert: any[] = [];
      let ignoreConflict = false;

      const execute = async () => {
        const list = tables[tableName] || (tables[tableName] = []);
        const inserted: any[] = [];

        for (const raw of itemsToInsert) {
          if (tableName === 'recipes') {
            const exists = list.some((r) => r.id === raw.id);
            if (exists) {
              if (ignoreConflict) continue;
              throw new Error(`Duplicate recipe id: ${raw.id}`);
            }
            const record = {
              calories: null,
              priceTierValue: null,
              createdByUid: null,
              createdAt: new Date(),
              ...raw,
            };
            list.push(record);
            inserted.push({ ...record });
          } else {
            const nextId = counters[tableName] ? counters[tableName]++ : list.length + 1;
            const record = {
              id: nextId,
              createdAt: new Date(),
              ...raw,
            };
            list.push(record);
            inserted.push({ ...record });
          }
        }

        return inserted;
      };

      const builder: any = {
        values(vals: any) {
          itemsToInsert = Array.isArray(vals) ? vals : [vals];
          return builder;
        },
        onConflictDoNothing() {
          ignoreConflict = true;
          return builder;
        },
        returning() {
          return execute();
        },
        then(resolve: any, reject: any) {
          return execute().then(resolve, reject);
        },
      };
      return builder;
    },

    update(table: any) {
      const tableName = getTableName(table);
      let patch: Record<string, any> = {};
      let whereCond: any = null;

      const execute = async () => {
        const list = tables[tableName] || [];
        const updated: any[] = [];
        for (let i = 0; i < list.length; i++) {
          if (matchCondition(whereCond, { [tableName]: list[i] })) {
            list[i] = { ...list[i], ...patch };
            updated.push({ ...list[i] });
          }
        }
        return updated;
      };

      const builder: any = {
        set(vals: Record<string, any>) {
          patch = vals;
          return builder;
        },
        where(cond: any) {
          whereCond = cond;
          return builder;
        },
        returning() {
          return execute();
        },
        then(resolve: any, reject: any) {
          return execute().then(resolve, reject);
        },
      };
      return builder;
    },

    delete(table: any) {
      const tableName = getTableName(table);
      let whereCond: any = null;

      const execute = async () => {
        const list = tables[tableName] || [];
        const deletedIds: any[] = [];
        tables[tableName] = list.filter((row) => {
          const matches = matchCondition(whereCond, { [tableName]: row });
          if (matches) deletedIds.push(row.id);
          return !matches;
        });
        // Cascade deletes for saved_recipes when a recipe or user is removed
        if (tableName === 'recipes' && deletedIds.length > 0) {
          tables.saved_recipes = tables.saved_recipes.filter((s) => !deletedIds.includes(s.recipeId));
        } else if (tableName === 'users' && deletedIds.length > 0) {
          tables.saved_recipes = tables.saved_recipes.filter((s) => !deletedIds.includes(s.userId));
        }
        return [];
      };

      const builder: any = {
        where(cond: any) {
          whereCond = cond;
          return builder;
        },
        then(resolve: any, reject: any) {
          return execute().then(resolve, reject);
        },
      };
      return builder;
    },
  };

  return mockDb as unknown as DbInstance;
}

let pool: Pool;
let db: DbInstance;

if (hasDatabaseConfig) {
  try {
    pool = createPool();
    pool.on('error', (err) => {
      console.error('Unexpected error on idle SQL pool client:', err);
    });
    db = drizzle(pool, { schema });
  } catch (err) {
    console.warn('[AI Studio] Database connection failed — using in-memory mock:', err);
    pool = {
      query: async () => ({ rows: [] }),
      connect: async () => ({ query: async () => ({ rows: [] }), release: () => {} }),
      on: () => {},
    } as unknown as Pool;
    db = createInMemoryDb();
  }
} else {
  console.warn('[AI Studio] Database not connected — using in-memory mock');
  pool = {
    query: async () => ({ rows: [] }),
    connect: async () => ({ query: async () => ({ rows: [] }), release: () => {} }),
    on: () => {},
  } as unknown as Pool;
  db = createInMemoryDb();
}

export { pool, db };
export * as dbSchema from './schema.ts';
