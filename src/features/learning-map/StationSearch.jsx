import { useRef, useState } from 'react';
import { Search, X } from 'lucide-react';

export function StationSearch({ stations, onSelect }) {
  const [query, setQuery] = useState('');
  const input = useRef(null);
  const results = useRef(null);
  const term = query.trim().toLowerCase();
  const matches = term ? stations.filter(({ name }) => name.toLowerCase().includes(term)) : [];

  function chooseStation(station) {
    input.current.focus();
    setQuery('');
    onSelect(station);
  }

  function submit(event) {
    event.preventDefault();
    const match = matches.find(({ name }) => name.toLowerCase() === term) ?? matches[0];
    if (match) chooseStation(match);
  }

  function handleKeyDown(event) {
    if (event.key === 'Escape' && query) {
      event.stopPropagation();
      input.current.focus();
      setQuery('');
    }

    if ((event.key !== 'ArrowDown' && event.key !== 'ArrowUp') || !results.current) return;
    const options = Array.from(results.current.querySelectorAll('button'));
    const index = options.indexOf(event.target);
    if (event.target !== input.current && index === -1) return;

    event.preventDefault();
    const nextIndex = event.key === 'ArrowDown'
      ? (index + 1) % options.length
      : (Math.max(index, 0) + options.length - 1) % options.length;
    options[nextIndex].focus();
  }

  return (
    <form
      className="learning-map__search"
      role="search"
      onSubmit={submit}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setQuery('');
      }}
      onKeyDown={handleKeyDown}
    >
      <div className="learning-map__search-field">
        <Search size={17} aria-hidden="true" />
        <input
          ref={input}
          type="text"
          aria-label="Search stations"
          placeholder="Search stations…"
          autoComplete="off"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        {query && (
          <button type="button" aria-label="Clear station search" onClick={() => {
            input.current.focus();
            setQuery('');
          }}>
            <X size={16} aria-hidden="true" />
          </button>
        )}
      </div>
      {term && (
        <div className="learning-map__search-results">
          <p className={matches.length ? 'sr-only' : undefined} role="status">
            {matches.length ? `${matches.length} stations found` : 'No stations found.'}
          </p>
          {matches.length > 0 && (
            <ul ref={results} aria-label="Matching stations">
              {matches.map((station) => (
                <li key={station.id}>
                  <button type="button" onClick={() => chooseStation(station)}>{station.name}</button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </form>
  );
}
