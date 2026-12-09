/**
 * BTM-specific wrapper around the kit's `@microsoft/power-apps/data` shim.
 *
 * Why: src/features/btm/dataverseHost.js calls
 *   client.executeAsync({ dataverseRequest: { action: 'getEntityMetadata',
 *     parameters: { tableName: <ENTITY SET NAME>, options: { metadata, schema } } } })
 * and reads, depending on `schema`:
 *   - { manyToOne: true }  -> ManyToOneRelationships (lookup navigation-property discovery)
 *   - { columns: 'all' }   -> Attributes
 *   - {}                   -> LogicalName / PrimaryNameAttribute / PrimaryIdAttribute / EntitySetName
 * The generic kit shim always looks the table up by LogicalName (this app passes the entity
 * SET name) and only expands Attributes. This wrapper answers getEntityMetadata correctly;
 * every other call goes to the kit shim unchanged.
 */
import { getClient as kitGetClient } from './power-apps-data';
import { webApi } from './webApi';
import powerConfig from '../../../power.config.json';

export * from './power-apps-data';

type Sources = Record<string, { entitySetName?: string; logicalName?: string }>;
const sources: Sources =
  ((powerConfig as { databaseReferences?: Record<string, { dataSources?: Sources }> }).databaseReferences?.['default.cds']?.dataSources) ?? {};
const SET_TO_LOGICAL = new Map<string, string>();
for (const ds of Object.values(sources)) {
  if (ds?.entitySetName && ds.logicalName) SET_TO_LOGICAL.set(ds.entitySetName, ds.logicalName);
}

const BASE_SELECT = 'LogicalName,PrimaryNameAttribute,PrimaryIdAttribute,EntitySetName';

async function entityMetadata(tableName: string, schema: { manyToOne?: boolean; columns?: string } | undefined) {
  const logical = SET_TO_LOGICAL.get(tableName) ?? tableName;
  let path = `EntityDefinitions(LogicalName='${logical.replace(/'/g, "''")}')?$select=${BASE_SELECT}`;
  if (schema?.manyToOne) path += '&$expand=ManyToOneRelationships';
  else if (schema?.columns) path += '&$expand=Attributes';
  const r = await webApi('GET', path);
  return r.ok ? { success: true, data: r.data } : { success: false, data: null, error: r.error };
}

export function getClient(dataSourcesInfo: Parameters<typeof kitGetClient>[0]) {
  const client = kitGetClient(dataSourcesInfo);
  const kitExecute = client.executeAsync.bind(client);
  return {
    ...client,
    async executeAsync(operation: Parameters<typeof kitExecute>[0]) {
      const req = operation?.dataverseRequest;
      if (req?.action === 'getEntityMetadata') {
        const p = (req.parameters ?? {}) as { tableName?: string; options?: { schema?: { manyToOne?: boolean; columns?: string } } };
        return entityMetadata(String(p.tableName ?? ''), p.options?.schema) as ReturnType<typeof kitExecute>;
      }
      return kitExecute(operation);
    },
  };
}
