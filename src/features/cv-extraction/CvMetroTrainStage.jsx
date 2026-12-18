import { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { FileText, Upload, X } from 'lucide-react';

const PICO_DRIVING_CAB = '/assets/pico_character_states/pico_driving_cab.jpg';
const PICO_CONDUCTOR_VICTORY = '/assets/pico_character_states/07_victory/SQUARE_WEBP/07_victory_square_256x256.webp';
const PICO_CONDUCTOR_OOPS = '/assets/pico_character_states/08_disappointed/SQUARE_WEBP/08_disappointed_square_256x256.webp';

function formatFileSize(bytes) {
  if (!Number.isFinite(bytes)) return '';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function BogieWheels({ spinning }) {
  return (
    <svg className="cv-bogie" viewBox="0 0 84 22" aria-hidden="true">
      {/* Undercarriage bogie frame */}
      <rect x="6" y="3" width="72" height="7" rx="3.5" fill="#2a151e" />
      <rect x="26" y="1" width="32" height="5" rx="2.5" fill="#472333" />
      <line x1="18" y1="10" x2="66" y2="10" stroke="#7d4a5d" strokeWidth="1.5" strokeLinecap="round" />
      {/* Left spoked wheel */}
      <g className={`cv-wheel-svg${spinning ? ' is-spinning' : ''}`} style={{ transformOrigin: '20px 12px' }}>
        <circle cx="20" cy="12" r="8.5" fill="#241019" stroke="#d4a584" strokeWidth="1.6" />
        <circle cx="20" cy="12" r="5.2" fill="#4e2435" />
        <line x1="20" y1="5.5" x2="20" y2="18.5" stroke="#f0d5c4" strokeWidth="1.2" />
        <line x1="13.5" y1="12" x2="26.5" y2="12" stroke="#f0d5c4" strokeWidth="1.2" />
        <circle cx="20" cy="12" r="2.2" fill="#ffe6d4" />
      </g>
      {/* Right spoked wheel */}
      <g className={`cv-wheel-svg${spinning ? ' is-spinning' : ''}`} style={{ transformOrigin: '64px 12px' }}>
        <circle cx="64" cy="12" r="8.5" fill="#241019" stroke="#d4a584" strokeWidth="1.6" />
        <circle cx="64" cy="12" r="5.2" fill="#4e2435" />
        <line x1="64" y1="5.5" x2="64" y2="18.5" stroke="#f0d5c4" strokeWidth="1.2" />
        <line x1="57.5" y1="12" x2="70.5" y2="12" stroke="#f0d5c4" strokeWidth="1.2" />
        <circle cx="64" cy="12" r="2.2" fill="#ffe6d4" />
      </g>
    </svg>
  );
}

function BulletLocomotiveSvg({ picoSprite, lit, spinning }) {
  return (
    <div className="cv-loco-wrap">
      {/* Overhead Pantograph cleanly seated on locomotive roof */}
      <svg className="cv-pantograph" viewBox="0 0 56 22" aria-hidden="true">
        <rect x="14" y="19" width="28" height="3" rx="1.5" fill="#4e2334" />
        <path d="M18 19 L28 10 L21 3 L37 3 L30 10 L38 19" fill="none" stroke="#6c394c" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        <line x1="14" y1="2.5" x2="42" y2="2.5" stroke="#d4a584" strokeWidth="2.4" strokeLinecap="round" />
        {spinning && (
          <g className="cv-panto-spark">
            <circle cx="28" cy="2.5" r="3.5" fill="#ffe599" />
            <path d="M28 -2 L28 7 M23 2.5 L33 2.5" stroke="#fff7d6" strokeWidth="1.5" strokeLinecap="round" />
          </g>
        )}
      </svg>

      {/* Aerodynamic Bullet-Nose Locomotive SVG with Pico in the Front Driver Cockpit */}
      <svg className="cv-loco-svg" viewBox="0 0 232 82" aria-hidden="true">
        <defs>
          <linearGradient id="cvLocoBody" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#351120" />
            <stop offset="50%" stopColor="#5e1934" />
            <stop offset="100%" stopColor="#8a1d42" />
          </linearGradient>
          <linearGradient id="cvLocoRoof" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#c89270" />
            <stop offset="50%" stopColor="#f7e2d0" />
            <stop offset="100%" stopColor="#c48a66" />
          </linearGradient>
          <linearGradient id="cvCabGlass" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#2c1522" />
            <stop offset="55%" stopColor="#1b0c15" />
            <stop offset="100%" stopColor="#3a1b2b" />
          </linearGradient>
          <linearGradient id="cvHeadlightBeam" x1="0%" y1="50%" x2="100%" y2="50%">
            <stop offset="0%" stopColor="rgba(255, 232, 168, 0.78)" />
            <stop offset="100%" stopColor="rgba(255, 232, 168, 0)" />
          </linearGradient>
          <clipPath id="cvDriverWindowClip">
            <path d="M116,13 L156,13 Q180,13 200,32 L209,44 Q211,48 205,48 L116,48 Q111,48 111,43 L111,18 Q111,13 116,13 Z" />
          </clipPath>
        </defs>

        {/* Volumetric Headlight Beam */}
        {lit && (
          <polygon points="214,56 232,36 232,76" fill="url(#cvHeadlightBeam)" className="cv-loco-beam" />
        )}

        {/* Streamlined Bullet Chassis */}
        <path
          d="M4,15 Q4,7 14,7 L154,7 Q182,7 202,26 L219,48 Q225,56 221,65 Q217,72 204,72 L10,72 Q4,72 4,65 Z"
          fill="url(#cvLocoBody)"
          stroke="rgba(255, 224, 234, 0.28)"
          strokeWidth="1.2"
        />

        {/* Roof Champagne Trim */}
        <path
          d="M10,7 L154,7 Q176,7 192,19 L183,19 Q170,11 152,11 L10,11 Z"
          fill="url(#cvLocoRoof)"
        />

        {/* Sleek Gold Speed Livery Stripe */}
        <path
          d="M4,54 L214,54 Q218,54 219,58 L4,58 Z"
          fill="url(#cvLocoRoof)"
          opacity="0.94"
        />

        {/* Lower Metallic Skirt */}
        <path
          d="M6,64 L216,64 Q213,72 202,72 L10,72 Q6,72 6,64 Z"
          fill="#200c15"
        />

        {/* Nose Cowcatcher Accent */}
        <path
          d="M202,64 L218,64 L212,72 L198,72 Z"
          fill="#c48a66"
          opacity="0.78"
        />

        {/* Rear Engine Louvers & DevAtlas Monogram */}
        <g opacity="0.54">
          <rect x="16" y="18" width="44" height="3.2" rx="1.6" fill="#f5dcc7" />
          <rect x="16" y="24.5" width="35" height="2.4" rx="1.2" fill="#f5dcc7" />
          <rect x="16" y="30.5" width="26" height="2.4" rx="1.2" fill="#f5dcc7" />
          <rect x="66" y="18" width="34" height="15" rx="4" fill="#230d17" stroke="rgba(255, 226, 212, 0.26)" strokeWidth="1" />
          <line x1="72" y1="23" x2="94" y2="23" stroke="#d4a584" strokeWidth="1.4" strokeLinecap="round" />
          <line x1="72" y1="28" x2="88" y2="28" stroke="#d4a584" strokeWidth="1.4" strokeLinecap="round" />
        </g>

        <text x="16" y="46.5" fill="#ffe9d6" fontSize="8.8" fontWeight="800" letterSpacing="1.6" fontFamily="var(--font-mono)">
          DEVATLAS
        </text>
        <text x="72" y="46.5" fill="rgba(255, 224, 234, 0.72)" fontSize="6" fontWeight="700" letterSpacing="1" fontFamily="var(--font-mono)">
          EXPRESS
        </text>

        {/* Front Panoramic Driver Cockpit Window */}
        <path
          d="M116,13 L156,13 Q180,13 200,32 L209,44 Q211,48 205,48 L116,48 Q111,48 111,43 L111,18 Q111,13 116,13 Z"
          fill="#220e17"
          stroke="rgba(255, 228, 212, 0.5)"
          strokeWidth="1.4"
        />

        {/* Nano Banana Pico Driving Artwork — full cap, face, throttle & gauges cleanly visible */}
        <g clipPath="url(#cvDriverWindowClip)">
          <image
            href={picoSprite}
            x="116"
            y="11"
            width="86"
            height="39"
            preserveAspectRatio="xMidYMid meet"
          />
          {/* Subtle curved windshield glass reflection */}
          <path d="M174,13 L187,13 L169,48 L161,48 Z" fill="rgba(255, 248, 242, 0.12)" />
        </g>

        {/* Glowing LED Headlight */}
        <ellipse
          cx="214"
          cy="56"
          rx="4.2"
          ry="5.5"
          fill={lit ? '#fff2be' : '#d6b48c'}
          className={lit ? 'cv-headlight-glow' : ''}
        />
      </svg>

      {/* Steam / Energy Puffs */}
      <div className="cv-engine__steam" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>

      {/* Articulated Bogies tucked cleanly under chassis */}
      <div className="cv-loco-bogies">
        <BogieWheels spinning={spinning} />
        <BogieWheels spinning={spinning} />
      </div>
    </div>
  );
}

/**
 * Studio-grade Interactive DevAtlas CV Express Stage.
 * - Stage 1 ('boarding' / 'boarded'): Train parked at ST-01 Boarding Platform; cargo glass doors slide open for CV drop.
 * - Stage 2 ('departing' / 'scanning'): Train accelerates smoothly into ST-02 Extraction Tunnel with scanner beam, spinning bogies, pantograph sparks & collectible signals.
 * - Stage 3 ('arrived'): Train docks at ST-03 Review Terminal with doors unlocked and extracted fields ready below.
 */
export function CvMetroTrainStage({
  stage = 'boarding',
  selectedFile = null,
  fileError = '',
  uploadInFlight = false,
  interactive = false,
  onFileSelect,
  onFileChange,
  onClearFile,
}) {
  const reducedMotion = useReducedMotion();
  const [dragging, setDragging] = useState(false);

  const isMoving = stage === 'departing' || stage === 'scanning' || stage === 'entering-station';
  const isBoarded = Boolean(selectedFile) || isMoving || stage === 'arrived';
  const doorsOpen = interactive && !selectedFile && !isMoving;
  const trackPositionClass = stage === 'entering-station'
    ? 'is-entering-station'
    : stage === 'arrived'
      ? 'is-arrived'
      : isMoving
        ? 'is-scanning'
        : isBoarded
          ? 'is-boarded'
          : 'is-boarding';

  const picoSprite = stage === 'stalled'
    ? PICO_CONDUCTOR_OOPS
    : stage === 'arrived'
      ? PICO_CONDUCTOR_VICTORY
      : PICO_DRIVING_CAB;

  const trainOffsetX = stage === 'entering-station'
    ? '112%'
    : stage === 'scanning'
      ? '36%'
      : stage === 'departing'
        ? '18%'
        : '0%';

  function handleDragOver(event) {
    event.preventDefault();
    if (interactive && !uploadInFlight) setDragging(true);
  }

  function handleDragLeave(event) {
    event.preventDefault();
    if (!event.currentTarget.contains(event.relatedTarget)) setDragging(false);
  }

  function handleDrop(event) {
    event.preventDefault();
    setDragging(false);
    if (!interactive || uploadInFlight) return;
    const dropped = event.dataTransfer?.files?.[0] ?? null;
    if (dropped) onFileSelect?.(dropped);
  }

  return (
    <div
      className={`cv-metro-stage ${trackPositionClass}${dragging ? ' is-dragging' : ''}${fileError ? ' has-error' : ''}`}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {/* Scenic Sunlit Metro Arena */}
      <div className="cv-metro-arena">
        {/* Subtle Architectural Station Arches (Parallax Skyline) */}
        <div className="cv-metro-skyline" aria-hidden="true">
          <div className="cv-metro-skyline__arches" />
        </div>

        {/* Overhead Electric Catenary Wire */}
        <div className="cv-catenary" aria-hidden="true">
          <span className="cv-catenary__wire" />
        </div>

        {/* Right-side Destination Station Portal */}
        <div className={`cv-station-portal${stage === 'entering-station' ? ' is-welcoming' : ''}`} aria-hidden="true">
          <span className="cv-station-portal__arch" />
          <span className="cv-station-portal__sign">REVIEW</span>
        </div>

        {/* Spring-Animated DevAtlas Express Train Rig */}
        <motion.div
          className="cv-train-rig"
          animate={reducedMotion ? undefined : {
            x: trainOffsetX,
            opacity: stage === 'entering-station' ? 0 : 1,
          }}
          transition={stage === 'entering-station'
            ? { duration: 0.78, ease: [0.32, 0, 0.2, 1] }
            : { type: 'spring', stiffness: 58, damping: 16, mass: 1.05 }}
        >
          <div className="cv-train">
            {/* Rear Glass-Walled CV Cargo Carriage */}
            <div className={`cv-carriage${isBoarded ? ' has-cargo' : ''}${doorsOpen || dragging ? ' doors-open' : ''}`}>
              <div className="cv-carriage__roof" aria-hidden="true">
                <span className="cv-carriage__roof-vent" />
                <span className="cv-carriage__roof-vent" />
              </div>

              <div className="cv-carriage__body">
                {/* Sliding Glass Doors Overlay */}
                <span className="cv-carriage__door cv-carriage__door--left" aria-hidden="true" />
                <span className="cv-carriage__door cv-carriage__door--right" aria-hidden="true" />

                {interactive ? (
                  <label
                    htmlFor="cv-file-input"
                    className={`cv-cargo-bay${uploadInFlight ? ' is-disabled' : ''}`}
                  >
                    <span className="cv-visually-hidden">CV file (PDF, DOC or DOCX up to 10 MB)</span>
                    <input
                      id="cv-file-input"
                      className="cv-visually-hidden"
                      type="file"
                      title=""
                      accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                      onChange={onFileChange}
                      disabled={uploadInFlight}
                      aria-describedby="cv-upload-hint"
                    />
                    {selectedFile ? (
                      <span className="cv-cargo-loaded">
                        <span className="cv-cargo-loaded__doc-badge" aria-hidden="true">
                          <FileText size={16} />
                        </span>
                        <strong title={selectedFile.name}>{selectedFile.name}</strong>
                        <small id="cv-upload-hint">{formatFileSize(selectedFile.size)} · Boarded ✓</small>
                      </span>
                    ) : (
                      <span className="cv-cargo-empty">
                        <span className="cv-cargo-empty__icon" aria-hidden="true">
                          <Upload size={16} />
                        </span>
                        <strong>Drop CV</strong>
                        <span id="cv-upload-hint">PDF · DOC · DOCX</span>
                      </span>
                    )}
                  </label>
                ) : (
                  <div className="cv-cargo-bay cv-cargo-bay--readonly">
                    <span className="cv-cargo-loaded">
                      <span className="cv-cargo-loaded__doc-badge" aria-hidden="true">
                        <FileText size={16} />
                      </span>
                      <strong>{selectedFile?.name || 'CV Package'}</strong>
                      <small>
                        {stage === 'arrived'
                          ? 'Delivered ✓'
                          : isMoving
                            ? 'Scanning…'
                            : 'Ready'}
                      </small>
                    </span>
                  </div>
                )}

                {interactive && selectedFile && !uploadInFlight && (
                  <button
                    type="button"
                    className="cv-cargo-eject"
                    aria-label={`Remove ${selectedFile.name}`}
                    onClick={onClearFile}
                    title="Unload CV from train"
                  >
                    <X size={13} aria-hidden="true" />
                  </button>
                )}
              </div>

              <div className="cv-carriage__livery" aria-hidden="true" />
              <div className="cv-carriage__skirt" aria-hidden="true" />

              <div className="cv-carriage-bogies">
                <BogieWheels spinning={isMoving} />
              </div>
            </div>

            {/* Accordion Gangway Connector */}
            <div className="cv-gangway" aria-hidden="true">
              <span />
              <span />
              <span />
            </div>

            {/* Front Aerodynamic DevAtlas Bullet Locomotive */}
            <BulletLocomotiveSvg
              picoSprite={picoSprite}
              lit={isBoarded}
              spinning={isMoving}
            />
          </div>
        </motion.div>

        {/* Elevated Architectural 3-Layer Metro Track */}
        <div className="cv-track" aria-hidden="true">
          <div className="cv-track__rail-top" />
          <div className="cv-track__sleepers" />
          <div className="cv-track__ballast" />
        </div>
      </div>
    </div>
  );
}
