import { delay, http, HttpResponse } from 'msw';
import { makeSalaryResponse, salaryFilters } from './fixtures';

export const salaryHandlers = [
  http.get('*/careers/insights/filters', async () => {
    await delay(180);
    return HttpResponse.json(salaryFilters);
  }),
  http.get('*/careers/insights', async ({ request }) => {
    await delay(280);
    const search = new URL(request.url).searchParams;
    const year = Number(search.get('year') ?? salaryFilters.defaults.year);
    const geography = search.get('geography') ?? salaryFilters.defaults.geography;
    if (!salaryFilters.years.includes(year) || !salaryFilters.geographies.some((entry) => entry.value === geography)) {
      return HttpResponse.json({ message: 'This year or geography is not available.' }, { status: 400 });
    }
    return HttpResponse.json(makeSalaryResponse(year));
  }),
];
