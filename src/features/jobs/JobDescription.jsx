// Job feeds supply plain text. Keep the source order and never render provider HTML.
const bullet = /^[*•●▪‣–-]\s+(.+)/;
const section = /^(?:about (?:the |our |us|[A-Z])|what (?:we|you)|who (?:we|you)|why (?:join|work)|your (?:role|impact)|(?:key |core |minimum |preferred |required )?(?:responsibilities|requirements|qualifications|benefits|skills|experience|compensation|nice to have|perks|how to apply)\b)/i;

function blocksFor(text) {
  const blocks = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const item = line.match(bullet);
    if (item) {
      if (!blocks.at(-1)?.items) blocks.push({ items: [] });
      blocks.at(-1).items.push(item[1]);
    } else {
      const heading = line.length < 74 && !/[.!;]$/.test(line) &&
        (section.test(line) || line.endsWith(':') || /^#{1,4}\s/.test(line) ||
          (line.split(/\s+/).length > 2 && /^(?:[A-Z][\w’-]*|of|a|the|for|to|and|in|&)(?:\s+(?:[A-Z][\w’-]*|of|a|the|for|to|and|in|&))+$/.test(line)));
      blocks.push({ heading, line });
    }
  }
  return blocks;
}

export function JobDescription({ text }) {
  const blocks = blocksFor(text || '');
  return <div className="job-detail__description">
    {!blocks.length && <p>No description was provided for this listing.</p>}
    {blocks.map(({ items, heading, line }, index) => {
      if (items) return <ul key={index}>{items.map((item, i) => {
        const label = item.match(/^([^:]{2,35}:)\s+(.+)/);
        return <li key={i}>{label ? <><strong>{label[1]}</strong> {label[2]}</> : item}</li>;
      })}</ul>;
      return heading ? <h3 key={index}>{line.replace(/^#{1,4}\s+/, '')}</h3> : <p key={index}>{line}</p>;
    })}
  </div>;
}
