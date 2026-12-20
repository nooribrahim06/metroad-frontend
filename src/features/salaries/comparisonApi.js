import { apiClient, ApiError } from '../../shared/api/client';
import { hasNumber } from './format';

function validCareer(side, slug) {
  return side?.slug === slug && hasNumber(side.openJobs) && hasNumber(side.hiringCompanies)
    && hasNumber(side.remoteJobs) && hasNumber(side.workModeKnown)
    && hasNumber(side.junior?.known) && (side.junior.percent === null || hasNumber(side.junior.percent))
    && Array.isArray(side.salary?.surveyYears) && hasNumber(side.salary.sampleSize)
    && (side.salary.median === null || hasNumber(side.salary.median))
    && Array.isArray(side.topSkills) && side.topSkills.every(skill =>
      Number.isInteger(skill?.id) && typeof skill.name === 'string' && hasNumber(skill.mentions));
}

export async function getCareerComparison({ left, right }, { signal } = {}) {
  const data = await apiClient('/v1/insights/compare-careers?' + new URLSearchParams({ left, right }), { signal });
  if (data?.meta?.currency !== 'USD' || data.meta.period !== 'year' ||
      !Array.isArray(data.tracks) || !Array.isArray(data.sharedSkillIds) ||
      !data.tracks.every(track => typeof track?.slug === 'string' && typeof track.title === 'string'
        && /^#[0-9a-f]{6}$/i.test(track.colorHex)) ||
      ![left, right].every(slug => data.tracks.some(track => track.slug === slug)) ||
      !validCareer(data.left, left) || !validCareer(data.right, right)) {
    throw new ApiError('Unexpected career comparison data.', { code: 'INVALID_RESPONSE' });
  }
  return data;
}
