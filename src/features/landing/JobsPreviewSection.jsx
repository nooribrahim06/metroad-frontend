import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, BriefcaseBusiness, Check, Lock, Sparkles } from 'lucide-react';
import { PicoSprite } from '../pico';
import { exhibits } from './exhibits';
import { formatMatchExplanation, formatWorkMode, jobRecommendationsEnabled } from './jobRecommendationsApi';
import './jobs-preview.css';

const sampleRoles = ['Frontend', 'Backend', 'DevOps', 'AI / ML'];
const sampleSkills = ['React', 'TypeScript', 'Node.js', 'PostgreSQL', 'Docker', 'Python'];

const sampleListings = [
  {
    id: 'preview-182',
    slug: 'frontend',
    title: 'Frontend Engineer',
    companyName: 'Example Labs',
    location: 'Worldwide',
    sourceName: 'Himalayas',
    workMode: 'REMOTE',
    roles: ['Frontend'],
    skills: ['React', 'TypeScript'],
  },
  {
    id: 'preview-204',
    slug: 'backend',
    title: 'Backend Engineer',
    companyName: 'Northstar Systems',
    location: 'EMEA',
    sourceName: 'Remotive',
    workMode: 'REMOTE',
    roles: ['Backend'],
    skills: ['Node.js', 'PostgreSQL', 'Docker'],
  },
  {
    id: 'preview-219',
    slug: 'devops',
    title: 'DevOps Engineer',
    companyName: 'Atlas Cloud',
    location: 'Europe',
    sourceName: 'Greenhouse',
    workMode: 'HYBRID',
    roles: ['DevOps'],
    skills: ['Docker', 'PostgreSQL', 'Python'],
  },
  {
    id: 'preview-241',
    slug: 'ai',
    title: 'AI / ML Engineer',
    companyName: 'Signal Foundry',
    location: 'Remote · Global',
    sourceName: 'Himalayas',
    workMode: 'REMOTE',
    roles: ['AI / ML'],
    skills: ['Python', 'Docker', 'PostgreSQL'],
  },
];

function workModeTone(workMode) {
  const normalized = typeof workMode === 'string' ? workMode.trim().toUpperCase() : '';
  if (normalized === 'REMOTE') return 'remote';
  if (normalized === 'HYBRID') return 'hybrid';
  if (normalized === 'ONSITE' || normalized === 'ON_SITE') return 'onsite';
  return 'default';
}

export function JobsPreviewSection({ authQuery }) {
  if (import.meta.env.VITE_ENABLE_MOCKS !== 'true') {
    const available = jobRecommendationsEnabled();
    return (
      <section id="landing-jobs" className="jobs-preview jobs-preview--live" aria-labelledby="landing-jobs-title">
        <div className={available ? 'jobs-preview__layout' : undefined}>
          <div className="jobs-preview__intro" data-landing-copy>
            <p className="eyebrow">03 · Recommended jobs</p>
            <h2 id="landing-jobs-title">See where your <em className="editorial">skills lead.</em></h2>
            <p>
              {available
                ? 'Sign in to see active jobs ranked by the skills and career roles on your profile.'
                : 'Personal career matching isn’t available yet. Explore career insights to compare your options.'}
            </p>
            <div className="jobs-preview__actions">
              {available && (
                <Link className="landing-button" to={`/sign-in?${authQuery}`}>
                  Sign in for job matches <ArrowUpRight size={17} aria-hidden="true" />
                </Link>
              )}
              <Link className={available ? 'landing-text-link' : 'landing-button'} to="/salaries/analytics">
                Explore career insights <ArrowUpRight size={17} aria-hidden="true" />
              </Link>
            </div>
          </div>

          {available && (
            <div className="jobs-preview__live-card">
              <div className="jobs-preview__board-head">
                <span><BriefcaseBusiness size={15} aria-hidden="true" /> How matching works</span>
                <span className="jobs-preview__badge">Sign-in required</span>
              </div>
              <ol className="jobs-preview__steps">
                <li>
                  <strong>Add skills or a career role</strong>
                  <span>Update your profile manually or confirm an imported CV.</span>
                </li>
                <li>
                  <strong>Ranked by real overlap</strong>
                  <span>Role matches come first, then shared skills and newest listings — no invented percentages.</span>
                </li>
                <li>
                  <strong>Open full listing details</strong>
                  <span>Inspect requirements, eligibility, and source attribution before applying.</span>
                </li>
              </ol>
            </div>
          )}
        </div>
      </section>
    );
  }

  return <SampleJobs authQuery={authQuery} />;
}

function SampleJobs({ authQuery }) {
  const [selectedRoles, setSelectedRoles] = useState(['Frontend']);
  const [selectedSkills, setSelectedSkills] = useState(['React', 'TypeScript']);

  function toggleValue(setter, value) {
    setter((current) => (
      current.includes(value)
        ? current.filter((item) => item !== value)
        : [...current, value]
    ));
  }

  const rankedListings = sampleListings
    .map((job, index) => {
      const matchedRoles = job.roles.filter((role) => selectedRoles.includes(role));
      const matchedSkills = job.skills.filter((skill) => selectedSkills.includes(skill));
      return { ...job, index, matchedRoles, matchedSkills };
    })
    .filter((job) => job.matchedRoles.length > 0 || job.matchedSkills.length > 0)
    .sort((a, b) => {
      const roleDiff = (b.matchedRoles.length > 0 ? 1 : 0) - (a.matchedRoles.length > 0 ? 1 : 0);
      if (roleDiff !== 0) return roleDiff;
      const skillDiff = b.matchedSkills.length - a.matchedSkills.length;
      if (skillDiff !== 0) return skillDiff;
      return a.index - b.index;
    })
    .slice(0, 3);

  const topListing = rankedListings[0] ?? sampleListings[0];
  const topExhibit = exhibits[topListing.slug] ?? exhibits.frontend;
  const hasMatches = rankedListings.length > 0;

  return (
    <section id="landing-jobs" className="jobs-preview" aria-labelledby="landing-jobs-title">
      <div className="jobs-preview__layout">
        <div className="jobs-preview__intro" data-landing-copy>
          <p className="eyebrow">03 · Recommended Jobs Preview</p>
          <h2 id="landing-jobs-title">
            See where your <em className="editorial">skills lead.</em>
          </h2>
          <p>
            Toggle a career role or skills to preview how DevAtlas ranks matching jobs from your profile — role matches first, then shared skills.
          </p>

          <div className="jobs-preview__skill-picker">
            <span className="jobs-preview__label">Career role</span>
            <div className="jobs-preview__chips" role="group" aria-label="Sample career roles to match">
              {sampleRoles.map((role) => {
                const active = selectedRoles.includes(role);
                return (
                  <button
                    key={role}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleValue(setSelectedRoles, role)}
                  >
                    {active && <Check size={13} aria-hidden="true" />}
                    <span>{role}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="jobs-preview__skill-picker">
            <span className="jobs-preview__label">Profile skills</span>
            <div className="jobs-preview__chips" role="group" aria-label="Sample skills to match">
              {sampleSkills.map((skill) => {
                const active = selectedSkills.includes(skill);
                return (
                  <button
                    key={skill}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleValue(setSelectedSkills, skill)}
                  >
                    {active && <Check size={13} aria-hidden="true" />}
                    <span>{skill}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="jobs-preview__gate">
            <Lock size={16} aria-hidden="true" />
            <span>
              Real recommendations read the skills and career roles from your signed-in profile. Sign in to unlock your personal matches.
            </span>
          </div>

          <div className="jobs-preview__actions">
            <Link className="landing-button" to={`/sign-in?${authQuery}`}>
              Sign in for job matches <ArrowUpRight size={17} aria-hidden="true" />
            </Link>
            <Link className="landing-text-link" to={`/sign-up?${authQuery}`}>
              Create free account
            </Link>
          </div>
        </div>

        <div
          className="jobs-preview__board"
          style={{ '--job-ink': topExhibit.ink, '--job-tint': topExhibit.tint }}
          aria-live="polite"
        >
          <div className="jobs-preview__board-head">
            <span>
              <BriefcaseBusiness size={15} aria-hidden="true" /> Sample recommended jobs
            </span>
            <span className="jobs-preview__badge">Requires sign-in</span>
          </div>

          {hasMatches ? (
            <ul className="jobs-preview__list" aria-label="Sample matching jobs">
              {rankedListings.map((job) => {
                const modeTone = workModeTone(job.workMode);
                const modeLabel = formatWorkMode(job.workMode);
                const explanation = formatMatchExplanation(job);
                return (
                  <li key={job.id} className="jobs-preview__job-card" data-mode={modeTone}>
                    <div className="jobs-preview__job-main">
                      <span className="jobs-preview__job-avatar" aria-hidden="true">
                        {job.companyName[0]}
                      </span>
                      <div className="jobs-preview__job-body">
                        <h3>
                          <Link
                            className="jobs-preview__job-trigger"
                            to={`/sign-in?${authQuery}`}
                            aria-label={`Sign in to view ${job.title}`}
                          >
                            <span>{job.title}</span>
                            <ArrowUpRight size={14} aria-hidden="true" />
                          </Link>
                        </h3>
                        <div className="jobs-preview__job-meta">
                          <span>{job.companyName} · {job.location}</span>
                          <span className="jobs-preview__job-source">via {job.sourceName}</span>
                        </div>
                      </div>
                      {modeLabel && (
                        <span className="jobs-preview__job-mode" data-mode={modeTone}>
                          {modeLabel}
                        </span>
                      )}
                    </div>
                    {explanation && (
                      <p className="jobs-preview__job-match">
                        <Sparkles size={12} aria-hidden="true" />
                        <span>{explanation}</span>
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="jobs-preview__empty">
              <p>No sample skills or roles selected yet.</p>
              <span>Toggle a role or skill on the left to preview how matching jobs are ranked.</span>
            </div>
          )}

          <div className="jobs-preview__pico-verdict" aria-hidden="true">
            <PicoSprite
              state={hasMatches ? (topListing.matchedRoles.length > 0 && topListing.matchedSkills.length > 0 ? 'victory' : 'pointing') : 'thinking'}
              size={38}
              careerSlug={topListing.slug}
              interactive
              decorative
            />
            <span>
              {!hasMatches
                ? 'Pick a role or skill chip to test how DevAtlas matches jobs.'
                : topListing.matchedRoles.length > 0 && topListing.matchedSkills.length > 0
                  ? `${topListing.title} ranks first — matching your role and shared skills.`
                  : topListing.matchedRoles.length > 0
                    ? 'Role matches rank first — add skills to refine the order.'
                    : 'Skill-only matches work too — add a role to prioritize your track.'}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
