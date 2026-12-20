import { useEffect } from 'react';
import { ArrowRight, BarChart3, Globe2, Info, Users } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { Badge, EmptyState, PageContainer, StatCard } from '../../shared/components';
import { getCareerLine } from '../career-lines';
import { usePico } from '../pico';
import { formatNumber, formatSalary, observationLabel, visibleSalary } from './format';
import { useSalaryInsights } from './hooks';
import { CareerLineLinks, DatasetNotice, SalaryFilters, SalaryRequestState, ScopeLine, SourceNote } from './components/SalaryPrimitives';
import './salaries.css';

export function CareerInsights({ careerSlug }) {
  const career = getCareerLine(careerSlug);
  const query = useSalaryInsights(career?.slug);
  const navigate = useNavigate();
  const { setActiveCareer, react } = usePico();
  const observation = query.data?.observations.find((row) => row.careerSlug === career?.slug);

  useEffect(() => {
    setActiveCareer(career?.slug ?? null);
  }, [career?.slug, setActiveCareer]);

  useEffect(() => {
    if (!career || !observation) return;
    if (observation.status !== 'AVAILABLE') {
      react({
        state: 'thinking',
        careerSlug: career.slug,
        title: 'Cohort withheld for accuracy',
        message: observation.reason || 'Sample size is too small to publish reliable percentiles for this year.',
        openBubble: false,
        durationMs: 5000,
      });
    }
  }, [career, observation, react]);

  if (!career) return <PageContainer className="salary-page"><EmptyState title="Career path not found" explanation="Choose one of the four DevAtlas career paths." action={<Link className="button button--primary" to="/salaries/backend">Explore Backend</Link>} /></PageContainer>;
  const available = observation?.status === 'AVAILABLE';
  const salaryRangeAvailable = available && observation.p25 !== null && observation.p75 !== null;
  const status = observationLabel(observation);

  return <PageContainer className="salary-page">
    <header className="salary-header" style={{ '--route-color': career.color }}>
      <div className="intro-reveal" key={career.slug}>
        <p className="salary-eyebrow"><span /> CAREER INSIGHTS / LINE {career.number}</p>
        <h1><span className="intro-reveal__line">{career.name},</span><br /><em className="intro-reveal__line">in perspective.</em></h1>
        <p className="salary-intro">{career.description} Explore the compensation and experience behind this career path.</p>
      </div>
      <aside className="salary-route-card" aria-label={`${career.name} career overview`}>
        <span className="salary-route-card__number">{career.number}</span>
        <div><span className="salary-eyebrow">YOUR CAREER LINE</span><strong>{career.role}</strong><p>{career.focus}</p></div>
      </aside>
    </header>
    <SalaryFilters query={query} careerSlug={career.slug} onCareerChange={(slug) => navigate(`/salaries/${slug}${query.search}`)} />
    <SalaryRequestState query={query}>
      {query.data && <>
        <DatasetNotice data={query.data} />
        <section className="salary-observations" aria-labelledby="snapshot-title">
          <div className="salary-section-heading"><h2 id="snapshot-title">The career snapshot</h2><ScopeLine data={query.data} /></div>
          <div className="salary-stat-grid">
            <StatCard className="salary-stat-primary" label="Median annual compensation" value={available ? formatSalary(visibleSalary(observation)) : status}
              unit={available && visibleSalary(observation) !== null ? 'USD / year' : undefined}
              supportingText={available ? `${formatNumber(observation.salaryRespondentCount)} respondents in this salary group` : observation?.reason ?? 'No published observation is available for this group.'}
              status={<Badge tone={available ? 'success' : status === 'Insufficient data' ? 'warning' : 'neutral'}>{status}</Badge>} />
            <StatCard label="Middle 50% salary range" value={salaryRangeAvailable
              ? `${formatSalary(observation.p25)} – ${formatSalary(observation.p75)}` : 'Unavailable'}
              unit={salaryRangeAvailable ? 'USD / year' : undefined} icon={BarChart3}
              supportingText={salaryRangeAvailable ? 'Annual compensation between the 25th and 75th percentiles.' : observation?.reason ?? 'Percentile range is unavailable for this selection.'} />
            <StatCard label="Respondents in analysis" value={formatNumber(observation?.respondentCount)} icon={Users}
              supportingText="Sample size describes this group, not the entire developer population." />
          </div>
          <SourceNote data={query.data} />
        </section>
        <section className="salary-reading-notes" aria-label="Understanding this snapshot">
          <div><Globe2 size={20} aria-hidden="true" /><h3>Keep the context in view.</h3><p>{query.data.geographyLabel === 'Global' ? 'Global figures combine respondents across countries. They do not describe local or junior salaries.' : 'This view describes the selected geography and respondent group only.'}</p></div>
          <div><Info size={20} aria-hidden="true" /><h3>A median is a midpoint.</h3><p>Half the reported compensation values lie on each side of the median. It is not a personal salary estimate.</p></div>
          <Link className="salary-context-link" to={`/salaries/compare?left=${career.learningLineSlug}`}><span>See the wider picture<strong>Compare two careers</strong></span><ArrowRight size={22} aria-hidden="true" /></Link>
        </section>
      </>}
    </SalaryRequestState>
    <section className="salary-other-lines"><p className="salary-eyebrow">FOUR WAYS FORWARD</p><CareerLineLinks selectedSlug={career.slug} search={query.search} /></section>
  </PageContainer>;
}
