// Transport for the ported web resource. The screen logic still calls L/G/C/U/D,
// metadata discovery, and the org-linkage raw reads/writes. This module only
// replaces Xrm.WebApi and cookie-authenticated fetch with the code app data client.
import { getContext } from '@microsoft/power-apps/app';
import { getClient } from '@microsoft/power-apps/data';
import { dataSourcesInfo } from '../../../.power/schemas/appschemas/dataSourcesInfo';
import powerConfig from '../../../power.config.json';

const client = getClient(dataSourcesInfo);

const LOGICAL_TO_SET = {};
const sources = powerConfig.databaseReferences?.['default.cds']?.dataSources || {};
for (const key of Object.keys(sources)) {
  const ds = sources[key];
  if (ds && ds.logicalName && ds.entitySetName) LOGICAL_TO_SET[ds.logicalName] = ds.entitySetName;
}

const TYPE_BY_CODE = {
  0: 'Boolean', 1: 'Customer', 2: 'DateTime', 3: 'Decimal', 4: 'Double', 5: 'Integer',
  6: 'Lookup', 7: 'Memo', 8: 'Money', 9: 'Owner', 10: 'PartyList', 11: 'Picklist',
  12: 'State', 13: 'Status', 14: 'String', 15: 'Uniqueidentifier', 16: 'CalendarRules',
  17: 'Virtual', 18: 'BigInt', 19: 'ManagedProperty', 20: 'EntityName',
};
const NUMERIC = new Set(['Decimal', 'Integer', 'Money', 'Double']);

function tableOf(logical) {
  const name = LOGICAL_TO_SET[logical];
  if (!name) throw new Error('Table ' + logical + ' is not a data source on this code app');
  return name;
}

const TEXT_TYPES = new Set(['String', 'Memo']);
// Text limits read so far, by table. Used to name the column in a "too long" error.
const textLimitCache = new Map();

function labelOf(attribute) {
  const d = attribute && attribute.DisplayName;
  return (d && ((d.UserLocalizedLabel && d.UserLocalizedLabel.Label) || (d.LocalizedLabels && d.LocalizedLabels[0] && d.LocalizedLabels[0].Label))) || '';
}

// Dataverse: "The length of the 'btm_name' attribute of the 'btm_process' entity exceeded the maximum allowed length of '100'."
const TOO_LONG = /length of the '([^']+)' attribute of the '([^']+)' entity exceeded the maximum allowed length of '(\d+)'/i;

/** Turns Dataverse's technical "exceeded the maximum allowed length" error into a sentence a user can act on. */
function readableMessage(message) {
  const m = TOO_LONG.exec(String(message || ''));
  if (!m) return message;
  const [, column, table, max] = m;
  const label = (textLimitCache.get(table) || {})[column]?.label;
  return (label ? `"${label}"` : 'A text field') + ` is too long. It can have at most ${max} characters; shorten it and try again.`;
}

function errorMessage(error, fallback) {
  if (!error) return fallback;
  if (typeof error === 'string') return readableMessage(error);
  if (error.message) return readableMessage(error.message);
  if (error.error && error.error.message) return readableMessage(error.error.message);
  return fallback;
}

function assertOk(res, fallback) {
  if (res && res.success === false) {
    const err = new Error(errorMessage(res.error, fallback));
    if (res.error && (res.error.status === 404 || res.error.statusCode === 404 || /404/.test(err.message))) err.status = 404;
    throw err;
  }
  return res;
}

function recordId(data) {
  if (!data || typeof data !== 'object') return '';
  if (typeof data.id === 'string') return data.id.replace(/[{}]/g, '');
  for (const k of Object.keys(data)) {
    if (/id$/i.test(k) && !k.includes('@') && !k.includes('_value') && typeof data[k] === 'string' && /[0-9a-f-]{36}/i.test(data[k])) return data[k];
  }
  return '';
}

function queryOptions(o) {
  const src = o || {};
  const options = { maxPageSize: 5000 };
  if (src.select) options.select = String(src.select).split(',').map((s) => s.trim()).filter(Boolean);
  if (src.filter) options.filter = src.filter;
  if (src.orderby) options.orderBy = String(src.orderby).split(',').map((s) => s.trim()).filter(Boolean);
  if (src.top) options.top = src.top;
  return options;
}

function attrType(a) {
  if (!a) return '';
  if (typeof a.AttributeType === 'string') return a.AttributeType.replace(/Type$/, '');
  if (typeof a.AttributeType === 'number') return TYPE_BY_CODE[a.AttributeType] || '';
  const named = a.AttributeTypeName && a.AttributeTypeName.Value;
  if (typeof named === 'string') return named.replace(/Type$/, '');
  return '';
}

export function createDataverseHost() {
  let user = { userName: '', userId: '', userMail: '' };
  const metaCache = new Map();

  async function entityMeta(logical, schema) {
    const key = logical + ':' + JSON.stringify(schema || {});
    if (metaCache.has(key)) return metaCache.get(key);
    const metadata = ['LogicalName', 'PrimaryNameAttribute', 'PrimaryIdAttribute', 'EntitySetName'];
    const res = await client.executeAsync({
      dataverseRequest: {
        action: 'getEntityMetadata',
        parameters: {
          tableName: tableOf(logical),
          options: { metadata, schema },
        },
      },
    });
    assertOk(res, 'metadata ' + logical);
    const data = res.data || {};
    metaCache.set(key, data);
    return data;
  }

  return {
    async connect() {
      const ctx = await getContext();
      const u = (ctx && ctx.user) || {};
      user = {
        userName: u.fullName || u.displayName || u.name || u.userPrincipalName || '',
        userId: String(u.systemUserId || u.objectId || u.aadObjectId || u.id || '').replace(/[{}]/g, ''),
        userMail: u.userPrincipalName || u.email || '',
      };
    },
    user() {
      return user;
    },
    async list(logical, o) {
      const options = queryOptions(o);
      const rows = [];
      let skipToken;
      do {
        const res = assertOk(
          await client.retrieveMultipleRecordsAsync(tableOf(logical), skipToken ? { ...options, skipToken } : options),
          'list ' + logical
        );
        rows.push(...(res.data || []));
        if (options.top) break;
        skipToken = res.skipToken;
      } while (skipToken);
      return rows;
    },
    async get(logical, id) {
      const res = assertOk(await client.retrieveRecordAsync(tableOf(logical), id), 'get ' + logical);
      return res.data;
    },
    async create(logical, data) {
      const res = assertOk(await client.createRecordAsync(tableOf(logical), data), 'create ' + logical);
      return recordId(res.data);
    },
    async update(logical, id, data) {
      const res = assertOk(await client.updateRecordAsync(tableOf(logical), id, data), 'update ' + logical);
      return res.data;
    },
    async remove(logical, id) {
      assertOk(await client.deleteRecordAsync(tableOf(logical), id), 'delete ' + logical);
    },
    async upload(logical, id, column, file) {
      const res = assertOk(
        await client.uploadFileToRecord(tableOf(logical), id, column, file.name, file),
        'Upload failed. Ensure the ' + column + ' column was provisioned.'
      );
      return res;
    },
    async download(logical, id, column) {
      const res = await client.downloadFileFromRecord(tableOf(logical), id, column);
      if (!res || res.success === false) {
        const message = errorMessage(res && res.error, 'Download failed');
        const err = new Error(message);
        if (/404|204|no file|does not exist/i.test(message)) err.status = 404;
        throw err;
      }
      let bytes = res.data;
      if (typeof bytes === 'string') {
        const bin = atob(bytes);
        const out = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
        bytes = out;
      }
      return { bytes, fileName: res.fileName || '' };
    },
    /** Text and multi-line text columns of a table, with their maximum length and display label. */
    async textLimits(logical) {
      const meta = await entityMeta(logical, { columns: 'all' });
      const limits = {};
      (meta.Attributes || []).forEach((a) => {
        if (!TEXT_TYPES.has(attrType(a)) || typeof a.MaxLength !== 'number' || a.MaxLength <= 0) return;
        limits[a.LogicalName] = { max: a.MaxLength, label: labelOf(a) };
      });
      textLimitCache.set(logical, limits);
      return limits;
    },
    async fetchMetadata(url) {
      const u = String(url);
      if (u.includes('/RelationshipDefinitions/')) {
        const filter = decodeURIComponent((u.match(/\$filter=([^&]+)/) || [])[1] || '');
        const names = [...filter.matchAll(/ReferencingEntity eq '([^']+)'/g)].map((m) => m[1]);
        const groups = await Promise.all(names.map((logical) => entityMeta(logical, { manyToOne: true })));
        const value = [];
        groups.forEach((meta) => {
          (meta.ManyToOneRelationships || []).forEach((r) => value.push(r));
        });
        return { value };
      }
      if (u.includes('/Attributes?')) {
        const logical = (u.match(/LogicalName='([^']+)'/) || [])[1];
        const meta = await entityMeta(logical, { columns: 'all' });
        const value = (meta.Attributes || [])
          .filter((a) => a.IsCustomAttribute && NUMERIC.has(attrType(a)))
          .map((a) => ({
            LogicalName: a.LogicalName,
            AttributeType: attrType(a),
            DisplayName: a.DisplayName,
          }));
        return { value };
      }
      if (u.includes('/EntityDefinitions')) {
        const filter = decodeURIComponent((u.match(/\$filter=([^&]+)/) || [])[1] || '');
        const names = [...filter.matchAll(/LogicalName eq '([^']+)'/g)].map((m) => m[1]);
        const metas = await Promise.all(names.map((logical) => entityMeta(logical, {})));
        return {
          value: metas.map((meta, i) => ({
            LogicalName: meta.LogicalName || names[i],
            PrimaryNameAttribute: meta.PrimaryNameAttribute,
            PrimaryIdAttribute: meta.PrimaryIdAttribute,
            EntitySetName: meta.EntitySetName,
          })),
        };
      }
      throw new Error('Unsupported metadata request');
    },
  };
}
