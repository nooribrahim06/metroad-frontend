import originalData from './DevAtlas_Frontend_Mock_Data2.json';
import { dashboardScenarioRoutes } from './dashboardScenarios';

const data = { ...originalData, routes: { ...originalData.routes, ...dashboardScenarioRoutes } };

export const fixtureData = data;
const settingsKey = 'devatlas:fixture:scenarios';
export const sessionKey = 'devatlas:fixture:session';
export const profileKey = 'devatlas:fixture:profile';

export function readStored(key, fallback = null) {
  try { return JSON.parse(sessionStorage.getItem(key)) ?? fallback; }
  catch { return fallback; }
}

export function storeValue(key, value) {
  try { sessionStorage.setItem(key, JSON.stringify(value)); }
  catch { /* Fixture responses remain usable without browser persistence. */ }
}

export function selectedScenario(route) {
  return readStored(settingsKey, {})[route];
}

export function selectFixtureScenario(route, name) {
  if (!data.routes[route]) throw new Error(`Unknown fixture route: ${route}`);
  if (name && !data.routes[route][name] && !(name.startsWith('error:') && data.sharedErrors[name.slice(6)])) {
    throw new Error(`Unknown fixture scenario: ${name}`);
  }
  const selections = readStored(settingsKey, {});
  if (name) selections[route] = name;
  else delete selections[route];
  storeValue(settingsKey, selections);
}

export function fixtureScenario(route, fallback) {
  const name = selectedScenario(route) || fallback || Object.keys(data.routes[route])[0];
  return name.startsWith('error:') ? data.sharedErrors[name.slice(6)] : data.routes[route][name];
}

export function resetFixtureMocks() {
  for (const key of [settingsKey, sessionKey, profileKey, 'devatlas:fixture:accounts', 'devatlas:fixture:password-overrides', 'devatlas:fixture:used-password-reset-tokens', 'devatlas:fixture:advisor-portal']) {
    try { sessionStorage.removeItem(key); } catch { /* Storage is optional. */ }
  }
}
