const labelGap = 3;
const ringMargin = 6;
const dotGap = ringMargin + labelGap;

function overlaps(first, second) {
  return first.left < second.right + labelGap && first.right + labelGap > second.left
    && first.top < second.bottom + labelGap && first.bottom + labelGap > second.top;
}

function overlapArea(first, second) {
  const x = Math.max(0, Math.min(first.right, second.right) - Math.max(first.left, second.left));
  const y = Math.max(0, Math.min(first.bottom, second.bottom) - Math.max(first.top, second.top));
  return x * y;
}

function buildCandidates({ dot, labelAbove }, width, height, bounds, lineHeight) {
  const x = dot.left + dot.width / 2;
  const y = dot.top + dot.height / 2;
  const above = dot.top - dotGap - height;
  const below = dot.bottom + dotGap;
  const rows = labelAbove ? [above, below] : [below, above];
  const staggerStep = Math.max(lineHeight * 1.6, height * 0.75) + labelGap;
  const staggerRows = labelAbove
    ? [above - staggerStep, below + staggerStep]
    : [below + staggerStep, above - staggerStep];
  const centeredLeft = x - width / 2;
  const clampLeft = (left) => Math.max(bounds.left + labelGap, Math.min(bounds.right - width - labelGap, left));
  const columns = [0, -1 / 3, 1 / 3, -1 / 2, 1 / 2].map((offset) => clampLeft(centeredLeft + offset * width));

  const positions = [
    ...columns.flatMap((left) => rows.map((top) => ({ left, top }))),
    { left: dot.right + dotGap, top: y - height / 2 },
    { left: dot.left - width - dotGap, top: y - height / 2 },
    ...columns.slice(0, 3).flatMap((left) => staggerRows.map((top) => ({ left, top }))),
  ];

  return positions
    .map(({ left, top }) => ({ left, top, right: left + width, bottom: top + height }))
    .filter((box) => box.left >= bounds.left + labelGap && box.right <= bounds.right - labelGap
      && box.top >= bounds.top + labelGap && box.bottom <= bounds.bottom - labelGap);
}

function findPosition(station, width, height, bounds, dotFootprints, occupied, lineHeight) {
  const candidates = buildCandidates(station, width, height, bounds, lineHeight);
  const clean = candidates.find((box) => occupied.every((existing) => !overlaps(box, existing)));
  if (clean) return clean;

  // Never hide a station name; fall back to the least-overlapping slot clear of station dots.
  const dotSafe = candidates.filter((box) => dotFootprints.every((dot) => !overlaps(box, dot)));
  const pool = dotSafe.length ? dotSafe : candidates;
  if (!pool.length) {
    const x = station.dot.left + station.dot.width / 2;
    const left = Math.max(bounds.left + labelGap, Math.min(bounds.right - width - labelGap, x - width / 2));
    const top = station.labelAbove ? station.dot.top - dotGap - height : station.dot.bottom + dotGap;
    return { left, top, right: left + width, bottom: top + height };
  }

  let best = pool[0];
  let bestScore = Infinity;
  for (const box of pool) {
    const score = occupied.reduce((sum, existing) => sum + overlapArea(box, existing), 0);
    if (score < bestScore) {
      bestScore = score;
      best = box;
    }
  }
  return best;
}

export function positionMetroLabels(canvas) {
  const labels = [...canvas.querySelectorAll('.learning-map__map-label')];
  if (!labels.length || !canvas.clientWidth) return;

  for (const label of labels) {
    label.style.width = '';
    label.style.removeProperty('--map-label-lines');
    label.removeAttribute('data-label-hidden');
  }

  const bounds = canvas.getBoundingClientRect();
  const lineHeight = parseFloat(getComputedStyle(labels[0]).lineHeight) || 12;
  const stations = labels.map((label) => {
    const station = label.parentElement;
    const dot = station.querySelector('.learning-map__station-dot').getBoundingClientRect();
    const { width, height } = label.getBoundingClientRect();
    return {
      label,
      dot,
      width,
      height,
      labelAbove: station.dataset.labelAbove === 'true',
      priority: Number(station.getAttribute('aria-pressed') === 'true') * 2 + Number(station.dataset.muted !== 'true'),
    };
  });

  const dotFootprints = stations.map(({ dot }) => ({
    left: dot.left - ringMargin,
    top: dot.top - ringMargin,
    right: dot.right + ringMargin,
    bottom: dot.bottom + ringMargin,
  }));
  const occupied = [...dotFootprints];
  stations.sort((a, b) => b.priority - a.priority || b.height - a.height || b.width - a.width);

  for (const station of stations) {
    const { label, dot, width, height } = station;
    const box = findPosition(station, width, height, bounds, dotFootprints, occupied, lineHeight);
    occupied.push(box);
    label.style.translate = `${box.left - dot.left - dot.width / 2}px ${box.top - dot.top - dot.height / 2}px`;
  }
}
