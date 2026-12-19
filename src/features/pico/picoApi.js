import { apiClient } from '../../shared/api/client';

const jobId = /^[1-9]\d{0,18}$/;

export function picoContext({ pathname, search }) {
  const id = pathname.match(/^\/jobs\/(\d+)\/?$/)?.[1];
  if (id && jobId.test(id)) return { page: 'job-detail', jobId: id };
  const section = pathname.split('/')[1];
  if (section === 'learning-map') {
    const stationId = new URLSearchParams(search).get('station')?.trim();
    return stationId && stationId.length <= 120 ? { page: 'career-map', stationId } : { page: 'career-map' };
  }
  if (section === 'salaries') return { page: 'salary-analytics' };
  return { page: ['jobs', 'profile'].includes(section) ? section : 'home' };
}

export async function fetchPicoSuggestions(context, authenticated, signal) {
  const data = await apiClient('v1/pico/suggestions?' + new URLSearchParams(context), {
    authenticated, omitAccessToken: !authenticated, signal,
  });
  if (!data?.bubble || !Array.isArray(data.shortcuts)) throw new Error('Invalid Pico suggestions');
  return data;
}

export async function sendPicoMessage(message, messages, context, signal) {
  const history = messages.filter(item => !item.local).slice(-10).map(item => ({
    role: item.user ? 'user' : 'assistant', content: item.text,
  }));
  const reply = await apiClient('v1/pico/chat', {
    method: 'POST', authenticated: true, signal,
    body: { message: message.trim(), history, context },
  });
  if (typeof reply?.message !== 'string' || !reply.message.trim()) throw new Error('Invalid Pico response');
  return reply;
}

export function picoTarget(action) {
  switch (action?.type) {
    case 'navigate_to_jobs': return { to: '/jobs', label: 'Explore jobs' };
    case 'navigate_to_salary_analytics': return { to: '/salaries/analytics', label: 'Salary analytics' };
    case 'navigate_to_profile': return { to: '/profile', label: 'My profile' };
    case 'navigate_to_career_map': return { to: '/learning-map', label: 'Career map' };
    case 'open_cv_import': return { to: '/profile?import=cv', label: 'Import CV' };
    case 'open_job': return jobId.test(action.jobId) && { to: '/jobs/' + action.jobId, label: 'Open job #' + action.jobId, manual: true };
    case 'open_station': return action.stationId && {
      to: '/learning-map?' + new URLSearchParams({ station: action.stationId }),
      label: 'Open station · ' + action.stationId, manual: true,
    };
    case 'apply_job_filters': {
      const params = new URLSearchParams();
      for (const key of ['q', 'skills', 'role', 'country', 'workMode', 'seniority', 'employmentType', 'disclosed', 'minSalary', 'maxSalary', 'days']) {
        const value = action.filters?.[key];
        if (value != null && value !== false && String(value)) params.set(key, String(value));
      }
      return { to: '/jobs?' + params, label: 'Filtered jobs', filters: true };
    }
    default: return null;
  }
}

export function picoTargets(actions = []) {
  const targets = actions.map(picoTarget).filter(Boolean);
  return targets.some(t => t.filters) ? targets.filter(t => t.to !== '/jobs') : targets;
}
