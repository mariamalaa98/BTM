// In-memory Dataverse used only by the Playwright e2e build (vite.e2e.config.ts).
// It mimics the parts of the Power Apps data client that dataverseHost.js calls:
// OData-style list/get/create/update/delete, lookup binds, and getEntityMetadata.
import powerConfig from '../../power.config.json';
import { SCHEMA, buildSeed } from './seed.js';

const sources = powerConfig.databaseReferences?.['default.cds']?.dataSources || {};
const SET_TO_LOGICAL = {};
const LOGICAL_TO_SET = {};
for (const key of Object.keys(sources)) {
  const ds = sources[key];
  if (ds && ds.logicalName && ds.entitySetName) {
    SET_TO_LOGICAL[ds.entitySetName] = ds.logicalName;
    LOGICAL_TO_SET[ds.logicalName] = ds.entitySetName;
  }
}

const FMT = '@OData.Community.Display.V1.FormattedValue';
const tables = {};
let counter = 0;
const faults = [];
const calls = [];

export const pidOf = (logical) => (SCHEMA.primaryId[logical] || logical + 'id');
export const nameColOf = (logical) => SCHEMA.primaryName[logical] || 'btm_name';

function logicalOf(tableName) {
  return SET_TO_LOGICAL[tableName] || tableName;
}
function rows(logical) {
  if (!tables[logical]) tables[logical] = [];
  return tables[logical];
}
export function newId() {
  counter += 1;
  return 'e2e00000-0000-4000-8000-' + String(counter).padStart(12, '0');
}
function findRow(logical, id) {
  const key = pidOf(logical);
  const clean = String(id).replace(/[{}]/g, '').toLowerCase();
  return rows(logical).find((r) => String(r[key]).toLowerCase() === clean);
}
function displayName(logical, id) {
  const r = findRow(logical, id);
  return r ? r[nameColOf(logical)] || '' : '';
}

/* Writes: "nav@odata.bind": "/set(id)" becomes _nav_value plus its formatted name. */
function applyWrite(logical, row, data) {
  // Like Dataverse, a text value longer than its column allows fails the whole write.
  for (const col of (SCHEMA.text && SCHEMA.text[logical]) || []) {
    const v = data && data[col.name];
    if (typeof v === 'string' && v.length > col.max) {
      throw new Error(`A validation error occurred.  The length of the '${col.name}' attribute of the '${logical}' entity exceeded the maximum allowed length of '${col.max}'.`);
    }
  }
  // Like Dataverse, a number outside its column's range fails the whole write, in Dataverse's own wording.
  for (const col of (SCHEMA.numeric && SCHEMA.numeric[logical]) || []) {
    const v = data && data[col.name];
    if (typeof v !== 'number' || (col.min == null && col.max == null)) continue;
    if ((col.min != null && v < col.min) || (col.max != null && v > col.max)) {
      throw new Error(col.type === 'Integer'
        ? `A validation error occurred. The value ${v} of '${col.name}' on record of type '${logical}' is outside the valid range. Minimum Value: ${col.min}, Maximum value: ${col.max}`
        : `A validation error occurred for ${logical}.${col.name}. The value ${v} of type System.Decimal is outside the valid range(${col.min} to ${col.max}).`);
    }
  }
  for (const [k, v] of Object.entries(data || {})) {
    const bind = k.match(/^(.+)@odata\.bind$/);
    if (bind) {
      const attr = bind[1];
      if (v == null) {
        row['_' + attr + '_value'] = null;
        row['_' + attr + '_value' + FMT] = undefined;
        continue;
      }
      const m = String(v).match(/^\/?([^()]+)\(([^)]+)\)$/);
      if (!m) throw new Error('Bad @odata.bind value for ' + attr + ': ' + v);
      const target = logicalOf(m[1]);
      const id = m[2].replace(/[{}]/g, '');
      if (!findRow(target, id)) throw new Error('Referenced ' + target + ' ' + id + ' does not exist');
      row['_' + attr + '_value'] = id;
      row['_' + attr + '_value' + FMT] = displayName(target, id);
      continue;
    }
    row[k] = v;
    formatChoice(logical, row, k);
  }
  return row;
}
function formatChoice(logical, row, field) {
  const map = SCHEMA.choices && SCHEMA.choices[logical] && SCHEMA.choices[logical][field];
  if (!map) return;
  const v = row[field];
  row[field + FMT] = v == null ? undefined : map[v];
}

/* ---------- OData $filter: eq / ne / gt / lt / ge / le, and / or / not, parentheses ---------- */
function tokenize(src) {
  const re = /\s*(\(|\)|'(?:[^']|'')*'|[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}|[A-Za-z_][\w.@]*|-?\d+(?:\.\d+)?)/y;
  const out = [];
  let i = 0;
  while (i < src.length) {
    if (/\s/.test(src[i])) { i++; continue; }
    re.lastIndex = i;
    const m = re.exec(src);
    if (!m) throw new Error('Unsupported $filter near: ' + src.slice(i));
    out.push(m[1]);
    i = re.lastIndex;
  }
  return out;
}
function literal(tok) {
  if (tok === 'null') return null;
  if (tok === 'true') return true;
  if (tok === 'false') return false;
  if (tok.startsWith("'")) return tok.slice(1, -1).replace(/''/g, "'");
  if (/^-?\d+(\.\d+)?$/.test(tok)) return Number(tok);
  return tok; // guid
}
function compare(a, op, b) {
  const norm = (x) => (typeof x === 'string' && /^[0-9a-f-]{36}$/i.test(x) ? x.toLowerCase() : x);
  const l = a === undefined ? null : norm(a);
  const r = norm(b);
  switch (op) {
    case 'eq': return l === r || (l != null && r != null && String(l) === String(r));
    case 'ne': return !compare(a, 'eq', b);
    case 'gt': return l != null && l > r;
    case 'lt': return l != null && l < r;
    case 'ge': return l != null && l >= r;
    case 'le': return l != null && l <= r;
    default: throw new Error('Unsupported operator ' + op);
  }
}
function parseFilter(src) {
  const toks = tokenize(src);
  let p = 0;
  const peek = () => toks[p];
  const next = () => toks[p++];
  function primary() {
    if (peek() === '(') { next(); const e = orExpr(); if (next() !== ')') throw new Error('Missing ) in $filter'); return e; }
    if (peek() === 'not') { next(); const e = primary(); return (r) => !e(r); }
    const field = next();
    const op = next();
    const value = literal(next());
    return (r) => compare(r[field], op, value);
  }
  function andExpr() { let e = primary(); while (peek() === 'and') { next(); const a = e, b = primary(); e = (r) => a(r) && b(r); } return e; }
  function orExpr() { let e = andExpr(); while (peek() === 'or') { next(); const a = e, b = andExpr(); e = (r) => a(r) || b(r); } return e; }
  const fn = orExpr();
  if (p !== toks.length) throw new Error('Unparsed $filter tail: ' + toks.slice(p).join(' '));
  return fn;
}

function project(logical, row, select) {
  if (!select || !select.length) return { ...row };
  const out = {};
  const pid = pidOf(logical);
  out[pid] = row[pid];
  for (const col of select) {
    out[col] = row[col] === undefined ? null : row[col];
    if (row[col + FMT] !== undefined) out[col + FMT] = row[col + FMT];
  }
  return out;
}
function sortRows(list, orderBy) {
  if (!orderBy || !orderBy.length) return list;
  const keys = orderBy.map((s) => { const [f, d] = s.split(/\s+/); return { f, desc: /desc/i.test(d || '') }; });
  return list.slice().sort((a, b) => {
    for (const { f, desc } of keys) {
      const x = a[f], y = b[f];
      if (x === y) continue;
      if (x == null) return desc ? 1 : -1;
      if (y == null) return desc ? -1 : 1;
      const c = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y));
      if (c) return desc ? -c : c;
    }
    return 0;
  });
}

function takeFault(op, logical) {
  const i = faults.findIndex((f) => f.op === op && (!f.table || f.table === logical));
  if (i < 0) return null;
  return faults.splice(i, 1)[0];
}
function fail(message) {
  return { success: false, error: { message } };
}
async function guarded(op, tableName, fn) {
  const logical = logicalOf(tableName);
  calls.push({ op, table: logical });
  const f = takeFault(op, logical);
  if (f) return fail(f.message || 'Injected ' + op + ' failure on ' + logical);
  try { return { success: true, ...(await fn(logical)) }; }
  catch (e) { return fail(e && e.message ? e.message : String(e)); }
}

export const client = {
  retrieveMultipleRecordsAsync(tableName, options) {
    return guarded('list', tableName, (logical) => {
      const o = options || {};
      let list = rows(logical);
      if (o.filter) { const pred = parseFilter(o.filter); list = list.filter(pred); }
      list = sortRows(list, o.orderBy);
      if (o.top) list = list.slice(0, o.top);
      return { data: list.map((r) => project(logical, r, o.select)) };
    });
  },
  retrieveRecordAsync(tableName, id) {
    return guarded('get', tableName, (logical) => {
      const r = findRow(logical, id);
      if (!r) throw Object.assign(new Error('404 ' + logical + ' ' + id + ' not found'), { status: 404 });
      return { data: { ...r } };
    });
  },
  createRecordAsync(tableName, data) {
    return guarded('create', tableName, (logical) => {
      const pid = pidOf(logical);
      const row = { [pid]: newId(), createdon: new Date().toISOString() };
      applyWrite(logical, row, data);
      rows(logical).push(row);
      return { data: { ...row } };
    });
  },
  updateRecordAsync(tableName, id, data) {
    return guarded('update', tableName, (logical) => {
      const r = findRow(logical, id);
      if (!r) throw new Error('404 ' + logical + ' ' + id + ' not found');
      applyWrite(logical, r, data);
      return { data: { ...r } };
    });
  },
  deleteRecordAsync(tableName, id) {
    return guarded('delete', tableName, (logical) => {
      const list = rows(logical);
      const r = findRow(logical, id);
      if (!r) throw new Error('404 ' + logical + ' ' + id + ' not found');
      list.splice(list.indexOf(r), 1);
      return {};
    });
  },
  uploadFileToRecord(tableName, id, column, fileName, file) {
    return guarded('upload', tableName, async (logical) => {
      const r = findRow(logical, id);
      if (!r) throw new Error('404 ' + logical + ' ' + id + ' not found');
      const buf = new Uint8Array(await file.arrayBuffer());
      r['__file_' + column] = { fileName, bytes: buf };
      r[column + '_name'] = fileName;
      return {};
    });
  },
  downloadFileFromRecord(tableName, id, column) {
    return guarded('download', tableName, (logical) => {
      const r = findRow(logical, id);
      const f = r && r['__file_' + column];
      if (!f) throw new Error('404 no file');
      return { data: f.bytes, fileName: f.fileName };
    });
  },
  executeAsync(req) {
    const params = req && req.dataverseRequest && req.dataverseRequest.parameters;
    return guarded('metadata', params && params.tableName, (logical) => {
      if (!req.dataverseRequest || req.dataverseRequest.action !== 'getEntityMetadata') throw new Error('Unsupported executeAsync');
      const schema = (params.options && params.options.schema) || {};
      const data = {
        LogicalName: logical,
        PrimaryIdAttribute: pidOf(logical),
        PrimaryNameAttribute: nameColOf(logical),
        EntitySetName: LOGICAL_TO_SET[logical] || logical,
      };
      if (schema.manyToOne) {
        data.ManyToOneRelationships = Object.entries(SCHEMA.lookups[logical] || {}).map(([attr, target]) => ({
          ReferencingEntity: logical,
          ReferencingAttribute: attr,
          ReferencingEntityNavigationPropertyName: attr,
          ReferencedEntity: target,
        }));
      }
      if (schema.columns) {
        data.Attributes = (SCHEMA.numeric[logical] || []).map((a) => ({
          LogicalName: a.name,
          AttributeType: a.type || 'Decimal',
          IsCustomAttribute: true,
          ...(a.min != null ? { MinValue: a.min } : {}),
          ...(a.max != null ? { MaxValue: a.max } : {}),
          DisplayName: { UserLocalizedLabel: { Label: a.label } },
        })).concat(((SCHEMA.text && SCHEMA.text[logical]) || []).map((a) => ({
          LogicalName: a.name,
          AttributeType: a.memo ? 'Memo' : 'String',
          MaxLength: a.max,
          IsCustomAttribute: true,
          DisplayName: { UserLocalizedLabel: { Label: a.label } },
        })));
      }
      return { data };
    });
  },
};

/* Seed: lookups are given as {lk:[target, id]} and resolved into _x_value + formatted name. */
function load() {
  for (const k of Object.keys(tables)) delete tables[k];
  const seed = buildSeed();
  for (const [logical, list] of Object.entries(seed)) {
    for (const src of list) {
      const row = {};
      row[pidOf(logical)] = src.id;
      row.createdon = src.createdon || '2026-11-01T08:00:00Z';
      for (const [k, v] of Object.entries(src)) {
        if (k === 'id' || k === 'createdon') continue;
        if (v && typeof v === 'object' && Array.isArray(v.lk)) continue;
        row[k] = v;
        formatChoice(logical, row, k);
      }
      rows(logical).push(row);
    }
  }
  for (const [logical, list] of Object.entries(seed)) {
    list.forEach((src) => {
      const row = findRow(logical, src.id);
      for (const [k, v] of Object.entries(src)) {
        if (v && typeof v === 'object' && Array.isArray(v.lk)) {
          row['_' + k + '_value'] = v.lk[1];
          row['_' + k + '_value' + FMT] = displayName(v.lk[0], v.lk[1]);
        }
      }
    });
  }
}
load();

/* Test hooks: inspect the store and inject failures from Playwright via page.evaluate. */
if (typeof window !== 'undefined') {
  window.__dv = {
    rows: (logical) => rows(logical).map((r) => ({ ...r })),
    find: (logical, id) => { const r = findRow(logical, id); return r ? { ...r } : null; },
    failNext: (op, table, message) => { faults.push({ op, table, message }); },
    calls: () => calls.slice(),
    reset: () => { faults.length = 0; calls.length = 0; load(); },
  };
}
