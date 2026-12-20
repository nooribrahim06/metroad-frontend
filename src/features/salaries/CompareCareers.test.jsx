import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { http, HttpResponse } from 'msw';
import { server } from '../../mocks/server';
import { renderWithProviders } from '../../tests/renderWithProviders';
import { CompareCareers } from './CompareCareers';
import { comparisonFixture } from './mocks/comparisonFixture';

describe('career comparison', () => {
  it('swaps cached results and isolates shared skills', async () => {
    const user = userEvent.setup();
    let requests = 0;
    server.use(http.get('*/api/v1/insights/compare-careers', ({ request }) => {
      requests++;
      return HttpResponse.json(comparisonFixture(request));
    }));
    renderWithProviders(<CompareCareers />);
    expect(await screen.findByText('$63,000')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Swap careers' }));
    expect(screen.getAllByRole('combobox')[0]).toHaveTextContent('DevOps Engineer');
    expect(requests).toBe(1);
    await user.click(screen.getByRole('button', { name: /Shared only/ }));
    expect(screen.queryByText('SQL')).not.toBeInTheDocument();
    expect(screen.getAllByText('Git')).toHaveLength(2);
  });

  it('searches tracks and updates the salary', async () => {
    const user = userEvent.setup();
    renderWithProviders(<CompareCareers />);
    await screen.findByText('$63,000');
    await user.click(screen.getAllByRole('combobox')[0]);
    await user.type(screen.getByRole('searchbox'), 'mobile');
    await user.click(screen.getByRole('option', { name: /Mobile Developer/ }));
    expect(await screen.findByText('$61,000')).toBeInTheDocument();
  });
});
