import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Activity, BarChart3, BriefcaseBusiness, Building2, CalendarDays, CircleAlert, RefreshCw, ShieldCheck, UsersRound } from 'lucide-react';
import * as echarts from 'echarts/core';
import { PageContainer } from '../../shared/components/PageContainer';
import { AdminDateRangePicker } from './AdminDateRangePicker';
import { AdminEChart } from './AdminEChart';
import {
  getActiveAccountReport, getCareerRolePopularityReport, getCompanyRecruiterNetworkReport,
  getPlatformGrowthReport, getStationVerificationReport, getSurveyDataOverviewReport,
  getUserAccountReport, getUserRoleDistributionReport,
} from './reportsApi';
import './reports.css';

const CHART_PALETTE = [
  { start: '#e04f75', end: '#be1f4b', solid: '#c42753' },
  { start: '#f2a15a', end: '#d97324', solid: '#dc7a2a' },
  { start: '#2bb0a7', end: '#0f7f78', solid: '#118780' },
  { start: '#6e88f0', end: '#445fd6', solid: '#4b66dc' },
  { start: '#a274d4', end: '#7446ad', solid: '#7b4db5' },
  { start: '#e5836b', end: '#c7523a', solid: '#cf5c44' },
  { start: '#5ab287', end: '#2f855c', solid: '#368c63' },
  { start: '#d9ae46', end: '#ae7e18', solid: '#b8861e' },
];
const ROLE_COLORS = CHART_PALETTE.map((item) => item.solid);
const CHART_FONT = 'Inter Variable, Inter, system-ui, -apple-system, sans-serif';
const number = (value, digits = 0) => value == null
  ? '—'
  : new Intl.NumberFormat(undefined, { maximumFractionDigits: digits }).format(value);
const compactNumber = (value) => new Intl.NumberFormat(undefined, { notation: 'compact', maximumFractionDigits: 1 }).format(value);
const roleLabel = (role) => role === 'administrator' ? 'Administrators' : role ? `${role[0].toUpperCase()}${role.slice(1)}s` : 'Users';
const escapeHtml = (value) => String(value ?? '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&#39;');
const tooltipStyle = {
  backgroundColor: 'rgba(255, 255, 255, 0.98)',
  borderColor: '#e7d2d9',
  borderWidth: 1,
  padding: [10, 14],
  transitionDuration: 0.22,
  textStyle: { color: '#2b1c23', fontFamily: CHART_FONT, fontSize: 12 },
  extraCssText: 'border-radius: 11px; box-shadow: 0 14px 34px rgba(43, 20, 30, 0.14); backdrop-filter: blur(8px);',
};
const barGradient = (color) => new echarts.graphic.LinearGradient(0, 0, 1, 0, [
  { offset: 0, color: color.end },
  { offset: 1, color: color.start },
]);
const reportOf = (query) => query.data?.report ?? query.data;

function dateRangeIssue(from, to) {
  if (!from && !to) return '';
  if (!from || !to) return 'Choose both dates to apply a custom range. Clear both dates to use the default 30-day period.';
  const fromDay = Date.parse(`${from}T00:00:00Z`);
  const toDay = Date.parse(`${to}T00:00:00Z`);
  const today = Date.parse(`${new Date().toISOString().slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(fromDay) || Number.isNaN(toDay)) return 'Enter valid calendar dates.';
  if (toDay < fromDay) return 'The end date must be on or after the start date.';
  if (toDay > today) return 'The end date cannot be in the future (UTC).';
  if ((toDay - fromDay) / 86400000 + 1 > 366) return 'The selected range cannot exceed 366 days.';
  return '';
}

function formatDate(value, options = { day: 'numeric', month: 'short', year: 'numeric' }) {
  return new Intl.DateTimeFormat(undefined, { ...options, timeZone: 'UTC' }).format(new Date(`${value}T00:00:00.000Z`));
}

function useReportQuery(key, queryFn, enabled = true) {
  return useQuery({ queryKey: ['admin', 'reports', key], queryFn, enabled, retry: false, staleTime: 30_000 });
}

function QueryPanel({ query, filterIssue, children, className = '' }) {
  const [waitSeconds, setWaitSeconds] = useState(0);
  useEffect(() => {
    if (query.error?.status !== 429) {
      setWaitSeconds(0);
      return undefined;
    }
    const seconds = Math.max(1, Number(query.error.details?.retryAfterSeconds) || 42);
    setWaitSeconds(seconds);
    let timer;
    timer = window.setInterval(() => setWaitSeconds((value) => {
      if (value <= 1) {
        window.clearInterval(timer);
        return 0;
      }
      return value - 1;
    }), 1000);
    return () => window.clearInterval(timer);
  }, [query.error]);

  let message = '';
  if (query.error?.status === 500) message = 'This report is unavailable right now. Please try again later.';
  else if (query.error?.status === 401) message = 'Your session may have expired. Sign in again to view reports.';
  else if (query.error?.status === 403) message = 'Your account does not have permission to view this report.';
  else if (query.error?.status === 429) message = waitSeconds
    ? `Too many requests. You can retry in ${waitSeconds} seconds.`
    : 'The request limit has cleared. You can try again.';
  else if (query.error?.status === 400) {
    const details = query.error.details;
    message = Array.isArray(details) ? details[0]?.message : query.error.message;
    message ||= 'Check the selected filters and try again.';
  } else if (query.error) message = query.error.message || 'The report could not be loaded.';

  return <section className={`report-card ${className}`}>
    {filterIssue
      ? <div className="report-state report-state--hint"><CalendarDays size={19} /><p>{filterIssue}</p></div>
      : query.isPending
        ? <div className="report-state" role="status"><span className="report-spinner" />Loading report…</div>
        : query.error
          ? <div className="report-state report-state--error" role="alert"><CircleAlert size={19} /><p>{message}</p>{query.error.status !== 403 && query.error.status !== 401 && <button className="admin-icon-button" type="button" onClick={() => query.refetch()} disabled={waitSeconds > 0} aria-label={waitSeconds ? `Retry in ${waitSeconds} seconds` : 'Retry report'}><RefreshCw size={16} /></button>}</div>
          : children}
  </section>;
}

function ReportHeading({ title, icon: Icon }) {
  return <header className="report-card__heading"><span className="report-card__icon"><Icon size={19} aria-hidden="true" /></span><div><h2>{title}</h2></div></header>;
}

function Metric({ label, value, detail }) {
  return <div className="report-metric"><span>{label}</span><strong>{value}</strong>{detail && <small>{detail}</small>}</div>;
}

function Growth({ direction, percent, label = 'vs previous period' }) {
  if (direction === 'no_baseline' || percent == null) return <span className="report-growth report-growth--neutral">No previous-period baseline</span>;
  const kind = direction === 'increase' ? 'up' : direction === 'decrease' ? 'down' : 'neutral';
  const sign = direction === 'increase' ? '+' : direction === 'decrease' ? '−' : '';
  return <span className={`report-growth report-growth--${kind}`}>{sign}{number(Math.abs(percent), 2)}% {label}</span>;
}

function ReportCard({ title, subtitle, icon, query, filterIssue, children, className = '' }) {
  return <article className={`report-section ${className}`}>
    <ReportHeading title={title} subtitle={subtitle} icon={icon} />
    <QueryPanel query={query} filterIssue={filterIssue}>{children}</QueryPanel>
  </article>;
}

export function ReportsPage({ embedded = false }) {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const period = '6m';
  const [selectedRole, setSelectedRole] = useState(null);
  const rangeIssue = dateRangeIssue(from, to);
  const dateFilters = from && to && !rangeIssue ? { from, to } : undefined;
  const dateQueryEnabled = !rangeIssue;

  const userAccounts = useReportQuery(['user-accounts', from, to], ({ signal }) => getUserAccountReport(dateFilters, { signal }), dateQueryEnabled);
  const activeAccounts = useReportQuery('active-accounts', ({ signal }) => getActiveAccountReport({ signal }));
  const stationVerifications = useReportQuery(['station-verifications', from, to], ({ signal }) => getStationVerificationReport(dateFilters, { signal }), dateQueryEnabled);
  const roleDistribution = useReportQuery('user-role-distribution', ({ signal }) => getUserRoleDistributionReport({ signal }));
  const platformGrowth = useReportQuery(['platform-growth', period], ({ signal }) => getPlatformGrowthReport({ period }, { signal }));
  const companyRecruiter = useReportQuery('company-recruiter-network', ({ signal }) => getCompanyRecruiterNetworkReport({ signal }));
  const surveyOverview = useReportQuery('survey-data-overview', ({ signal }) => getSurveyDataOverviewReport({ signal }));
  const careerPopularity = useReportQuery('career-role-popularity', ({ signal }) => getCareerRolePopularityReport({ signal }));

  const userReport = reportOf(userAccounts);
  const userMetrics = userReport?.metrics;
  const activeReport = reportOf(activeAccounts);
  const activeMetrics = activeReport?.metrics;
  const stationReport = reportOf(stationVerifications);
  const stationMetrics = stationReport?.metrics;
  const rolesReport = reportOf(roleDistribution);
  const roles = useMemo(() => rolesReport?.roles || [], [rolesReport?.roles]);
  const selectedRoleData = roles.find((role) => role.role === selectedRole);
  const growthReport = reportOf(platformGrowth);
  const growthSummary = growthReport?.summary;
  const growthMonths = Number.parseInt(growthReport?.period?.selected, 10);
  const growthPeriodLabel = Number.isFinite(growthMonths) ? `${growthMonths} months` : 'selected period';
  const companyReport = reportOf(companyRecruiter);
  const surveyReport = reportOf(surveyOverview);
  const popularityReport = reportOf(careerPopularity);
  const accessDenied = [
    userAccounts, activeAccounts, stationVerifications, roleDistribution,
    platformGrowth, companyRecruiter, surveyOverview, careerPopularity,
  ].some((query) => query.error?.status === 403);
  const companyItems = useMemo(() => {
    const items = companyReport?.topCompanies?.map((item) => ({ name: item.name, recruiters: item.recruiters })) || [];
    if (companyReport?.otherCompaniesRecruiterCount > 0) items.push({ name: 'Others', recruiters: companyReport.otherCompaniesRecruiterCount });
    return items;
  }, [companyReport?.topCompanies, companyReport?.otherCompaniesRecruiterCount]);
  const topCareerRoles = useMemo(() => popularityReport?.items?.slice(0, 5) || [], [popularityReport?.items]);

  const activeChartOption = useMemo(() => {
    const rate = activeMetrics?.activationRatePercent;
    const value = rate == null ? 0 : Math.max(0, Math.min(100, Number(rate)));
    return {
      animation: true,
      animationDuration: 1150,
      animationEasing: 'cubicOut',
      tooltip: {
        ...tooltipStyle,
        padding: [9, 13],
        trigger: 'item',
        confine: false,
        appendToBody: true,
        position: (_point, _params, _dom, _rect, size) => [
          Math.round((size.viewSize[0] - size.contentSize[0]) / 2),
          -(size.contentSize[1] - 16),
        ],
        formatter: () => {
          const pctLabel = rate == null ? '—' : `${number(rate, 2)}%`;
          return `<div class="report-echart-tip"><div class="report-echart-tip__head"><span class="report-echart-tip__dot" style="background:#2c6f78"></span><strong>Activation rate</strong></div><div class="report-echart-tip__row"><span>Active</span><b>${escapeHtml(number(activeMetrics?.activeAccounts))}</b></div><div class="report-echart-tip__row"><span>Inactive</span><b>${escapeHtml(number(activeMetrics?.inactiveAccounts))}</b></div><div class="report-echart-tip__row"><span>Total</span><b>${escapeHtml(number(activeMetrics?.totalAccounts))}</b></div><small>${escapeHtml(pctLabel)} of registered accounts enabled</small></div>`;
        },
      },
      series: [{
        name: 'Activation rate',
        type: 'gauge',
        startAngle: 205,
        endAngle: -25,
        min: 0,
        max: 100,
        radius: '98%',
        center: ['50%', '64%'],
        progress: {
          show: true,
          roundCap: true,
          width: 12,
          itemStyle: {
            color: new echarts.graphic.LinearGradient(0, 1, 1, 0, [
              { offset: 0, color: '#1b646e' },
              { offset: 0.55, color: '#279192' },
              { offset: 1, color: '#45bfb4' },
            ]),
            shadowBlur: 8,
            shadowColor: 'rgba(44, 111, 120, 0.2)',
          },
        },
        axisLine: {
          roundCap: true,
          lineStyle: {
            width: 12,
            color: [[1, '#e6eff0']],
          },
        },
        pointer: { show: false },
        axisTick: { show: false },
        splitLine: { show: false },
        axisLabel: { show: false },
        anchor: { show: false },
        title: {
          show: true,
          offsetCenter: [0, '26%'],
          color: '#6b7d80',
          fontFamily: CHART_FONT,
          fontSize: 10.5,
          fontWeight: 500,
        },
        detail: {
          valueAnimation: true,
          offsetCenter: [0, '-4%'],
          fontSize: 22,
          fontWeight: 800,
          fontFamily: CHART_FONT,
          color: '#1f5a63',
          formatter: (val) => rate == null ? '—' : `${number(val, 2)}%`,
        },
        data: [{ value, name: 'Activation rate' }],
      }],
    };
  }, [activeMetrics]);

  const roleChartOption = useMemo(() => ({
    animation: true,
    animationType: 'expansion',
    animationDuration: 1050,
    animationEasing: 'cubicOut',
    animationDelay: (idx) => idx * 80,
    animationDurationUpdate: 520,
    animationEasingUpdate: 'cubicInOut',
    tooltip: {
      ...tooltipStyle,
      padding: [8, 12],
      trigger: 'item',
      confine: false,
      appendToBody: true,
      position: (_point, _params, _dom, _rect, size) => [
        Math.round((size.viewSize[0] - size.contentSize[0]) / 2),
        -(size.contentSize[1] + 10),
      ],
      formatter: (params) => {
        const item = params.data?.raw;
        if (!item) return '';
        const dotColor = CHART_PALETTE[params.dataIndex % CHART_PALETTE.length].solid;
        const pct = item.percentage == null ? 'Share unavailable' : `${number(item.percentage, 2)}% of registered accounts`;
        return `<div class="report-echart-tip report-echart-tip--compact"><div class="report-echart-tip__head"><span class="report-echart-tip__dot" style="background:${escapeHtml(dotColor)}"></span><strong>${escapeHtml(roleLabel(item.role))}</strong></div><span class="report-echart-tip__value">${escapeHtml(number(item.count))} accounts</span><small>${escapeHtml(pct)}</small></div>`;
      },
    },
    series: [{
      name: 'User role distribution',
      type: 'pie',
      radius: ['67%', '92%'],
      center: ['50%', '50%'],
      startAngle: 90,
      clockwise: true,
      padAngle: 0,
      minAngle: 2.5,
      avoidLabelOverlap: false,
      label: { show: false },
      labelLine: { show: false },
      itemStyle: {
        borderRadius: 0,
        borderColor: '#ffffff',
        borderWidth: roles.length > 1 ? 1.5 : 0,
      },
      emphasis: {
        focus: 'self',
        scale: true,
        scaleSize: 5,
        itemStyle: {
          shadowBlur: 14,
          shadowColor: 'rgba(45, 32, 39, 0.18)',
        },
      },
      blur: {
        itemStyle: {
          opacity: 0.28,
        },
      },
      data: roles.map((role, index) => {
        const palette = CHART_PALETTE[index % CHART_PALETTE.length];
        const isDimmed = Boolean(selectedRole && selectedRole !== role.role);
        const isHighlighted = selectedRole === role.role;
        return {
          name: roleLabel(role.role),
          value: role.count,
          raw: role,
          itemStyle: {
            color: new echarts.graphic.LinearGradient(0, 0, 1, 1, [
              { offset: 0, color: palette.start },
              { offset: 1, color: palette.end },
            ]),
            opacity: isDimmed ? 0.18 : 1,
            shadowBlur: isHighlighted ? 12 : 0,
            shadowColor: isHighlighted ? 'rgba(45, 32, 39, 0.18)' : 'transparent',
          },
        };
      }),
    }],
  }), [roles, selectedRole]);

  const growthChartOption = useMemo(() => {
    const rows = growthReport?.chart || [];
    return {
      animation: true,
      animationDuration: 1250,
      animationEasing: 'cubicInOut',
      animationDurationUpdate: 600,
      animationEasingUpdate: 'cubicOut',
      grid: { top: 14, right: 16, bottom: 26, left: 48, containLabel: false },
      tooltip: {
        ...tooltipStyle,
        trigger: 'axis',
        confine: true,
        axisPointer: {
          type: 'line',
          lineStyle: { color: 'rgba(196, 39, 83, 0.34)', width: 1.5, type: 'dashed' },
        },
        formatter: (params) => {
          const item = params?.[0];
          const row = rows[item?.dataIndex];
          if (!row) return '';
          const title = formatDate(`${row.month}-01`, { month: 'long', year: 'numeric' });
          return `<div class="report-echart-tip"><strong>${escapeHtml(title)}</strong><div class="report-echart-tip__row"><span>Cumulative</span><b>${escapeHtml(number(row.cumulativeRegistrations))}</b></div><div class="report-echart-tip__row"><span>New</span><b>+${escapeHtml(number(row.newRegistrations))}</b></div></div>`;
        },
      },
      xAxis: {
        type: 'category',
        boundaryGap: false,
        data: rows.map((row) => row.month),
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: {
          color: '#7c6a72',
          fontFamily: CHART_FONT,
          fontSize: 11,
          margin: 11,
          formatter: (month) => formatDate(`${month}-01`, { month: 'short' }),
        },
      },
      yAxis: {
        type: 'value',
        min: 0,
        splitNumber: 4,
        axisLine: { show: false },
        axisTick: { show: false },
        splitLine: { lineStyle: { color: '#efe6e9', type: 'dashed' } },
        axisLabel: {
          color: '#8d7982',
          fontFamily: CHART_FONT,
          fontSize: 11,
          margin: 10,
          formatter: (value) => value === 0 ? '0' : compactNumber(value),
        },
      },
      series: [{
        name: 'Cumulative registrations',
        type: 'line',
        smooth: 0.34,
        showSymbol: true,
        symbol: 'circle',
        symbolSize: 7,
        lineStyle: { color: '#c42753', width: 2.75 },
        itemStyle: { color: '#c42753', borderColor: '#ffffff', borderWidth: 2 },
        emphasis: {
          scale: 1.55,
          itemStyle: { color: '#be1f4b', borderColor: '#ffffff', borderWidth: 2.5, shadowBlur: 12, shadowColor: 'rgba(190, 31, 75, 0.38)' },
        },
        areaStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: 'rgba(196, 39, 83, 0.24)' },
            { offset: 0.55, color: 'rgba(196, 39, 83, 0.06)' },
            { offset: 1, color: 'rgba(196, 39, 83, 0.008)' },
          ]),
        },
        data: rows.map((row) => row.cumulativeRegistrations),
      }],
    };
  }, [growthReport?.chart]);

  const companyChartOption = useMemo(() => ({
    animation: true,
    animationDuration: 920,
    animationEasing: 'quinticOut',
    animationDelay: (idx) => idx * 85,
    animationDurationUpdate: 520,
    animationEasingUpdate: 'cubicInOut',
    grid: { top: 6, right: 42, bottom: 24, left: 8, containLabel: true },
    tooltip: {
      ...tooltipStyle,
      trigger: 'axis',
      confine: true,
      axisPointer: { type: 'shadow', shadowStyle: { color: 'rgba(196, 39, 83, 0.045)' } },
      formatter: (params) => {
        const item = params?.[0];
        const company = companyItems[item?.dataIndex];
        if (!company) return '';
        return `<div class="report-echart-tip"><div class="report-echart-tip__head"><span class="report-echart-tip__dot" style="background:${escapeHtml(CHART_PALETTE[item.dataIndex % CHART_PALETTE.length].solid)}"></span><strong>${escapeHtml(company.name)}</strong></div><span class="report-echart-tip__value">${escapeHtml(number(company.recruiters))} recruiters</span></div>`;
      },
    },
    xAxis: {
      type: 'value',
      minInterval: 1,
      splitNumber: 4,
      axisLine: { show: false },
      axisTick: { show: false },
      splitLine: { lineStyle: { color: '#efe6e9', type: 'dashed' } },
      axisLabel: { color: '#8d7982', fontFamily: CHART_FONT, fontSize: 10.5 },
    },
    yAxis: {
      type: 'category',
      inverse: true,
      data: companyItems.map((item) => item.name),
      axisLine: { show: false },
      axisTick: { show: false },
      axisLabel: { color: '#4d3a43', fontFamily: CHART_FONT, fontSize: 11.5, fontWeight: 500, width: 92, overflow: 'truncate' },
    },
    series: [{
      name: 'Recruiters',
      type: 'bar',
      barMaxWidth: 18,
      showBackground: true,
      backgroundStyle: { color: '#f7f1f3', borderRadius: [0, 8, 8, 0] },
      label: {
        show: true,
        position: 'right',
        distance: 8,
        color: '#46333c',
        fontFamily: CHART_FONT,
        fontSize: 11,
        fontWeight: 600,
        formatter: (params) => number(params.value),
      },
      emphasis: {
        focus: 'self',
        itemStyle: { shadowBlur: 12, shadowColor: 'rgba(45, 32, 39, 0.16)' },
      },
      blur: {
        itemStyle: { opacity: 0.34 },
        label: { opacity: 0.45 },
      },
      data: companyItems.map((company, index) => ({
        value: company.recruiters,
        itemStyle: {
          color: barGradient(CHART_PALETTE[index % CHART_PALETTE.length]),
          borderRadius: [0, 8, 8, 0],
        },
      })),
    }],
  }), [companyItems]);

  const careerRoleChartOption = useMemo(() => ({
    animation: true,
    animationDuration: 980,
    animationEasing: 'quinticOut',
    animationDelay: (idx) => idx * 95,
    animationDurationUpdate: 540,
    animationEasingUpdate: 'cubicInOut',
    grid: { top: 8, right: 96, bottom: 26, left: 8, containLabel: true },
    tooltip: {
      ...tooltipStyle,
      trigger: 'axis',
      confine: true,
      axisPointer: { type: 'shadow', shadowStyle: { color: 'rgba(196, 39, 83, 0.045)' } },
      formatter: (params) => {
        const item = params?.[0];
        const careerRole = topCareerRoles[item?.dataIndex];
        if (!careerRole) return '';
        return `<div class="report-echart-tip"><div class="report-echart-tip__head"><span class="report-echart-tip__dot" style="background:${escapeHtml(CHART_PALETTE[item.dataIndex % CHART_PALETTE.length].solid)}"></span><strong>${escapeHtml(careerRole.careerRole)}</strong></div><span class="report-echart-tip__value">${escapeHtml(number(careerRole.interestedUsers))} interested users</span><small>${escapeHtml(number(careerRole.percentage, 1))}% of users with career interests</small></div>`;
      },
    },
    xAxis: {
      type: 'value',
      minInterval: 1,
      splitNumber: 4,
      axisLine: { show: false },
      axisTick: { show: false },
      splitLine: { lineStyle: { color: '#efe6e9', type: 'dashed' } },
      axisLabel: { color: '#8d7982', fontFamily: CHART_FONT, fontSize: 10.5 },
    },
    yAxis: {
      type: 'category',
      inverse: true,
      data: topCareerRoles.map((item) => item.careerRole),
      axisLine: { show: false },
      axisTick: { show: false },
      axisLabel: { color: '#47343d', fontFamily: CHART_FONT, fontSize: 11.5, fontWeight: 500, width: 152, overflow: 'truncate' },
    },
    series: [{
      name: 'Interested users',
      type: 'bar',
      barMaxWidth: 22,
      showBackground: true,
      backgroundStyle: { color: '#f7f1f3', borderRadius: [0, 8, 8, 0] },
      label: {
        show: true,
        position: 'right',
        distance: 10,
        formatter: (params) => {
          const item = topCareerRoles[params.dataIndex];
          return `{count|${number(params.value)}}  {pct|${number(item?.percentage, 1)}%}`;
        },
        rich: {
          count: { color: '#2f2028', fontFamily: CHART_FONT, fontSize: 11.5, fontWeight: 700 },
          pct: { color: '#8a767f', fontFamily: CHART_FONT, fontSize: 10.5, fontWeight: 500 },
        },
      },
      emphasis: {
        focus: 'self',
        itemStyle: { shadowBlur: 12, shadowColor: 'rgba(45, 32, 39, 0.16)' },
      },
      blur: {
        itemStyle: { opacity: 0.32 },
        label: { opacity: 0.45 },
      },
      data: topCareerRoles.map((item, index) => ({
        value: item.interestedUsers,
        itemStyle: {
          color: barGradient(CHART_PALETTE[index % CHART_PALETTE.length]),
          borderRadius: [0, 8, 8, 0],
        },
      })),
    }],
  }), [topCareerRoles]);

  function toggleRoleHighlight(roleName) {
    setSelectedRole((current) => current === roleName ? null : roleName);
  }

  if (accessDenied) {
    return <section className="admin-denied" role="alert">
      <span className="admin-eyebrow">403 · Access denied</span>
      <h1>Report access required</h1>
      <p>Your account does not have permission to view the admin reports.</p>
    </section>;
  }

  return <PageContainer className={`admin-page reports-page${embedded ? ' reports-page--embedded' : ''}`}>
    {!embedded && <>
      <header className="reports-banner"><div><span className="admin-eyebrow">DevAtlas / Admin / Insights</span><h1>Platform reports</h1><p>Read current platform metrics and trends from the reporting API.</p></div><div className="reports-banner__mark" aria-hidden="true"><BarChart3 size={31} /></div></header>
      <section className="reports-toolbar" aria-label="Report filters">
        <div className="reports-toolbar__copy"><span className="reports-toolbar__icon"><CalendarDays size={18} /></span><div><strong>Reporting period</strong><span>UTC dates · up to 366 days</span></div></div>
        <AdminDateRangePicker from={from} to={to} presets label="Custom report date range" onChange={(nextFrom, nextTo) => { setFrom(nextFrom); setTo(nextTo); }} />
      </section>
    </>}
    <div className="reports-grid">
      <ReportCard id="M01" title="User account statistics" subtitle="Registration activity and account totals" icon={UsersRound} query={userAccounts} filterIssue={rangeIssue} className="report-section--users">
        {userMetrics && <div className="report-content"><div className="report-metrics report-metrics--three"><Metric label="Registered users" value={number(userMetrics.totalRegisteredUsers)} /><Metric label="New registrations" value={number(userMetrics.newRegisteredUsers)} detail={`${userReport.period?.from || 'Last 30 days'} – ${userReport.period?.to || 'today'} UTC`} /><Metric label="Guest accounts" value={number(userMetrics.guestAccounts)} /></div><div className="report-card__foot"><Growth direction={userMetrics.growthDirection} percent={userMetrics.registrationGrowthRatePercent} /><span>Previous period: {number(userMetrics.previousPeriodNewRegisteredUsers)}</span></div></div>}
      </ReportCard>

      <ReportCard id="M03" title="Station verification statistics" subtitle="Verified user-station progress records" icon={ShieldCheck} query={stationVerifications} filterIssue={rangeIssue} className="report-section--verifications">
        {stationMetrics && <div className="report-content"><div className="report-metrics report-metrics--three"><Metric label="All verifications" value={number(stationMetrics.totalStationVerifications)} /><Metric label="Current period" value={number(stationMetrics.currentPeriodVerifications)} /><Metric label="Previous period" value={number(stationMetrics.previousPeriodVerifications)} /></div><div className="report-card__foot"><Growth direction={stationMetrics.growthDirection} percent={stationMetrics.verificationGrowthRatePercent} /><span>Verified progress records, not quiz attempts</span></div></div>}
      </ReportCard>

      <ReportCard id="M08" title="Survey data overview" subtitle="Imported professional survey dataset" icon={BarChart3} query={surveyOverview} className="report-section--survey">
        {surveyReport && <div className="report-content"><div className="report-metrics report-metrics--five"><Metric label="Professional responses" value={number(surveyReport.metrics?.totalProfessionalResponses)} /><Metric label="Survey editions" value={number(surveyReport.metrics?.surveyEditions)} /><Metric label="Countries covered" value={number(surveyReport.metrics?.countriesCovered)} /><Metric label="Technologies covered" value={number(surveyReport.metrics?.technologiesCovered)} /><Metric label="Average responses per edition" value={number(surveyReport.metrics?.averageResponsesPerEdition)} /></div></div>}
      </ReportCard>

      <ReportCard id="M02" title="Active account statistics" subtitle="Enabled registered accounts, regardless of recent sign-in" icon={Activity} query={activeAccounts} className="report-section--active">
        {activeMetrics && <div className="report-content report-active-layout">
          <div className="report-chart report-chart--gauge"><AdminEChart option={activeChartOption} ariaLabel="Account activation rate gauge chart" /></div>
          <div className="report-active-breakdown">
            <div className="report-active-stat report-active-stat--active"><i /><span>Active accounts</span><strong>{number(activeMetrics.activeAccounts)}</strong></div>
            <div className="report-active-stat report-active-stat--inactive"><i /><span>Inactive accounts</span><strong>{number(activeMetrics.inactiveAccounts)}</strong></div>
          </div>
          <small className="report-active-total">{number(activeMetrics.totalAccounts)} registered accounts total</small>
        </div>}
      </ReportCard>

      <ReportCard id="M05" title="User role distribution" subtitle="Select a role to highlight it in the chart" icon={UsersRound} query={roleDistribution} className="report-section--roles">
        {rolesReport && <div className="report-content report-role-layout">{roles.length ? <>
          <div className="report-chart report-chart--donut">
            <AdminEChart
              option={roleChartOption}
              replayKey={selectedRole ?? 'all-roles'}
              ariaLabel="User role distribution donut chart"
              onChartClick={(params) => {
                const roleName = params.data?.raw?.role;
                if (roleName) toggleRoleHighlight(roleName);
              }}
            />
            <div className="report-donut-total" key={selectedRole ?? 'all'}>
              <strong>{number(selectedRoleData?.count ?? rolesReport.totalIncludedUsers)}</strong>
              <span>{selectedRoleData ? roleLabel(selectedRoleData.role) : 'users'}</span>
            </div>
          </div>
          <div className="report-role-legend">
            <div className="report-role-legend__header">
              <span>Highlight a role</span>
              {selectedRole && <button type="button" onClick={() => setSelectedRole(null)}>Clear highlight</button>}
            </div>
            {roles.map((role, index) => {
              const highlighted = selectedRole === role.role;
              const dimmed = selectedRole && !highlighted;
              return <button className={`report-role-legend__item${highlighted ? ' is-highlighted' : ''}${dimmed ? ' is-dimmed' : ''}`} type="button" key={role.role} aria-pressed={highlighted} onClick={() => toggleRoleHighlight(role.role)}>
                <i style={{ '--role-color': ROLE_COLORS[index % ROLE_COLORS.length] }} />
                <span>{roleLabel(role.role)}</span>
                <strong>{number(role.count)}</strong>
                <small>{role.percentage == null ? '—' : `${number(role.percentage, 2)}%`}</small>
              </button>;
            })}
          </div>
        </> : <p className="report-empty">No role data was returned.</p>}</div>}
      </ReportCard>

      <ReportCard id="M07" title="Company and recruiter network" subtitle="Registered companies and assigned recruiter counts" icon={Building2} query={companyRecruiter} className="report-section--companies">
        {companyReport && <div className="report-content">{companyItems.length ? <div className="report-chart report-chart--companies"><AdminEChart option={companyChartOption} ariaLabel="Company and recruiter network bar chart" /></div> : <p className="report-empty">No companies were returned.</p>}</div>}
      </ReportCard>

      <ReportCard id="M06" title="Platform growth" subtitle="New accounts across complete UTC calendar months" icon={BarChart3} query={platformGrowth} className="report-section--growth">
        {growthReport && <div className="report-content">
          <div className="report-growth-summary">
            <div className="report-growth-stat report-growth-stat--trend">
              <span>Registration growth · {growthPeriodLabel}</span>
              <strong className={`report-growth-stat__value report-growth-stat__value--${growthSummary?.growthDirection || 'neutral'}`}>
                {growthSummary?.growthRatePercent == null ? '—' : `${growthSummary.growthDirection === 'increase' ? '+' : growthSummary.growthDirection === 'decrease' ? '−' : ''}${number(Math.abs(growthSummary.growthRatePercent), 1)}%`}
              </strong>
              <small>{growthSummary?.growthRatePercent == null ? 'No previous-period baseline' : `vs previous ${growthPeriodLabel}`}</small>
            </div>
            <div className="report-growth-stat report-growth-stat--average">
              <span>Avg. new users per month</span>
              <strong className="report-growth-stat__value">{number(growthSummary?.averageMonthlyRegistrations)}</strong>
              <small>Across the selected period</small>
            </div>
          </div>
          <div className="report-chart report-chart--growth"><AdminEChart option={growthChartOption} ariaLabel="Platform cumulative registration growth chart" /></div>
        </div>}
      </ReportCard>

      <ReportCard id="D01" title="Career role popularity" subtitle="Profile interests, not account permissions; users can choose multiple roles" icon={BriefcaseBusiness} query={careerPopularity} className="report-section--double report-section--career">
        {popularityReport && <div className="report-content"><div className="report-card__foot"><span>Users with career interests</span><strong>{number(popularityReport.population?.usersWithCareerInterests)}</strong></div>{topCareerRoles.length > 0 && <div className="report-chart report-chart--career"><AdminEChart option={careerRoleChartOption} ariaLabel="Career role popularity bar chart" /></div>}{popularityReport.items?.length ? <div className="report-table-wrap"><table className="report-table"><thead><tr><th>Rank</th><th>Career role</th><th>Interested users</th><th>Share of interested users</th></tr></thead><tbody>{popularityReport.items.map((item) => <tr key={item.careerRoleId}><td>{number(item.rank)}</td><td>{item.careerRole}</td><td>{number(item.interestedUsers)}</td><td>{number(item.percentage, 1)}%</td></tr>)}</tbody></table></div> : <p className="report-empty">No career roles were returned.</p>}<p className="report-footnote">The table includes every career role. Shares can total more than 100% because profiles can select multiple interests.</p></div>}
      </ReportCard>
    </div>
  </PageContainer>;
}
