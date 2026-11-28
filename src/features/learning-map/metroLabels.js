const labelGap = 2;

function overlaps(first, second) {
  return first.left < second.right + labelGap && first.right + labelGap > second.left
    && first.top < second.bottom + labelGap && first.bottom + labelGap > second.top;
}

function findPosition({ dot, labelAbove }, width, height, bounds, occupied) {
  const x = dot.left + dot.width / 2;
  const y = dot.top + dot.height / 2;
  const above = dot.top - labelGap - height;
  const below = dot.bottom + labelGap;
  const rows = labelAbove ? [above, below] : [below, above];
  const centeredLeft = x - width / 2;
  const columns = [0, -1 / 3, 1 / 3, -1 / 2, 1 / 2].map((offset) =>
    Math.max(bounds.left + labelGap, Math.min(bounds.right - width - labelGap, centeredLeft + offset * width)));
  const positions = [
    ...columns.flatMap((left) => rows.map((top) => ({ left, top }))),
    { left: dot.right + labelGap, top: y - height / 2 },
    { left: dot.left - width - labelGap, top: y - height / 2 },
    ...columns.slice(0, 3).flatMap((left) => [
      { left, top: above - height / 2 },
      { left, top: below + height / 2 },
    ]),
  ];

  return positions
    .map(({ left, top }) => ({ left, top, right: left + width, bottom: top + height }))
    .find((box) => box.left >= bounds.left + labelGap && box.right <= bounds.right - labelGap
      && box.top >= bounds.top + labelGap && box.bottom <= bounds.bottom - labelGap
      && occupied.every((existing) => !overlaps(box, existing)));
}

export function positionMetroLabels(canvas) {
  const labels = [...canvas.querySelectorAll('.learning-map__map-label')];
  if (!labels.length || !canvas.clientWidth) return;

  // Measure the regular label sizes together before applying narrower alternatives.
  for (const label of labels) {
    label.style.width = '';
    label.style.removeProperty('--map-label-lines');
  }

  const bounds = canvas.getBoundingClientRect();
  const lineHeight = parseFloat(getComputedStyle(labels[0]).lineHeight);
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

  const occupied = stations.map(({ dot }) => dot);
  stations.sort((a, b) => b.priority - a.priority || b.height - a.height || b.width - a.width);

  for (const station of stations) {
    const { label, dot, width, height } = station;
    const sizes = [
      { width, height },
      { width: Math.min(width, lineHeight * 4.5), height: lineHeight * 2, lines: 2 },
      { width: Math.min(width, lineHeight * 4.5), height: lineHeight, lines: 1 },
      { width: Math.min(width, lineHeight * 2.8), height: lineHeight, lines: 1 },
    ];

    let placement;
    for (const size of sizes) {
      const box = findPosition(station, size.width, size.height, bounds, occupied);
      if (box) {
        placement = { box, size };
        break;
      }
    }

    label.toggleAttribute('data-label-hidden', !placement);
    if (!placement) continue;

    const { box, size } = placement;
    occupied.push(box);
    if (size.lines) {
      label.style.width = `${size.width}px`;
      label.style.setProperty('--map-label-lines', size.lines);
    }
    label.style.translate = `${box.left - dot.left - dot.width / 2}px ${box.top - dot.top - dot.height / 2}px`;
  }
}
