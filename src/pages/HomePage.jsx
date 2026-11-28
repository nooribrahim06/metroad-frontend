import { useState } from 'react';
import { ArrowRight, ArrowUpRight, Check, Compass, Database, GitBranch, Layers } from 'lucide-react';
import { Link } from 'react-router-dom';
import { careerLines, getCareerLine } from '../features/career-lines';
import { PageContainer } from '../shared/components';
import { CareerPathFinder } from './CareerPathFinder';
import './pages.css';

const routeShapes = {
  backend: { path: 'M35 70 H195 L270 145 H400', stations: [[95,70], [195,70], [270,145], [400,145]], labels: ['Git', 'HTTP', 'SQL', 'PostgreSQL'] },
  frontend: { path: 'M35 190 H200 L255 245 H400', stations: [[95,190], [200,190], [310,245], [400,245]], labels: ['HTML', 'CSS', 'JavaScript', 'React'] },
  devops: { path: 'M95 360 L200 255 V70 H395', stations: [[95,360], [200,255], [300,70], [395,70]], labels: ['Linux', 'Docker', 'CI/CD', 'Cloud'] },
  ai: { path: 'M300 360 H440 L540 260 V110', stations: [[350,360], [440,360], [540,260], [540,110]], labels: ['Python', 'Data', 'Models', 'AI / ML'] },
};

function CareerMap({ career, onSelect }) {
  return <div className="career-map" style={{ '--selected-route': career.color }}>
    <div className="career-map__top">The career network</div>
    <svg className="career-map__drawing" viewBox="0 0 600 420" aria-hidden="true">
      {careerLines.map((line) => {
        const route = routeShapes[line.slug];
        const active = career.slug === line.slug;
        return <g key={line.slug} className="career-map__route" data-active={active} style={{ color: line.color }}>
          <path className="career-map__track" d={route.path} />
          {active && <path className="career-map__trace" d={route.path} pathLength="1" />}
          {route.stations.map(([x,y], index) => <g key={route.labels[index]}>
            <circle cx={x} cy={y} r="7" fill="var(--color-page)" stroke="currentColor" strokeWidth="3" />
            {active && <text x={x} y={y + 26} textAnchor="middle">{route.labels[index]}</text>}
          </g>)}
        </g>;
      })}
    </svg>
    <div className="career-map__detail" aria-live="polite">
      <div className="career-map__name" key={career.slug}><span className="career-map__index">LINE {career.number}</span><h2>{career.name}</h2></div>
      <Link to={'/salaries/' + career.slug}>Explore career <ArrowUpRight size={18} aria-hidden="true" /></Link>
    </div>
    <div className="career-map__legend" aria-label="Choose a career to preview">
      {careerLines.map((line) => <button key={line.slug} type="button" aria-pressed={career.slug === line.slug} style={{ '--route-color': line.color }} onClick={() => onSelect(line.slug)}>
        <span aria-hidden="true" />{line.name}
      </button>)}
    </div>
    <p className="career-map__caption">Illustrative paths · Explore the career, not a prescribed learning order.</p>
  </div>;
}

export function HomePage() {
  const [selected, setSelected] = useState('backend');
  const career = getCareerLine(selected);
  return <div className="home-page">
    <PageContainer>
      <section className="home-hero" aria-labelledby="home-heading">
        <div className="home-hero__copy intro-reveal">
          <p className="eyebrow">Developer career paths</p>
          <h1 id="home-heading">
            <span className="intro-reveal__line">A clear route</span><br />
            <span className="intro-reveal__line">to your <em>next</em></span><br className="hero-break" />{' '}
            <em className="intro-reveal__line">chapter.</em>
          </h1>
          <p className="home-hero__description">Explore developer careers with a little more context. Find the path that fits your curiosity.</p>
          <div className="home-actions">
            <a className="button button--primary" href="#path-finder">Find your path <ArrowRight size={18} aria-hidden="true" /></a>
            <Link className="home-text-link" to="/salaries/compare">Compare careers <ArrowRight size={18} aria-hidden="true" /></Link>
          </div>
          <div className="home-note"><Compass size={18} aria-hidden="true" /><p>Four directions. Your next step.</p></div>
        </div>
        <CareerMap career={career} onSelect={setSelected} />
      </section>
      <CareerPathFinder career={career} onSelect={setSelected} />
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
