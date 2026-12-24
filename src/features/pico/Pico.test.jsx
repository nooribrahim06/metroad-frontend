import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { server } from '../../mocks/server';
import { AuthProvider } from '../auth/AuthProvider';
import { NotFoundPage } from '../../pages/NotFoundPage';
import { SignUpPage } from '../auth/AuthPages';
import { MemberDeparture } from '../landing/MemberDeparture';
import { getCareerLine } from '../career-lines';
import {
  getPicoAssetUrls,
  PICO_STATE_LIST,
  PicoBrandMark,
  PicoCompanion,
  PicoProvider,
  PicoSprite,
  usePico,
} from './index';

function renderCompanion(initialEntries = ['/'], ui = null) {
  function Harness() {
    const { react } = usePico();
    return (
      <>
        {ui}
        <button
          type="button"
          onClick={() => react({
            state: 'victory',
            careerSlug: 'backend',
            title: 'Perfect quiz score!',
            message: 'You aced SQL.',
            action: { label: 'Open map', to: '/learning-map' },
          })}
        >
          Trigger victory
        </button>
        <PicoCompanion />
      </>
    );
  }

  return render(
    <MemoryRouter initialEntries={initialEntries}>
      <AuthProvider>
        <PicoProvider>
          <Routes>
            <Route path="*" element={<Harness />} />
          </Routes>
        </PicoProvider>
      </AuthProvider>
    </MemoryRouter>,
  );
}

describe('Pico interactive character system', () => {
  beforeEach(() => {
    window.localStorage.clear();
    server.use(
      http.post('*/api/v1/auth/refresh', () => HttpResponse.json({ message: 'Guest' }, { status: 401 })),
    );
  });

  it('maps all 9 approved states to WebP and PNG square assets', () => {
    expect(PICO_STATE_LIST).toHaveLength(9);
    for (const item of PICO_STATE_LIST) {
      const urls256 = getPicoAssetUrls(item.id, 128);
      const urls512 = getPicoAssetUrls(item.id, 320);
      expect(urls256.webp).toMatch(new RegExp(`/assets/pico_character_states/${item.folder}/SQUARE_WEBP/.*_256x256\\.webp$`));
      expect(urls256.png).toMatch(new RegExp(`/assets/pico_character_states/${item.folder}/SQUARE_PNG/.*_256x256\\.png$`));
      expect(urls512.webp).toMatch(/512x512\.webp$/);
      expect(urls512.png).toMatch(/512x512\.png$/);
    }
  });

  it('renders PicoSprite with accessible alt text or decorative mode and interactive click bursts', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    const { rerender } = render(<PicoSprite state="celebrating" size={120} interactive onClick={onClick} />);
    const img = screen.getByRole('img', { name: 'Pico jumps with raised wings and confetti.' });
    expect(img).toHaveAttribute('src', expect.stringContaining('06_celebrating_square_256x256.png'));

    await user.click(img);
    expect(onClick).toHaveBeenCalledTimes(1);

    rerender(<PicoSprite state="thinking" size={64} decorative />);
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });

  it('adapts PicoCompanion to route context, live reactions, coach prompts, mood previews, and minimize state', async () => {
    const user = userEvent.setup();
    renderCompanion(['/?line=frontend']);

    const launcher = screen.getByRole('button', { name: /Open Pico guide/i });
    await user.click(launcher);

    expect(screen.getByRole('heading', { name: 'Exploring Frontend line' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Next tip' }));
    expect(screen.getByText(/Click "Try live"/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Trophy' }));
    expect(screen.getByRole('heading', { name: 'Milestone Victory' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Close Pico panel' }));
    await user.click(screen.getByRole('button', { name: 'Trigger victory' }));
    const toast = screen.getByRole('status');
    expect(toast).toHaveTextContent('Perfect quiz score!');
    expect(toast).toHaveTextContent('You aced SQL.');
    expect(screen.getByRole('link', { name: 'Open map' })).toHaveAttribute('href', '/learning-map');

    await user.click(screen.getByRole('button', { name: 'Dismiss Pico message' }));
    expect(screen.queryByText('Perfect quiz score!')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Hide Pico' }));
    expect(screen.queryByRole('button', { name: 'Open Pico guide' })).toBeNull();
    expect(screen.getByTitle('Ask Pico')).toBeVisible();
    expect(window.localStorage.getItem('devatlas:pico-minimized')).toBe('true');

    await user.click(screen.getByRole('button', { name: 'Show Pico' }));
    await user.click(screen.getByRole('button', { name: 'Open Pico guide' }));
    expect(window.localStorage.getItem('devatlas:pico-minimized')).toBe('false');
    expect(screen.getByRole('region', { name: 'Pico interactive guide panel' }).tagName).toBe('SECTION');
  });

  it('shows suggestions on open and toggles them from inside the chat', async () => {
    const user = userEvent.setup();
    renderCompanion();
    expect(document.querySelectorAll('.pet-tools button')).toHaveLength(2);
    await user.click(screen.getByTitle('Ask Pico'));
    expect(screen.getByText('Which tech line fits me?')).toBeVisible();
    await user.click(screen.getByTitle('Suggestions'));
    expect(screen.queryByText('Which tech line fits me?')).toBeNull();
    await user.click(screen.getByTitle('Suggestions'));
    expect(screen.getByText('Which tech line fits me?')).toBeVisible();
  });

  it('keeps a mock conversation until New chat', async () => {
    const user = userEvent.setup();
    renderCompanion();
    await user.click(screen.getByTitle('Ask Pico'));
    await user.type(screen.getByLabelText('Ask Pico'), 'I need a job{Enter}');
    expect(await screen.findByText(/Try searching by a skill/)).toBeInTheDocument();
    await user.click(screen.getByLabelText('Close Pico panel'));
    await user.click(screen.getByTitle('Ask Pico'));
    expect(screen.getByText('I need a job')).toBeInTheDocument();
    await user.click(screen.getByTitle('New chat'));
    expect(screen.queryByText('I need a job')).not.toBeInTheDocument();
  });

  it('transitions Pico from thinking to coach answer when asking a quick prompt', async () => {
    vi.useFakeTimers();
    renderCompanion(['/salaries/compare']);

    fireEvent.click(screen.getByRole('button', { name: /Open Pico guide/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Which tech line fits me?' }));

    expect(screen.getByRole('heading', { name: 'Checking the atlas…' })).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(500);
    });

    expect(screen.getByRole('heading', { name: 'Four lines, four strengths' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Compare all 4 careers/ })).toBeInTheDocument();
    vi.useRealTimers();
  });

  it('reacts dynamically on SignUpPage and renders Pico on NotFoundPage', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/sign-up']}>
        <AuthProvider>
          <PicoProvider>
            <Routes>
              <Route path="/sign-up" element={<SignUpPage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </PicoProvider>
        </AuthProvider>
      </MemoryRouter>,
    );

    expect(screen.getByText('Welcome aboard!')).toBeInTheDocument();
    const passwordInput = screen.getByLabelText('Password');
    await user.click(passwordInput);
    expect(screen.getByText('Privacy mode on')).toBeInTheDocument();

    await user.type(passwordInput, 'StrongPass1');
    expect(screen.getByText('Strong password!')).toBeInTheDocument();
  });

  it('replaces the train in MemberDeparture with an interactive Pico mascot', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <AuthProvider>
          <PicoProvider>
            <MemberDeparture
              career={getCareerLine('frontend')}
              displayName="Nour"
              choosingFirstLine
              firstStop="Frontend Career Start"
            />
            <PicoCompanion />
          </PicoProvider>
        </AuthProvider>
      </MemoryRouter>,
    );

    expect(document.querySelector('img[src="/images/metro-train-v4.png"]')).not.toBeInTheDocument();
    const picoBtn = screen.getByRole('button', { name: /Interactive Pico mascot for Frontend line/i });
    await user.click(picoBtn);
    expect(screen.getByText(/Haha, that tickles! Ready to crush Frontend, Nour\?/)).toBeInTheDocument();
    expect(screen.getByText('1 boop!')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Hype me up' }));
    expect(screen.getByText(/Engines warm! Let’s sprint straight into Frontend Career Start!/)).toBeInTheDocument();
  });

  it('tracks pointer cursor coordinates with PicoBrandMark eyes and resets on leave', () => {
    vi.useFakeTimers();
    render(<PicoBrandMark size={38} />);

    const svg = screen.getByTestId('pico-brand-mark');
    svg.getBoundingClientRect = () => ({ left: 20, top: 10, width: 38, height: 38 });

    act(() => {
      const moveRightDown = new Event('pointermove');
      Object.defineProperty(moveRightDown, 'clientX', { value: 300 });
      Object.defineProperty(moveRightDown, 'clientY', { value: 240 });
      window.dispatchEvent(moveRightDown);
      vi.advanceTimersByTime(24);
    });

    const eyeX = parseFloat(svg.style.getPropertyValue('--pico-eye-x'));
    const eyeY = parseFloat(svg.style.getPropertyValue('--pico-eye-y'));
    expect(eyeX).toBeGreaterThan(0);
    expect(eyeY).toBeGreaterThan(0);

    act(() => {
      document.dispatchEvent(new Event('mouseleave'));
    });

    expect(svg.style.getPropertyValue('--pico-eye-x')).toBe('0px');
    expect(svg.style.getPropertyValue('--pico-eye-y')).toBe('0px');
    vi.useRealTimers();
  });

  it('keeps PicoCompanion synced with active DevOps career even without ?line= URL params', () => {
    vi.useFakeTimers();

    function HomeDevOpsHarness() {
      const { setActiveCareer } = usePico();
      return (
        <>
          <button type="button" onClick={() => setActiveCareer('devops')}>
            Select DevOps
          </button>
          <PicoCompanion />
        </>
      );
    }

    render(
      <MemoryRouter initialEntries={['/home-preview']}>
        <AuthProvider>
          <PicoProvider>
            <HomeDevOpsHarness />
          </PicoProvider>
        </AuthProvider>
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Select DevOps' }));
    fireEvent.click(screen.getByRole('button', { name: /Open Pico guide/i }));

    expect(screen.getByText(/DO · DevOps/)).toBeInTheDocument();
    expect(screen.queryByText(/FE · Frontend/)).not.toBeInTheDocument();
    expect(screen.getByText(/Tracking your DevOps line/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Suggest a starting station' }));
    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(screen.getByRole('heading', { name: 'DevOps starter stops' })).toBeInTheDocument();
    expect(screen.getByText(/Start with Linux, then move into Docker and CI\/CD/i)).toBeInTheDocument();
    vi.useRealTimers();
  });

  it('animates the floating Pico mascot dynamically when scrolling down and up', () => {
    vi.useFakeTimers();
    renderCompanion(['/']);

    const mascot = document.querySelector('.pico-launcher__mascot');
    expect(mascot).toHaveAttribute('data-scroll-dir', 'idle');

    act(() => {
      Object.defineProperty(window, 'scrollY', { configurable: true, value: 240 });
      window.dispatchEvent(new Event('scroll'));
      vi.advanceTimersByTime(24);
    });

    expect(mascot).toHaveAttribute('data-scroll-dir', 'down');
    expect(mascot.style.getPropertyValue('--pico-scroll-tilt')).toBe('-7deg');

    act(() => {
      Object.defineProperty(window, 'scrollY', { configurable: true, value: 80 });
      window.dispatchEvent(new Event('scroll'));
      vi.advanceTimersByTime(24);
    });

    expect(mascot).toHaveAttribute('data-scroll-dir', 'up');
    expect(mascot.style.getPropertyValue('--pico-scroll-tilt')).toBe('7deg');

    act(() => {
      vi.advanceTimersByTime(300);
    });

    expect(mascot).toHaveAttribute('data-scroll-dir', 'idle');
    expect(mascot.style.getPropertyValue('--pico-scroll-tilt')).toBe('0deg');
    vi.useRealTimers();
  });
});
