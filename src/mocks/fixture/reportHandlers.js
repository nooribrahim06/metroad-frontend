import { http, HttpResponse } from 'msw';
import { readStored, sessionKey } from './scenarios';

const MANAGERIAL = '*/api/v1/admin/reports/managerial';
const DETAILED = '*/api/v1/admin/reports/detailed';
const generatedAt = '2026-12-16T12:00:00.000Z';

function dateOnly(date) {
  return date.toISOString().slice(0, 10);
}

function shiftDays(value, days) {
  const date = new Date(`${value}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return dateOnly(date);
}

function reportResponse(request, report) {
  const session = readStored(sessionKey);
  if (!session || request.headers.get('Authorization') !== `Bearer ${session.accessToken}`) {
    return HttpResponse.json({ error: { code: 'UNAUTHORIZED', message: 'Sign in to view reports.' } }, { status: 401 });
  }
  if (session.user?.role !== 'administrator') {
    return HttpResponse.json({ error: { code: 'INSUFFICIENT_PERMISSION', message: 'Administrator access is required.' } }, { status: 403 });
  }
  return HttpResponse.json({ report });
}

function selectedDateRange(request) {
  const today = dateOnly(new Date());
  const query = new URL(request.url).searchParams;
  const to = query.get('to') || today;
  const from = query.get('from') || shiftDays(to, -29);
  const days = Math.round((Date.parse(`${to}T00:00:00.000Z`) - Date.parse(`${from}T00:00:00.000Z`)) / 86400000) + 1;
  const previousTo = shiftDays(from, -1);
  return {
    from, to, previousFrom: shiftDays(previousTo, -(days - 1)), previousTo, timezone: 'UTC',
  };
}

const monthlyRows = [
  { month: '2025-12', newRegistrations: 300, cumulativeRegistrations: 2300 },
  { month: '2026-01', newRegistrations: 320, cumulativeRegistrations: 2620 },
  { month: '2026-02', newRegistrations: 350, cumulativeRegistrations: 2970 },
  { month: '2026-03', newRegistrations: 370, cumulativeRegistrations: 3340 },
  { month: '2026-04', newRegistrations: 300, cumulativeRegistrations: 3640 },
  { month: '2026-05', newRegistrations: 482, cumulativeRegistrations: 4122 },
  { month: '2026-06', newRegistrations: 390, cumulativeRegistrations: 4512 },
  { month: '2026-07', newRegistrations: 480, cumulativeRegistrations: 4992 },
  { month: '2026-08', newRegistrations: 520, cumulativeRegistrations: 5512 },
  { month: '2026-09', newRegistrations: 610, cumulativeRegistrations: 6122 },
  { month: '2026-10', newRegistrations: 670, cumulativeRegistrations: 6792 },
  { month: '2026-11', newRegistrations: 850, cumulativeRegistrations: 7642 },
];

const reportHandlers = [
  http.get(`${MANAGERIAL}/user-accounts`, ({ request }) => {
    const period = selectedDateRange(request);
    return reportResponse(request, {
      reportId: 'M01', title: 'User Account Statistics', generatedAt, period,
      metrics: { totalRegisteredUsers: 8642, newRegisteredUsers: 415, previousPeriodNewRegisteredUsers: 392, registrationGrowthRatePercent: 5.87, growthDirection: 'increase', guestAccounts: 120 },
    });
  }),
  http.get(`${MANAGERIAL}/active-accounts`, ({ request }) => reportResponse(request, {
    reportId: 'M02', title: 'Active Account Statistics', generatedAt, population: 'registered_non_guest_accounts',
    metrics: { activeAccounts: 7850, inactiveAccounts: 792, totalAccounts: 8642, activationRatePercent: 90.83 },
  })),
  http.get(`${MANAGERIAL}/station-verifications`, ({ request }) => reportResponse(request, {
    reportId: 'M03', title: 'Station Verification Statistics', generatedAt, period: selectedDateRange(request),
    metrics: { totalStationVerifications: 12450, currentPeriodVerifications: 1200, previousPeriodVerifications: 1066, verificationGrowthRatePercent: 12.57, growthDirection: 'increase' },
  })),
  http.get(`${MANAGERIAL}/user-role-distribution`, ({ request }) => reportResponse(request, {
    reportId: 'M05', title: 'User Role Distribution', generatedAt, population: 'registered_non_guest_accounts', totalIncludedUsers: 8642,
    roles: [
      { role: 'learner', count: 7832, percentage: 90.63 },
      { role: 'advisor', count: 512, percentage: 5.92 },
      { role: 'recruiter', count: 286, percentage: 3.31 },
      { role: 'administrator', count: 12, percentage: 0.14 },
    ],
  })),
  http.get(`${MANAGERIAL}/platform-growth`, ({ request }) => {
    const query = new URL(request.url).searchParams;
    const selected = ['3m', '6m', '12m'].includes(query.get('period')) ? query.get('period') : '6m';
    const count = Number.parseInt(selected, 10);
    const chart = monthlyRows.slice(-count);
    const totals = chart.map((row) => row.newRegistrations);
    const totalRegistrations = totals.reduce((sum, value) => sum + value, 0);
    const peakIndex = totals.indexOf(Math.max(...totals));
    const minimumIndex = totals.indexOf(Math.min(...totals));
    const lastMonth = chart.at(-1).month.split('-').map(Number);
    const endDate = new Date(Date.UTC(lastMonth[0], lastMonth[1], 1));
    return reportResponse(request, {
      reportId: 'M06', title: 'Platform Growth Statistics', generatedAt,
      period: { selected, from: `${chart[0].month}-01`, to: dateOnly(endDate), timezone: 'UTC' },
      summary: {
        totalRegistrations,
        averageMonthlyRegistrations: Math.round((totalRegistrations / count) * 100) / 100,
        peakRegistrationMonth: { month: chart[peakIndex].month, registrations: totals[peakIndex] },
        minimumRegistrationMonth: { month: chart[minimumIndex].month, registrations: totals[minimumIndex] },
        growthRatePercent: 18.7, growthDirection: 'increase',
      },
      chart,
    });
  }),
  http.get(`${MANAGERIAL}/company-recruiter-network`, ({ request }) => reportResponse(request, {
    reportId: 'M07', title: 'Company & Recruiter Network Statistics', generatedAt,
    summary: { totalCompanies: 86, totalRecruiters: 286, averageRecruitersPerCompany: 3.3 },
    topCompanies: [
      { name: 'Meta', recruiters: 24 }, { name: 'Google', recruiters: 18 },
      { name: 'Amazon', recruiters: 12 }, { name: 'Microsoft', recruiters: 10 },
    ],
    otherCompaniesRecruiterCount: 22,
  })),
  http.get(`${MANAGERIAL}/survey-data-overview`, ({ request }) => reportResponse(request, {
    reportId: 'M08', title: 'Survey Data Overview', generatedAt,
    metrics: { totalProfessionalResponses: 110908, surveyEditions: 3, countriesCovered: 178, technologiesCovered: 212, averageResponsesPerEdition: 36969 },
  })),
  http.get(`${DETAILED}/career-role-popularity`, ({ request }) => reportResponse(request, {
    reportId: 'D01', title: 'Career Role Popularity', population: { usersWithCareerInterests: 4438 },
    items: [
      { rank: 1, careerRoleId: 5, careerRole: 'Backend Developer', interestedUsers: 1420, percentage: 32 },
      { rank: 2, careerRoleId: 8, careerRole: 'Frontend Developer', interestedUsers: 1180, percentage: 26.6 },
      { rank: 3, careerRoleId: 12, careerRole: 'Data Analyst', interestedUsers: 910, percentage: 20.5 },
      { rank: 4, careerRoleId: 16, careerRole: 'DevOps Engineer', interestedUsers: 760, percentage: 17.1 },
      { rank: 5, careerRoleId: 19, careerRole: 'AI Engineer', interestedUsers: 625, percentage: 14.1 },
      { rank: 6, careerRoleId: 21, careerRole: 'Product Designer', interestedUsers: 514, percentage: 11.6 },
      { rank: 7, careerRoleId: 24, careerRole: 'QA Engineer', interestedUsers: 390, percentage: 8.8 },
      { rank: 8, careerRoleId: 27, careerRole: 'Product Manager', interestedUsers: 310, percentage: 7 },
    ],
  })),
];

export const reportsFixtureHandlers = reportHandlers;
