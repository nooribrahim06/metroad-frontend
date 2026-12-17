import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, useMotionTemplate, useMotionValue, useReducedMotion, useSpring, useTransform } from 'motion/react';
import {
  BriefcaseBusiness, Clock, Cpu, FileText, GraduationCap,
  MapPin, PencilLine, Trophy, UserRound, X,
} from 'lucide-react';
import { Button } from '../../../shared/components/Button';
import { CountryFlag } from '../../../shared/components/CountryFlag';

const PICO_ID_BADGE_SRC = '/assets/pico_character_states/pico_id_card_badge.jpg?v=2';

const EXPERIENCE_LEVEL_LABELS = {
  beginner: 'Beginner',
  junior: 'Junior',
  mid_level: 'Mid-level',
  senior: 'Senior',
  experienced: 'Experienced',
};

const PICO_BACK_QUOTE = 'Certified 100% human developer (probably).';

function ProfileAvatar({ src, name }) {
  const [imageFailed, setImageFailed] = useState(false);
  useEffect(() => setImageFailed(false), [src]);
  if (!src || imageFailed) {
    return (
      <span className="p-id-avatar p-id-avatar--empty">
        <UserRound size={34} aria-hidden="true" />
      </span>
    );
  }
  return <img src={src} alt={name ? `${name}'s avatar` : ''} className="p-id-avatar" onError={() => setImageFailed(true)} />;
}

function BarcodeGraphic() {
  const bars = [2, 1, 3, 1, 1, 2, 1, 3, 2, 1, 1, 2, 3, 1, 2, 1, 1, 3, 1, 2, 1, 2, 1, 3, 1, 1, 2];
  let x = 0;
  return (
    <svg className="p-id-barcode" viewBox="0 0 92 16" preserveAspectRatio="none" aria-hidden="true">
      {bars.map((width, index) => {
        const pos = x;
        x += width + 1.4;
        return <rect key={index} x={pos} y="0" width={width} height="16" rx="0.4" fill="currentColor" />;
      })}
    </svg>
  );
}

export function ProfileHeroCard({
  profile, options, onEdit, onOpenCv, cvStatus,
}) {
  const [avatarPreviewOpen, setAvatarPreviewOpen] = useState(false);
  const [flipped, setFlipped] = useState(false);
  const triggerRef = useRef(null);
  const closeRef = useRef(null);
  const cardStageRef = useRef(null);
  const reducedMotion = useReducedMotion();

  const mouseX = useMotionValue(0.5);
  const mouseY = useMotionValue(0.5);
  const smoothX = useSpring(mouseX, { stiffness: 120, damping: 22, mass: 0.75 });
  const smoothY = useSpring(mouseY, { stiffness: 120, damping: 22, mass: 0.75 });

  const tiltX = useTransform(smoothY, [0, 1], reducedMotion ? [0, 0] : [4.5, -4.5]);
  const tiltY = useTransform(smoothX, [0, 1], reducedMotion ? [0, 0] : [-5.5, 5.5]);
  const shineX = useTransform(smoothX, [0, 1], ['10%', '90%']);
  const shineY = useTransform(smoothY, [0, 1], ['10%', '90%']);
  const holoShine = useMotionTemplate`radial-gradient(circle 240px at ${shineX} ${shineY}, rgba(255, 226, 236, 0.08), rgba(196, 114, 142, 0.025) 48%, transparent 72%)`;

  const country = options.countries.find(({ value }) => value === profile.countryCode);
  const countryName = country?.label || profile.countryCode;
  const years = Number(profile.yearsOfExperience ?? 0);
  const levelKey = EXPERIENCE_LEVEL_LABELS[profile.experienceLevel] ? profile.experienceLevel : 'beginner';
  const experienceLevel = EXPERIENCE_LEVEL_LABELS[levelKey]
    || String(profile.experienceLevel || 'beginner').replaceAll('_', ' ');
  const roleCount = (profile.careerRoleIds ?? []).length;
  const techCount = (profile.technologyIds ?? []).length;

  useEffect(() => {
    if (!avatarPreviewOpen) return undefined;
    const triggerNode = triggerRef.current;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();
    function closeOnEscape(event) {
      if (event.key === 'Escape') setAvatarPreviewOpen(false);
    }
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', closeOnEscape);
      triggerNode?.focus();
    };
  }, [avatarPreviewOpen]);

  function handlePointerMove(event) {
    if (reducedMotion || !cardStageRef.current) return;
    const rect = cardStageRef.current.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    mouseX.set(Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width)));
    mouseY.set(Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height)));
  }

  function handlePointerLeave() {
    mouseX.set(0.5);
    mouseY.set(0.5);
  }

  const cvActionLabel = cvStatus === 'ready'
    ? 'Review CV'
    : cvStatus === 'processing'
      ? 'CV processing…'
      : 'Import CV';

  return (
    <section className="p-id-section" aria-label="Profile overview">
      <div
        ref={cardStageRef}
        className="p-id-stage"
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
      >
        <motion.div
          className="p-id-tilt"
          style={{ rotateX: tiltX, rotateY: tiltY }}
        >
          <div
            className={`p-id-flipper${flipped ? ' is-flipped' : ''}`}
            role="button"
            tabIndex={0}
            aria-pressed={flipped}
            aria-label={flipped ? 'Show front of ID card' : 'Show back of ID card'}
            onClick={() => setFlipped((current) => !current)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                setFlipped((current) => !current);
              }
            }}
          >
            {/* FRONT OF FULL-WIDTH DEVELOPER ID CARD */}
            <div className="p-id-face p-id-face--front">
              <div className="p-id-ribbon" aria-hidden="true" />
              <svg className="p-id-guilloche" viewBox="0 0 900 320" preserveAspectRatio="none" aria-hidden="true">
                <path d="M-20 260 Q220 195, 450 250 T920 220" />
                <path d="M-20 282 Q240 220, 480 270 T920 245" />
                <path d="M-20 302 Q260 245, 510 290 T920 268" />
              </svg>

              {!reducedMotion && (
                <motion.div
                  className="p-id-holo"
                  style={{ background: holoShine }}
                  aria-hidden="true"
                />
              )}

              <div className="p-id-slot" aria-hidden="true" />

              <div className="p-id-header">
                <div className="p-id-header-left">
                  <span className="p-id-wordmark">DevAtlas</span>
                  {profile.updatedAt && (
                    <span className="p-id-updated">
                      Updated {new Date(profile.updatedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                    </span>
                  )}
                </div>
                <div className="p-id-actions" onClick={(event) => event.stopPropagation()}>
                  {onOpenCv && (
                    <Button
                      variant="secondary"
                      leadingIcon={FileText}
                      className={`p-id-btn-ghost${cvStatus === 'ready' || cvStatus === 'processing' ? ' is-active' : ''}`}
                      onClick={onOpenCv}
                    >
                      {cvActionLabel}
                    </Button>
                  )}
                  <Button leadingIcon={PencilLine} className="p-id-btn-primary" onClick={onEdit}>
                    Edit profile
                  </Button>
                </div>
              </div>

              <div className="p-id-body">
                <div className="p-id-photo-wrap">
                  {profile.avatarUrl ? (
                    <button
                      ref={triggerRef}
                      type="button"
                      className="p-id-avatar-btn"
                      aria-label={`View ${profile.fullName}'s profile photo`}
                      onClick={(event) => { event.stopPropagation(); setAvatarPreviewOpen(true); }}
                    >
                      <ProfileAvatar src={profile.avatarUrl} name={profile.fullName} />
                    </button>
                  ) : (
                    <ProfileAvatar src={profile.avatarUrl} name={profile.fullName} />
                  )}
                  <span className="p-id-online-dot" aria-hidden="true" />
                </div>

                <div className="p-id-info">
                  <h2>{profile.fullName}</h2>
                  <p className={`p-id-role${profile.headline ? '' : ' is-placeholder'}`}>
                    {profile.headline || 'Explorer in progress'}
                  </p>

                  <div className="p-id-meta">
                    <span className={countryName ? '' : 'is-placeholder'}>
                      {profile.countryCode ? <CountryFlag code={profile.countryCode} /> : <MapPin size={14} aria-hidden="true" />}
                      {countryName || 'Earth'}
                    </span>
                    <span className="p-id-meta-sep" aria-hidden="true">·</span>
                    <span className={profile.major ? '' : 'is-placeholder'}>
                      <GraduationCap size={15} aria-hidden="true" />
                      {profile.major || 'Self-taught'}
                    </span>
                  </div>
                </div>

                <div className="p-id-mascot" aria-hidden="true">
                  <img src={PICO_ID_BADGE_SRC} alt="" />
                </div>
              </div>

              {/* Integrated Career Snapshot Strip */}
              <div className="p-id-snapshot" aria-label="Profile highlights">
                <div className="p-id-stat p-id-stat--accent">
                  <span className="p-id-stat__label">
                    <Trophy size={12} aria-hidden="true" /> Level
                  </span>
                  <strong>{experienceLevel}</strong>
                </div>
                <div className="p-id-stat">
                  <span className="p-id-stat__label">
                    <Clock size={12} aria-hidden="true" /> Exp
                  </span>
                  <strong className="p-mono">{years} {years === 1 ? 'yr' : 'yrs'}</strong>
                </div>
                <div className="p-id-stat">
                  <span className="p-id-stat__label">
                    <BriefcaseBusiness size={12} aria-hidden="true" /> Roles
                  </span>
                  <strong className="p-mono">{roleCount}</strong>
                </div>
                <div className="p-id-stat">
                  <span className="p-id-stat__label">
                    <Cpu size={12} aria-hidden="true" /> Stack
                  </span>
                  <strong className="p-mono">{techCount}</strong>
                </div>
              </div>

              <div className="p-id-bottom">
                <BarcodeGraphic />
                <span className="p-id-level-chip">{experienceLevel}</span>
              </div>
            </div>

            {/* BACK OF FULL-WIDTH DEVELOPER ID CARD */}
            <div className="p-id-face p-id-face--back" aria-hidden={!flipped}>
              <div className="p-id-ribbon" aria-hidden="true" />
              <svg className="p-id-guilloche" viewBox="0 0 900 320" preserveAspectRatio="none" aria-hidden="true">
                <path d="M-20 260 Q220 195, 450 250 T920 220" />
                <path d="M-20 282 Q240 220, 480 270 T920 245" />
              </svg>
              <div className="p-id-slot" aria-hidden="true" />
              <div className="p-id-magstripe" aria-hidden="true" />

              <div className="p-id-back-body">
                <div className="p-id-back-pico">
                  <img src={PICO_ID_BADGE_SRC} alt="" />
                </div>
                <div className="p-id-back-copy">
                  <div className="p-id-back-meta">
                    <span className="p-id-back-stamp p-mono">VERIFIED · {experienceLevel.toUpperCase()}</span>
                    <span className="p-id-back-exp p-mono">{years} {years === 1 ? 'YR' : 'YRS'} EXP</span>
                    <span className="p-id-back-exp p-mono">{roleCount} ROLES · {techCount} SKILLS</span>
                  </div>
                  <p className="p-id-back-quote">{PICO_BACK_QUOTE}</p>
                  <div className="p-id-sig-strip">
                    <strong>{profile.fullName}</strong>
                  </div>
                </div>
              </div>

              <div className="p-id-bottom p-id-bottom--back">
                <BarcodeGraphic />
                <span className="p-id-wordmark p-id-wordmark--muted">DevAtlas</span>
              </div>
            </div>
          </div>
        </motion.div>
      </div>

      {avatarPreviewOpen && createPortal(
        <div
          className="p-lightbox"
          onMouseDown={(event) => { if (event.target === event.currentTarget) setAvatarPreviewOpen(false); }}
        >
          <section className="p-lightbox__dialog" role="dialog" aria-modal="true" aria-label={`${profile.fullName}'s profile photo`}>
            <button
              ref={closeRef}
              type="button"
              className="p-lightbox__close"
              aria-label="Close photo preview"
              onClick={() => setAvatarPreviewOpen(false)}
            >
              <X size={20} aria-hidden="true" />
            </button>
            <img className="p-lightbox__image" src={profile.avatarUrl} alt={`${profile.fullName}'s profile photo`} />
          </section>
        </div>,
        document.body,
      )}
    </section>
  );
}
