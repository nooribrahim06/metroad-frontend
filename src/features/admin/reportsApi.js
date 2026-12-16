import { apiClient, handleApiAuthFailure } from '../../shared/api/client';
import { getCurrentSession } from '../auth/authService';

const MANAGERIAL = '/v1/admin/reports/managerial';
const DETAILED = '/v1/admin/reports/detailed';

function queryString(values = {}) {
  const params = new URLSearchParams();
  Object.entries(values).forEach(([key, value]) => {
    if (value !== undefined && value !== null && String(value).trim() !== '') {
      params.set(key, String(value));
    }
  });
  const encoded = params.toString();
  return encoded ? `?${encoded}` : '';
}

async function protectedReportRequest(path, options = {}, authRetried = false) {
  try {
    return await apiClient(path, options);
  } catch (error) {
    if (error?.status !== 401 || authRetried) throw error;
    try {
      await getCurrentSession();
    } catch {
      handleApiAuthFailure();
      throw error;
    }
    try {
      return await protectedReportRequest(path, options, true);
    } catch (retryError) {
      if (retryError?.status === 401) handleApiAuthFailure();
      throw retryError;
    }
  }
}

const managerialReport = (name, params, options) =>
  protectedReportRequest(`${MANAGERIAL}/${name}${queryString(params)}`, options);

export const getUserAccountReport = (params, options = {}) => managerialReport('user-accounts', params, options);
export const getActiveAccountReport = (options = {}) => managerialReport('active-accounts', undefined, options);
export const getStationVerificationReport = (params, options = {}) => managerialReport('station-verifications', params, options);
export const getUserRoleDistributionReport = (options = {}) => managerialReport('user-role-distribution', undefined, options);
export const getPlatformGrowthReport = (params, options = {}) => managerialReport('platform-growth', params, options);
export const getCompanyRecruiterNetworkReport = (options = {}) => managerialReport('company-recruiter-network', undefined, options);
export const getSurveyDataOverviewReport = (options = {}) => managerialReport('survey-data-overview', undefined, options);
export const getCareerRolePopularityReport = (options = {}) => protectedReportRequest(`${DETAILED}/career-role-popularity`, options);
