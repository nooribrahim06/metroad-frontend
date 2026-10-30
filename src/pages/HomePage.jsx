import { useState } from 'react';
import { ArrowRight, ArrowUpRight, Check, Compass, Database, GitBranch, Layers } from 'lucide-react';
import { Link } from 'react-router-dom';
import { careerLines } from '../features/career-lines';
import { PageContainer } from '../shared/components';
import './pages.css';

const routeShapes = {
  backend: { path: 'M35 70 H195 L270 145 H400', stations: [[95,70], [195,70], [270,145], [400,145]], labels: ['Git', 'HTTP', 'SQL', 'PostgreSQL'] },
  frontend: { path: 'M35 190 H200 L255 245 H400', stations: [[95,190], [200,190], [310,245], [400,245]], labels: ['HTML', 'CSS', 'JavaScript', 'React'] },
  devops: { path: 'M95 360 L200 255 V70 H395', stations: [[95,360], [200,255], [300,70], [395,70]], labels: ['Linux', 'Docker', 'CI/CD', 'Cloud'] },
  ai: { path: 'M300 360 H440 L540 260 V110', stations: [[350,360], [440,360], [540,260], [540,110]], labels: ['Python', 'Data', 'Models', 'AI / ML'] },
};

function CareerMap({ selected, onSelect }) {
  const career = careerLines.find((line) => line.slug === selected);
  return <div className="career-map" style={{ '--selected-route': career.color }}>
    <div className="career-map__top"><span>THE CAREER NETWORK</span><span>01 — 04</span></div>
    <svg className="career-map__drawing" viewBox="0 0 600 420" aria-hidden="true">
      {careerLines.map((line) => {
        const route = routeShapes[line.slug];
        return <g key={line.slug} style={{ color: line.color, opacity: selected === line.slug ? 1 : 0.28 }}>
          <path d={route.path} fill="none" stroke="currentColor" strokeWidth="5" strokeLinejoin="round" strokeLinecap="round" />
          {route.stations.map(([x,y], index) => <g key={route.labels[index]}>
            <circle cx={x} cy={y} r="7" fill="var(--color-page)" stroke="currentColor" strokeWidth="3" />
            {selected === line.slug && <text x={x} y={y + 26} textAnchor="middle">{route.labels[index]}</text>}
          </g>)}
        </g>;
      })}
    </svg>
    <div className="career-map__detail" aria-live="polite">
      <div><span className="career-map__index">LINE {career.number}</span><h2>{career.name}</h2></div>
      <Link to={'/salaries/' + career.slug}>Explore career <ArrowUpRight size={18} aria-hidden="true" /></Link>
    </div>
    <div className="career-map__legend" aria-label="Choose a career to preview">
      {careerLines.map((line) => <button key={line.slug} type="button" aria-pressed={selected === line.slug} style={{ '--route-color': line.color }} onClick={() => onSelect(line.slug)}>
        <span aria-hidden="true" />{line.name}
      </button>)}
    </div>
    <p className="career-map__caption">Illustrative paths · Explore the career, not a prescribed learning order.</p>
  </div>;
}

export function HomePage() {
  const [selected, setSelected] = useState('backend');
  return <div className="home-page page-enter">
    <PageContainer>
      <section className="home-hero" aria-labelledby="home-heading">
        <div className="home-hero__copy">
          <p className="eyebrow">01 / Find your direction</p>
          <h1 id="home-heading">A clear route<br />to your <em>next<br className="hero-break" /> chapter.</em></h1>
          <p className="home-hero__description">Explore developer careers with a little more context. Find the path that fits your curiosity.</p>
          <div className="home-actions">
            <Link className="button button--primary" to="/salaries/backend">Explore careers <ArrowUpRight size={18} aria-hidden="true" /></Link>
            <Link className="home-text-link" to="/salaries/compare">Compare careers <ArrowRight size={18} aria-hidden="true" /></Link>
          </div>
          <div className="home-note"><Compass size={18} aria-hidden="true" /><p>Four directions. Your next step.</p></div>
        </div>
        <CareerMap selected={selected} onSelect={setSelected} />
      </section>
      <section className="career-directory" aria-labelledby="directory-heading">
        <div className="section-rule"><h2 id="directory-heading" className="eyebrow">Four ways forward</h2><span /></div>
        <div className="career-directory__grid">
          {careerLines.map((line) => <Link key={line.slug} className="career-directory__item" to={'/salaries/' + line.slug} style={{ '--route-color': line.color }}>
            <span className="career-directory__number">{line.number}</span>
            <div><h3>{line.name}</h3><p>{line.description}</p></div>
            <ArrowRight size={18} aria-hidden="true" />
          </Link>)}
        </div>
      </section>
    </PageContainer>
    <section className="home-perspective" aria-labelledby="perspective-heading">
      <PageContainer className="home-perspective__grid">
        <div><p className="eyebrow">Context before conclusions</p><h2 id="perspective-heading">A career is more<br />than <em>a number.</em></h2><p>Understand the people behind the statistics before deciding what they mean for you.</p></div>
        <Link className="home-feature-link" to="/salaries/compare"><Layers aria-hidden="true" size={24} /><span className="eyebrow">Career comparison</span><h3>Different paths.<br />One clearer view.</h3><p>Compare annual compensation, professional experience, and sample sizes together.</p><span className="home-feature-link__action">Compare the four careers <ArrowUpRight size={18} aria-hidden="true" /></span></Link>
        <Link className="home-feature-link" to="/salaries/sources"><Database aria-hidden="true" size={24} /><span className="eyebrow">Sources & methodology</span><h3>Know where<br />the numbers begin.</h3><p>Read the source, understand the scope, and keep the limitations in view.</p><span className="home-feature-link__action">Understand the data <ArrowUpRight size={18} aria-hidden="true" /></span></Link>
      </PageContainer>
    </section>
    <PageContainer><div className="home-principles"><span><Check size={16} aria-hidden="true" /> Clear source context</span><span><GitBranch size={16} aria-hidden="true" /> Four distinct career paths</span><span><Compass size={16} aria-hidden="true" /> Your direction, your decision</span></div></PageContainer>
  </div>;
}
