// Stand-in for '@microsoft/power-apps/data' in the e2e build.
import { client } from './store.js';

export function getClient() {
  return client;
}
