import { useEffect, useRef, useState } from 'react';
import { Icon } from '@iconify/react';
import { motion, useReducedMotion } from 'motion/react';
import {
  ArrowRight, ArrowUpRight, CheckCircle2, Compass, Cpu, Github, Globe,
  Linkedin, PencilLine, Plus, UserRound,
} from 'lucide-react';
import { getTechIconName } from './techIcons';

const ROLE_DOT_COLORS = ['#a32143', '#247c78', '#b84b2b', '#5151a6'];

function SmartTagList({ items, variant = 'role' }) {
  const tagsRef = useRef(null);
  const measureRef = useRef(null);
  const [visibleCount, setVisibleCount] = useState(items.length);
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    const tags = tagsRef.current;
    const measure = measureRef.current;
    if (!tags || !measure) return undefined;

    const updateVisibleCount = () => {
      const availableWidth = tags.clientWidth;
      const children = Array.from(measure.children);
      const toggleWidth = children.at(-1)?.getBoundingClientRect().width ?? 0;
      const gap = Number.parseFloat(getComputedStyle(tags).columnGap) || 8;
      const itemWidths = children.slice(0, -1).map((node) => node.getBoundingClientRect().width);
      const totalWidth = itemWidths.reduce((sum, width) => sum + width, 0) + Math.max(0, itemWidths.length - 1) * gap;

      if (totalWidth <= availableWidth * 2) {
        setVisibleCount(items.length);
        return;
      }

      const space = Math.max(0, availableWidth * 2 - toggleWidth - gap);
      let usedWidth = 0;
      let count = 0;
      for (const width of itemWidths) {
        const nextWidth = usedWidth + (count ? gap : 0) + width;
        if (nextWidth > space) break;
        usedWidth = nextWidth;
        count += 1;
      }
      setVisibleCount(Math.max(3, count));
    };

    updateVisibleCount();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(updateVisibleCount);
    observer.observe(tags);
    return () => observer.disconnect();
  }, [items]);

  return (
    <>
      <div ref={measureRef} className="p-tags__measure" aria-hidden="true">
        {items.map((item) => (
          <span className={`p-tag p-tag--${variant}`} key={item.value}>{item.label}</span>
        ))}
        <button type="button" className="p-tag-toggle">Show all ({items.length})</button>
      </div>
      <div ref={tagsRef} className="p-tags">
        {(showAll ? items : items.slice(0, visibleCount)).map((item, index) => (
          <span className={`p-tag p-tag--${variant}`} key={item.value}>
            {variant === 'role' && (
              <i
                className="p-tag__dot"
                style={{ backgroundColor: ROLE_DOT_COLORS[index % ROLE_DOT_COLORS.length] }}
                aria-hidden="true"
              />
            )}
            {item.label}
          </span>
        ))}
        {!showAll && visibleCount < items.length && (
          <button
            type="button"
            className="p-tag-toggle"
            aria-expanded={false}
            onClick={() => setShowAll(true)}
          >
            +{items.length - visibleCount} more
          </button>
        )}
        {showAll && visibleCount < items.length && (
          <button
            type="button"
            className="p-tag-toggle"
            aria-expanded={true}
            onClick={() => setShowAll(false)}
          >
            Show less
          </button>
        )}
      </div>
    </>
  );
}

const TECH_META = {
  javascript: { accent: '#d97706', tag: 'Web & Runtime' },
  typescript: { accent: '#1d4ed8', tag: 'Typed JS' },
  react: { accent: '#0891b2', tag: 'UI Library' },
  'next.js': { accent: '#24151b', tag: 'React Framework' },
  vue: { accent: '#15803d', tag: 'UI Framework' },
  angular: { accent: '#c92a2a', tag: 'Web Platform' },
  sql: { accent: '#4338ca', tag: 'Query & Data' },
  postgresql: { accent: '#1d4ed8', tag: 'Relational DB' },
  mysql: { accent: '#0369a1', tag: 'Relational DB' },
  mongodb: { accent: '#15803d', tag: 'Document DB' },
  redis: { accent: '#c92a2a', tag: 'In-Memory Store' },
  python: { accent: '#2b8a3e', tag: 'Backend & AI' },
  'node.js': { accent: '#2f9e44', tag: 'Server Runtime' },
  docker: { accent: '#0284c7', tag: 'Containers' },
  kubernetes: { accent: '#2563eb', tag: 'Orchestration' },
  git: { accent: '#ea580c', tag: 'Version Control' },
  linux: { accent: '#374151', tag: 'Systems & CLI' },
  aws: { accent: '#d97706', tag: 'Cloud Platform' },
  html: { accent: '#e8590c', tag: 'Web Markup' },
  css: { accent: '#1971c2', tag: 'Styling & Layout' },
  'tailwind css': { accent: '#0891b2', tag: 'Utility CSS' },
  java: { accent: '#b45309', tag: 'JVM Backend' },
  'c#': { accent: '#6d28d9', tag: '.NET Ecosystem' },
  go: { accent: '#0891b2', tag: 'Systems & APIs' },
  rust: { accent: '#b45309', tag: 'Systems' },
  graphql: { accent: '#be185d', tag: 'API Query' },
  pytorch: { accent: '#ea580c', tag: 'Deep Learning' },
  tensorflow: { accent: '#d97706', tag: 'Machine Learning' },
};

function getTechMeta(label = '') {
  return TECH_META[String(label).trim().toLowerCase()] ?? { accent: '#a32143', tag: 'Core Stack' };
}

function handleKeycapMove(event) {
  const rect = event.currentTarget.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  event.currentTarget.style.setProperty('--kx', `${(((event.clientX - rect.left) / rect.width) * 100).toFixed(1)}%`);
  event.currentTarget.style.setProperty('--ky', `${(((event.clientY - rect.top) / rect.height) * 100).toFixed(1)}%`);
}

function TechKeycap({ item, index = 0, compact = false }) {
  const techIcon = getTechIconName(item.label);
  const initials = String(item.label ?? '').slice(0, 2).toUpperCase();
  const { accent, tag } = getTechMeta(item.label);
  const [pressed, setPressed] = useState(false);

  function handleTap() {
    setPressed(true);
    window.setTimeout(() => setPressed(false), 380);
  }

  return (
    <button
      type="button"
      className={`p-keycap${compact ? ' p-keycap--compact' : ''}${pressed ? ' is-pressed' : ''}`}
      style={{ '--tech-accent': accent, '--keycap-index': index }}
      onMouseMove={handleKeycapMove}
      onClick={handleTap}
    >
      <span className="p-keycap__glow" aria-hidden="true" />
      <span className="p-keycap__icon" aria-hidden="true">
        {techIcon && import.meta.env.MODE !== 'test' ? (
          <Icon icon={techIcon} width={22} height={22} />
        ) : (
          <span className="p-keycap__mono p-mono">{initials}</span>
        )}
      </span>
      <span className="p-keycap__text">
        <span className="p-keycap__label">{item.label}</span>
        {!compact && <span className="p-keycap__tag">{tag}</span>}
      </span>
      {!compact && <span className="p-keycap__dot" aria-hidden="true" />}
    </button>
  );
}

function TechMarqueeDock({ items }) {
  const reducedMotion = useReducedMotion();
  const useMarquee = !reducedMotion && items.length >= 2;

  if (!useMarquee) {
    return (
      <div className="p-tech-grid">
        {items.map((item, index) => <TechKeycap key={item.value} item={item} index={index} />)}
      </div>
    );
  }

  const repeatCount = items.length < 4 ? 3 : items.length < 7 ? 2 : 1;
  const trackItems = Array.from({ length: repeatCount }, (_, groupIdx) =>
    items.map((item) => ({ ...item, _key: `${groupIdx}-${item.value}` })),
  ).flat();

  return (
    <div className="p-marquee" aria-label="Skills and technologies showcase">
      <div
        className="p-marquee__track"
        style={{ '--p-marquee-duration': `${Math.max(22, trackItems.length * 3.2)}s` }}
      >
        <div className="p-marquee__group">
          {trackItems.map((item, index) => <TechKeycap key={item._key} item={item} index={index} />)}
        </div>
        <div className="p-marquee__group" aria-hidden="true">
          {trackItems.map((item, index) => <TechKeycap key={`dup-${item._key}`} item={item} index={index} />)}
        </div>
      </div>
    </div>
  );
}

function formatLinkSubtitle(label, url) {
  try {
    const parsed = new URL(url);
    const cleanPath = parsed.pathname.replace(/^\/+|\/+$/g, '');
    if (label === 'GitHub' && cleanPath) return `@${cleanPath.split('/')[0]}`;
    if (label === 'LinkedIn' && cleanPath) return cleanPath.replace(/^in\//, 'in/');
    return `${parsed.hostname.replace(/^www\./, '')}${cleanPath ? `/${cleanPath}` : ''}`;
  } catch {
    return url;
  }
}

export function ProfileBentoGrid({
  profile, options, heroSlot, onEdit,
}) {
  const reducedMotion = useReducedMotion();
  const cardMotion = (index) => (reducedMotion
    ? {}
    : {
        initial: { opacity: 0, y: 10 },
        animate: { opacity: 1, y: 0 },
        transition: { duration: 0.24, delay: index * 0.04, ease: [0.2, 0, 0, 1] },
      });

  const links = [
    { label: 'GitHub', variant: 'github', href: profile.githubUrl, Icon: Github },
    { label: 'LinkedIn', variant: 'linkedin', href: profile.linkedinUrl, Icon: Linkedin },
    { label: 'Portfolio', variant: 'portfolio', href: profile.portfolioUrl, Icon: Globe },
  ].filter(({ href }) => href);

  const countryName = options.countries.find(({ value }) => value === profile.countryCode)?.label || profile.countryCode;
  const careerRoles = (profile.careerRoleIds ?? [])
    .map((id) => options.careerRoles.find((role) => role.value === id))
    .filter(Boolean);
  const technologies = (profile.technologyIds ?? [])
    .map((id) => options.technologies.find((tech) => tech.value === id))
    .filter(Boolean);

  const checklist = [
    { label: 'Full name', done: Boolean(profile.fullName) },
    { label: 'Profile photo', done: Boolean(profile.avatarUrl) },
    { label: 'Headline', done: Boolean(profile.headline) },
    { label: 'Country', done: Boolean(countryName) },
    { label: 'Major', done: Boolean(profile.major) },
    { label: 'Career interests', done: careerRoles.length > 0 },
    { label: 'Tech stack', done: technologies.length > 0 },
    { label: 'Experience', done: profile.yearsOfExperience !== null && profile.yearsOfExperience !== undefined },
    { label: 'About bio', done: Boolean(profile.bio) },
    { label: 'Social links', done: links.length > 0 },
  ];
  const completedCount = checklist.filter((item) => item.done).length;
  const completeness = Math.round((completedCount / checklist.length) * 100);
  const missingItems = checklist.filter((item) => !item.done);
  const strengthTier = completeness === 100
    ? 'Passport complete'
    : completeness >= 80
      ? 'Almost there'
      : completeness >= 50
        ? 'Taking shape'
        : 'Just getting started';

  return (
    <div className="p-layout">
      {/* Left Main Column: ID Card -> Links & Portfolio */}
      <div className="p-col-main">
        {heroSlot}

        <motion.article className="p-card p-links-card" {...cardMotion(1)}>
          <header className="p-card__head">
            <span className="p-card__icon"><Globe size={17} aria-hidden="true" /></span>
            <h3>Links &amp; portfolio</h3>
          </header>
          {links.length ? (
            <div className="p-launchpad p-launchpad--row">
              {links.map(({ label, variant, href, Icon: LinkBrandIcon }) => (
                <a
                  className={`p-launch-card p-launch-card--${variant}`}
                  href={href}
                  key={label}
                  target="_blank"
                  rel="noreferrer"
                >
                  <span className="p-launch-card__icon"><LinkBrandIcon size={18} aria-hidden="true" /></span>
                  <span className="p-launch-card__body">
                    <strong>{label}</strong>
                    <small className="p-mono">{formatLinkSubtitle(label, href)}</small>
                  </span>
                  <span className="p-launch-card__go" aria-hidden="true">
                    <ArrowUpRight size={15} />
                  </span>
                </a>
              ))}
            </div>
          ) : (
            <div className="p-empty-row">
              <p className="p-empty">Connect your GitHub, LinkedIn, or personal portfolio.</p>
              <button type="button" className="p-card__link" onClick={onEdit}>
                <Plus size={14} aria-hidden="true" /> Add links
              </button>
            </div>
          )}
        </motion.article>
      </div>

      {/* Right Side Column: About -> Career Interests -> Profile Strength */}
      <div className="p-col-side">
        <motion.article className="p-card p-about-card" {...cardMotion(0)}>
          <header className="p-card__head">
            <span className="p-card__icon"><UserRound size={17} aria-hidden="true" /></span>
            <h3>About</h3>
            {!profile.bio && (
              <button type="button" className="p-card__link" onClick={onEdit}>
                <Plus size={14} aria-hidden="true" /> Add bio
              </button>
            )}
          </header>
          {profile.bio ? (
            <p className="p-about__text">{profile.bio}</p>
          ) : (
            <p className="p-empty">Add a short introduction about your background, goals, and what you love building.</p>
          )}
        </motion.article>

        <motion.article className="p-card" {...cardMotion(1)}>
          <header className="p-card__head">
            <span className="p-card__icon"><Compass size={17} aria-hidden="true" /></span>
            <h3>Career interests</h3>
          </header>
          {careerRoles.length ? (
            <SmartTagList items={careerRoles} variant="role" />
          ) : (
            <div className="p-empty-row">
              <p className="p-empty">Pick roles you&apos;re aiming for to unlock personalized roadmaps.</p>
              <button type="button" className="p-card__link" onClick={onEdit}>
                <PencilLine size={13} aria-hidden="true" /> Choose roles
              </button>
            </div>
          )}
        </motion.article>

        <motion.article className="p-card p-readiness" {...cardMotion(2)}>
          <div className="p-readiness__top">
            <div>
              <span className="p-eyebrow">Profile strength</span>
              <h3 className="p-readiness__tier">{strengthTier}</h3>
            </div>
            <div className="p-readiness__score">
              <strong className="p-mono">{completeness}%</strong>
              <span className="p-mono">{completedCount}/{checklist.length}</span>
            </div>
          </div>

          <div
            className="p-readiness__bar"
            role="progressbar"
            aria-valuenow={completeness}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`Profile ${completeness}% complete`}
          >
            <div className="p-readiness__fill" style={{ width: `${completeness}%` }} />
          </div>

          {missingItems.length > 0 ? (
            <div className="p-readiness__tasks">
              {missingItems.slice(0, 3).map((item) => (
                <button key={item.label} type="button" className="p-readiness__row" onClick={onEdit}>
                  <span className="p-readiness__dot" aria-hidden="true" />
                  <span className="p-readiness__label">Add {item.label.toLowerCase()}</span>
                  <span className="p-readiness__go">
                    Add <ArrowRight size={13} aria-hidden="true" />
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <p className="p-readiness__done">
              <CheckCircle2 size={16} aria-hidden="true" /> Every milestone unlocked!
            </p>
          )}
        </motion.article>
      </div>

      {/* Full-Width Bottom Showcase: Skills & Technologies */}
      <motion.article className="p-card p-skills-card p-skills-card--full" {...cardMotion(3)}>
        <header className="p-card__head">
          <span className="p-card__icon"><Cpu size={17} aria-hidden="true" /></span>
          <h3>Skills &amp; technologies</h3>
        </header>
        {technologies.length ? (
          <TechMarqueeDock items={technologies} />
        ) : (
          <div className="p-empty-row">
            <p className="p-empty">Add the languages, frameworks, and tools in your stack.</p>
            <button type="button" className="p-card__link" onClick={onEdit}>
              <PencilLine size={13} aria-hidden="true" /> Add skills
            </button>
          </div>
        )}
      </motion.article>
    </div>
  );
}
