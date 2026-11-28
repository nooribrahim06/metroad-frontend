import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, ArrowUpRight, ChartNoAxesColumn, Map } from 'lucide-react';
import { Link } from 'react-router-dom';
import { careerLines } from '../features/career-lines';

export function CareerPathFinder({ career, onSelect }) {
  const [hasChosen, setHasChosen] = useState(false);
  const stepHeading = useRef(null);
  const focusStep = useRef(false);

  useEffect(() => {
    if (focusStep.current) {
      stepHeading.current?.focus();
      focusStep.current = false;
    }
  }, [hasChosen]);

  function changeStep(next) {
    focusStep.current = true;
    setHasChosen(next);
  }

  return (
    <section id="path-finder" className="path-finder" aria-labelledby="path-finder-title" tabIndex={-1}>
      <div className="path-finder__intro">
        <h2 id="path-finder-title">Find your path</h2>
        <p>Pick the kind of work that interests you. Then see what to learn or explore the career data.</p>
        <ol className="path-finder__steps" aria-label="Progress">
          <li aria-current={!hasChosen ? 'step' : undefined}>Choose a career</li>
          <li aria-current={hasChosen ? 'step' : undefined}>Pick a next step</li>
        </ol>
      </div>
      <div className="path-finder__panel">
        <div key={hasChosen ? 'next' : 'choose'} className="path-finder__content">
          <h3 ref={stepHeading} tabIndex={-1}>
            {hasChosen ? `Explore ${career.name}` : 'What would you like to work on?'}
          </h3>
          {hasChosen ? (
            <>
              <p className="path-finder__focus" style={{ '--route-color': career.color }}>{career.focus}</p>
              <div className="path-finder__options" style={{ '--route-color': career.color }}>
                <Link className="path-finder__option" to={`/learning-map?path=${career.learningLineSlug}`}>
                  <Map size={21} aria-hidden="true" />
                  <span><strong>Explore the learning map</strong><small>Browse skills and learning resources for this path.</small></span>
                  <ArrowUpRight size={18} className="path-finder__arrow" aria-hidden="true" />
                </Link>
                <Link className="path-finder__option" to={`/salaries/${career.slug}`}>
                  <ChartNoAxesColumn size={21} aria-hidden="true" />
                  <span><strong>View career insights</strong><small>Explore compensation, experience, and sample sizes.</small></span>
                  <ArrowUpRight size={18} className="path-finder__arrow" aria-hidden="true" />
                </Link>
              </div>
              <button className="button button--ghost path-finder__back" type="button" onClick={() => changeStep(false)}>
                <ArrowLeft size={17} aria-hidden="true" /> Change career
              </button>
            </>
          ) : (
            <div className="path-finder__options">
              {careerLines.map((line) => (
                <button key={line.slug} type="button" className="path-finder__option" style={{ '--route-color': line.color }}
                  onClick={() => { onSelect(line.slug); changeStep(true); }}>
                  <span className="path-finder__station" aria-hidden="true" />
                  <span><strong>{line.name}</strong><small>{line.description}</small></span>
                  <ArrowRight size={18} className="path-finder__arrow" aria-hidden="true" />
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
