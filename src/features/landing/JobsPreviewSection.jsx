import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, BriefcaseBusiness, Check, Lock } from 'lucide-react';
import { PicoSprite } from '../pico';
import { exhibits } from './exhibits';
import { jobRecommendationsEnabled } from './jobRecommendationsApi';
import './jobs-preview.css';

const sampleSkills = [
  { id: 'html-css', label: 'HTML & CSS' },
  { id: 'javascript', label: 'JavaScript' },
  { id: 'apis-db', label: 'APIs & Databases' },
  { id: 'sql', label: 'SQL Queries' },
  { id: 'docker', label: 'Linux & Docker' },
  { id: 'python-ml', label: 'Python & ML' },
];

const sampleRoles = [
  {
    id: 'frontend-dev',
    slug: 'frontend',
    title: 'Frontend Engineer',
    summary: 'Build accessible interfaces, design systems, and responsive web experiences.',
    required: ['html-css', 'javascript', 'apis-db'],
    nextStation: 'Accessibility & Testing',
  },
  {
    id: 'backend-dev',
    slug: 'backend',
    title: 'Backend Engineer',
    summary: 'Design APIs, data models, and reliable backend services.',
    required: ['apis-db', 'sql', 'docker'],
    nextStation: 'System Architecture',
  },
  {
    id: 'devops-eng',
    slug: 'devops',
    title: 'DevOps Engineer',
    summary: 'Automate CI/CD pipelines, containers, and cloud reliability.',
    required: ['docker', 'apis-db', 'sql'],
    nextStation: 'CI/CD Pipelines',
  },
  {
    id: 'ml-eng',
    slug: 'ai',
    title: 'AI / ML Engineer',
    summary: 'Train, evaluate, and ship data-driven models into production.',
    required: ['python-ml', 'sql', 'docker'],
    nextStation: 'Model Evaluation',
  },
];

export function JobsPreviewSection({ authQuery }) {
  if (import.meta.env.VITE_ENABLE_MOCKS !== 'true') {
    const available = jobRecommendationsEnabled();
    return <section id="landing-jobs" className="jobs-preview jobs-preview--live" aria-labelledby="landing-jobs-title">
      <div className="jobs-preview__intro" data-landing-copy>
        <p className="eyebrow">03 · Career directions</p>
        <h2 id="landing-jobs-title">See where your <em className="editorial">skills lead.</em></h2>
        <p>{available ? 'Sign in to explore recommendations based on your learning progress.' : 'Personal career matching isn’t available yet. Explore career insights to compare your options.'}</p>
        <div className="jobs-preview__actions">
          {available && <Link className="landing-button" to={`/sign-in?${authQuery}`}>Sign in for job matches <ArrowUpRight size={17} aria-hidden="true" /></Link>}
          <Link className={available ? 'landing-text-link' : 'landing-button'} to="/salaries/analytics">Explore career insights <ArrowUpRight size={17} aria-hidden="true" /></Link>
        </div>
      </div>
    </section>;
  }

  return <SampleJobs authQuery={authQuery} />;
}

function SampleJobs({ authQuery }) {
  const [selectedSkills, setSelectedSkills] = useState(['html-css', 'javascript']);

  function toggleSkill(skillId) {
    setSelectedSkills((current) =>
      current.includes(skillId)
        ? current.filter((item) => item !== skillId)
        : [...current, skillId],
    );
  }

  const rankedRoles = [...sampleRoles]
    .map((role) => {
      const matched = role.required.filter((skill) => selectedSkills.includes(skill));
      const score = Math.round((matched.length / role.required.length) * 100);
      return { ...role, matched, score };
    })
    .sort((a, b) => b.score - a.score);

  const topRole = rankedRoles[0];
  const topExhibit = exhibits[topRole.slug];

  return (
    <section id="landing-jobs" className="jobs-preview" aria-labelledby="landing-jobs-title">
      <div className="jobs-preview__layout">
        <div className="jobs-preview__intro" data-landing-copy>
          <p className="eyebrow">03 · Job Matching Preview</p>
          <h2 id="landing-jobs-title">
            See where your <em className="editorial">skills lead.</em>
          </h2>
          <p>
            Select the skills you already know to preview how DevAtlas matches you to roles and highlights what to learn next.
          </p>

          <div className="jobs-preview__skill-picker">
            <span className="jobs-preview__label">Try toggling your skills</span>
            <div className="jobs-preview__chips" role="group" aria-label="Sample skills to match">
              {sampleSkills.map((skill) => {
                const active = selectedSkills.includes(skill.id);
                return (
                  <button
                    key={skill.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleSkill(skill.id)}
                  >
                    {active && <Check size={14} aria-hidden="true" />}
                    <span>{skill.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="jobs-preview__gate">
            <Lock size={16} aria-hidden="true" />
            <span>
              Real job matching uses your verified map progress. Sign in to unlock your personal matches.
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
              <BriefcaseBusiness size={15} aria-hidden="true" /> Sample match preview
            </span>
            <span className="jobs-preview__badge">Requires sign-in</span>
          </div>

          <article className="jobs-preview__highlight" data-perfect={topRole.score === 100}>
            <div className="jobs-preview__role-top">
              <div>
                <small>Top matching direction</small>
                <h3>{topRole.title}</h3>
              </div>
              <strong key={`${topRole.id}:${topRole.score}`} className="numeric">{topRole.score}% match</strong>
            </div>
            <p>{topRole.summary}</p>
            <div className="jobs-preview__meter" aria-hidden="true">
              <span style={{ width: `${topRole.score}%` }} />
            </div>

            <div className="jobs-preview__pico-verdict" aria-hidden="true">
              <PicoSprite
                state={topRole.score === 100 ? 'victory' : topRole.score >= 60 ? 'pointing' : topRole.score > 0 ? 'ai_coach' : 'thinking'}
                size={42}
                careerSlug={topRole.slug}
                interactive
                decorative
              />
              <span>
                {topRole.score === 100
                  ? `Full dream-fit unlocked for ${topRole.title}!`
                  : topRole.score >= 60
                    ? 'Super warm match — add one more skill to max it out!'
                    : topRole.score > 0
                      ? 'Great combo starter! Keep flipping skill chips.'
                      : 'No skills active yet — tap some chips to test your superpowers!'}
              </span>
            </div>

            <div className="jobs-preview__skills-split">
              <div>
                <span className="jobs-preview__mini-label">Covered in preview</span>
                <div className="jobs-preview__tag-list">
                  {topRole.matched.length > 0 ? (
                    topRole.matched.map((skillId) => (
                      <span key={skillId} className="jobs-preview__tag jobs-preview__tag--matched">
                        <Check size={12} aria-hidden="true" />
                        {sampleSkills.find((s) => s.id === skillId)?.label}
                      </span>
                    ))
                  ) : (
                    <span className="jobs-preview__empty-note">Toggle skills on the left to preview a match</span>
                  )}
                </div>
              </div>
              <div>
                <span className="jobs-preview__mini-label">Next station to unlock</span>
                <span className="jobs-preview__tag">{topRole.nextStation}</span>
              </div>
            </div>
          </article>

          <ul className="jobs-preview__runners" aria-label="Other sample role matches">
            {rankedRoles.slice(1, 3).map((role) => (
              <li key={role.id}>
                <span>{role.title}</span>
                <strong className="numeric">{role.score}%</strong>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
