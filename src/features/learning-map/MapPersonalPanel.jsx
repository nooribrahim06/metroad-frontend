import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  BookOpen,
  Clock,
  Compass,
  Dices,
  Sparkles,
  TrainFront,
} from 'lucide-react';
import { describeStationRecommendation } from './api';
import { careerLines } from '../career-lines';
import { useAuthSession } from '../../shared/auth/useAuthSession';
import { hasPermission } from '../../shared/auth/session';
import { supportsMapCapability } from '../../shared/auth/backendPolicy';
import { useLearningMap, useMapProgress, useMapRecommendations } from './hooks';
import { MapRequestError } from './MapAccess';
import { getStationIcon } from './stationIcons';
import {
  RECOMMENDATION_FILTERS,
  formatMinutesCompact,
  getStationFlavor,
  matchesRecommendationFilter,
} from './recommendationFlavor';

function resolveLineMeta(lineId, linesById) {
  const line = linesById.get(lineId);
  if (line) {
    const career = careerLines.find(({ learningLineSlug }) => learningLineSlug === line.slug);
    return {
      id: line.lineId ?? line.id ?? lineId,
      title: line.title ?? line.name ?? lineId,
      color: line.colorHex ?? career?.color ?? 'var(--color-primary)',
    };
  }
  const career = careerLines.find(({ learningLineSlug, slug }) => learningLineSlug === lineId || slug === lineId);
  return {
    id: lineId,
    title: career?.role ?? lineId,
    color: career?.color ?? 'var(--color-primary)',
  };
}

function handleCardPointerMove(event) {
  const rect = event.currentTarget.getBoundingClientRect();
  const x = ((event.clientX - rect.left) / rect.width) * 100;
  const y = ((event.clientY - rect.top) / rect.height) * 100;
  event.currentTarget.style.setProperty('--mx', `${x.toFixed(1)}%`);
  event.currentTarget.style.setProperty('--my', `${y.toFixed(1)}%`);
}

export function MapProgressSummary() {
  const session = useAuthSession();
  const progress = useMapProgress();
  if (!hasPermission(session, 'PROGRESS_TRACK_OWN')) return null;
  if (progress.isError) return <MapRequestError error={progress.error} onRetry={progress.refetch} />;
  if (!progress.data) return <p role="status" className="map-feedback">Loading your progress…</p>;
  const { verifiedStations, totalQuizStations, verificationPercent } = progress.data.summary;
  return (
    <section className="map-progress" aria-label="Your map progress">
      <BadgeCheck size={24} aria-hidden="true" />
      <div>
        <strong>{verifiedStations} / {totalQuizStations} stations verified</strong>
        <p>Pass a station quiz to verify your knowledge.</p>
      </div>
      <div className="map-progress__meter">
        <span>{verificationPercent}%</span>
        <progress aria-label="Map verification" value={verificationPercent} max={100} />
      </div>
    </section>
  );
}

export function MapRecommendations({ onSelectStation }) {
  const session = useAuthSession();
  const reducedMotion = useReducedMotion();
  const canView = hasPermission(session, 'RECOMMENDATION_VIEW_OWN') && supportsMapCapability('recommendations', session);
  const query = useMapRecommendations(5);
  const mapQuery = useLearningMap(undefined, { enabled: canView });

  const [activeFilter, setActiveFilter] = useState('all');
  const [spotlightId, setSpotlightId] = useState(null);
  const [shuffleTick, setShuffleTick] = useState(0);

  const linesById = useMemo(
    () => new Map((mapQuery.data?.lines ?? []).map((line) => [line.lineId ?? line.id, line])),
    [mapQuery.data],
  );

  const recommendations = useMemo(() => query.data?.recommendations ?? [], [query.data]);

  const availableFilters = useMemo(() => {
    if (recommendations.length < 2) return [];
    return RECOMMENDATION_FILTERS.filter((filter) => {
      if (filter.id === 'all') return true;
      const count = recommendations.filter(({ station }) => matchesRecommendationFilter(station, filter.id)).length;
      return count > 0 && count < recommendations.length;
    });
  }, [recommendations]);

  const effectiveFilter = availableFilters.some((f) => f.id === activeFilter) ? activeFilter : 'all';

  const visibleItems = useMemo(
    () => recommendations.filter(({ station }) => matchesRecommendationFilter(station, effectiveFilter)),
    [recommendations, effectiveFilter],
  );

  const spotlightItem = useMemo(
    () => visibleItems.find((item) => item.station.stationId === spotlightId) ?? null,
    [visibleItems, spotlightId],
  );

  function handleSurpriseMe() {
    if (!visibleItems.length) return;
    const pool = visibleItems.length > 1
      ? visibleItems.filter((item) => item.station.stationId !== spotlightId)
      : visibleItems;
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    setSpotlightId(chosen.station.stationId);
    setShuffleTick((tick) => tick + 1);
  }

  if (!canView) return null;

  return (
    <section className="map-recommendations" aria-label="Recommended stations">
      <div className="map-recommendations__header">
        <div className="map-section-heading">
          <div className="map-recommendations__eyebrow">
            <TrainFront size={14} aria-hidden="true" />
            <span>Express dispatch</span>
          </div>
          <h2>
            <Compass size={20} aria-hidden="true" />
            Your next stations
          </h2>
          <p>Fresh boarding passes picked from your quiz progress and unlocked tracks.</p>
        </div>

        {recommendations.length > 1 && (
          <div className="map-recommendations__controls">
            {availableFilters.length > 1 && (
              <div className="map-recommendations__filters" role="group" aria-label="Filter recommended stations">
                {availableFilters.map((filter) => {
                  const isActive = effectiveFilter === filter.id;
                  const count = filter.id === 'all'
                    ? recommendations.length
                    : recommendations.filter(({ station }) => matchesRecommendationFilter(station, filter.id)).length;
                  return (
                    <button
                      key={filter.id}
                      type="button"
                      className="map-rec-filter"
                      aria-pressed={isActive}
                      onClick={() => setActiveFilter(filter.id)}
                    >
                      <span>{filter.label}</span>
                      <span className="map-rec-filter__count">{count}</span>
                    </button>
                  );
                })}
              </div>
            )}

            <button
              type="button"
              className="map-rec-surprise"
              onClick={handleSurpriseMe}
            >
              <motion.span
                key={shuffleTick}
                className="map-rec-surprise__icon"
                initial={reducedMotion ? false : { rotate: -180, scale: 0.7 }}
                animate={reducedMotion ? undefined : { rotate: 0, scale: 1 }}
                transition={{ type: 'spring', stiffness: 420, damping: 18 }}
              >
                <Dices size={16} aria-hidden="true" />
              </motion.span>
              <span>Surprise me</span>
            </button>
          </div>
        )}
      </div>

      <AnimatePresence mode="wait">
        {spotlightItem && (
          <motion.div
            key={`${spotlightItem.station.stationId}-${shuffleTick}`}
            className="map-rec-spotlight-banner"
            role="status"
            initial={reducedMotion ? false : { opacity: 0, y: -8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reducedMotion ? undefined : { opacity: 0, y: -6 }}
            transition={{ type: 'spring', stiffness: 360, damping: 24 }}
          >
            <div className="map-rec-spotlight-banner__text">
              <Sparkles size={16} aria-hidden="true" />
              <span>
                <strong>Conductor’s pick:</strong> {spotlightItem.station.title} —{' '}
                <em>{getStationFlavor(spotlightItem.station, spotlightItem, 0).quip}</em>
              </span>
            </div>
            {onSelectStation && (
              <button
                type="button"
                className="map-rec-spotlight-banner__go"
                onClick={() => onSelectStation(spotlightItem.station.stationId)}
              >
                Board now <ArrowRight size={14} aria-hidden="true" />
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {query.isError ? (
        <MapRequestError error={query.error} onRetry={query.refetch} />
      ) : !query.data ? (
        <div className="map-recommendations__loading" role="status">
          <span className="map-recommendations__dots" aria-hidden="true">
            <i /><i /><i />
          </span>
          <span>Conductors are scanning the tracks for your next stops…</span>
        </div>
      ) : !recommendations.length ? (
        <div className="map-recommendations__empty">
          <TrainFront size={22} aria-hidden="true" />
          <p>All caught up! No stations to recommend right now — either you mastered the atlas, or the trains are on a coffee break.</p>
        </div>
      ) : (
        <motion.ol layout={!reducedMotion} className="map-recommendations__list">
          <AnimatePresence mode="popLayout">
            {visibleItems.map((item, index) => {
              const { station, recommendedResources } = item;
              const target = `/learning-map?${new URLSearchParams({ station: station.stationId })}`;
              const stationLines = (station.lineIds ?? []).map((id) => resolveLineMeta(id, linesById));
              const primaryColor = stationLines[0]?.color ?? 'var(--color-primary)';
              const railBackground = stationLines.length > 1
                ? `linear-gradient(90deg, ${stationLines.slice(0, 4).map((line) => line.color).join(', ')})`
                : primaryColor;
              const StationIcon = getStationIcon(station.stationId, station.kind);
              const flavor = getStationFlavor(station, item, index);
              const duration = formatMinutesCompact(station.estimatedTimeMinutes);
              const isSpotlight = spotlightId === station.stationId;

              return (
                <motion.li
                  key={station.stationId}
                  layout={!reducedMotion}
                  className="map-rec-card"
                  data-spotlight={isSpotlight ? 'true' : undefined}
                  data-vibe={flavor.vibeTone}
                  style={{
                    '--card-accent': primaryColor,
                    '--card-rail': railBackground,
                    '--card-tilt': index % 2 === 0 ? '-0.55deg' : '0.55deg',
                  }}
                  onMouseMove={reducedMotion ? undefined : handleCardPointerMove}
                  initial={reducedMotion ? false : { opacity: 0, y: 18, scale: 0.96 }}
                  animate={
                    isSpotlight && !reducedMotion
                      ? { opacity: 1, y: -4, scale: 1.015 }
                      : { opacity: 1, y: 0, scale: 1 }
                  }
                  exit={reducedMotion ? undefined : { opacity: 0, scale: 0.92, y: -8 }}
                  transition={{
                    type: 'spring',
                    stiffness: 340,
                    damping: 24,
                    delay: reducedMotion ? 0 : Math.min(index * 0.045, 0.3),
                  }}
                >
                  <div className="map-rec-card__rail" aria-hidden="true">
                    <span className="map-rec-card__train-pulse" />
                  </div>

                  <div className="map-rec-card__body">
                    <div className="map-rec-card__top">
                      <div className="map-rec-card__identity">
                        <span className="map-rec-card__icon" aria-hidden="true">
                          <StationIcon size={18} />
                        </span>
                        <span className="map-recommendations__rank">{flavor.platformCode}</span>
                      </div>
                      <span className="map-rec-card__vibe">
                        {isSpotlight ? 'Conductor’s pick' : flavor.vibeTag}
                      </span>
                    </div>

                    <h3 className="map-rec-card__title">
                      {onSelectStation ? (
                        <button
                          type="button"
                          className="map-rec-card__title-btn"
                          onClick={() => onSelectStation(station.stationId)}
                        >
                          <span>{station.title}</span>
                          <ArrowUpRight size={16} className="map-rec-card__arrow" aria-hidden="true" />
                        </button>
                      ) : (
                        <Link className="map-rec-card__title-btn" to={target}>
                          <span>{station.title}</span>
                          <ArrowUpRight size={16} className="map-rec-card__arrow" aria-hidden="true" />
                        </Link>
                      )}
                    </h3>

                    <p className="map-rec-card__quip">“{flavor.quip}”</p>
                    <p className="map-rec-card__reason">{describeStationRecommendation(item)}</p>

                    <div className="map-rec-card__meta">
                      {duration && (
                        <span className="map-rec-card__chip">
                          <Clock size={12} aria-hidden="true" />
                          {duration}
                        </span>
                      )}
                      {station.difficulty && (
                        <span className="map-rec-card__chip map-rec-card__chip--cap">
                          {station.difficulty}
                        </span>
                      )}
                      {stationLines.slice(0, 2).map((line) => (
                        <span
                          key={line.id}
                          className="map-rec-card__line-pill"
                          style={{ '--pill-color': line.color }}
                        >
                          <i aria-hidden="true" />
                          {line.title}
                        </span>
                      ))}
                      {stationLines.length > 2 && (
                        <span className="map-rec-card__chip">+{stationLines.length - 2} lines</span>
                      )}
                    </div>
                  </div>

                  <div className="map-rec-card__stub">
                    {recommendedResources.length > 0 ? (
                      <a
                        className="map-resource-preview"
                        href={recommendedResources[0].url}
                        title={recommendedResources[0].title}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <BookOpen size={13} aria-hidden="true" />
                        <span>{recommendedResources[0].title}</span>
                        <span className="sr-only"> (opens in a new tab)</span>
                      </a>
                    ) : (
                      <span className="map-rec-card__stub-note">Open station on map</span>
                    )}

                    {onSelectStation ? (
                      <button
                        type="button"
                        className="map-rec-card__board"
                        aria-label={`Board ${station.title}`}
                        onClick={() => onSelectStation(station.stationId)}
                      >
                        <span>Board</span>
                        <ArrowRight size={14} aria-hidden="true" />
                      </button>
                    ) : (
                      <Link className="map-rec-card__board" to={target} aria-label={`Board ${station.title}`}>
                        <span>Board</span>
                        <ArrowRight size={14} aria-hidden="true" />
                      </Link>
                    )}
                  </div>
                </motion.li>
              );
            })}
          </AnimatePresence>
        </motion.ol>
      )}
    </section>
  );
}
