// The growth report ends at the previous UTC month. Both totals exclude guests.
export function dashboardMonths(chart, users, generatedAt) {
  const last = chart?.at(-1);
  if (!last || !Number.isFinite(users) || !Number.isFinite(last.cumulativeRegistrations)
    || users < last.cumulativeRegistrations || !generatedAt) return chart;

  const date = new Date(generatedAt);
  if (!Number.isFinite(date.getTime())) return chart;
  const month = date.toISOString().slice(0, 7);
  date.setUTCMonth(date.getUTCMonth() - 1, 1);
  if (last.month !== date.toISOString().slice(0, 7)) return chart;

  return [...chart.slice(1), {
    month, newRegistrations: users - last.cumulativeRegistrations,
    cumulativeRegistrations: users, partial: true,
  }];
}
