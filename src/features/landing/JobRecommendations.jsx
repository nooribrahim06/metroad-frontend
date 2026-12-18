import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { ArrowUpRight, BriefcaseBusiness, X, Check, ExternalLink } from 'lucide-react';
import { useAuthSession } from '../../shared/auth/useAuthSession';
import { getJobRecommendations, jobRecommendationsEnabled, safeApplicationUrl } from './jobRecommendationsApi';
import { getCareerLine, careerLines } from '../career-lines';
import { SavedJobButton } from '../jobs/SavedJobButton';
import { useSavedJobStatuses } from '../jobs/savedJobsHooks';

function PathLink({ slug }) {
  const career = getCareerLine(slug) || careerLines.find(line => line.learningLineSlug === slug);
  return career ? <Link className="landing-text-link" to={`/learning-map?${new URLSearchParams({ path: career.learningLineSlug })}`}>Explore the {career.name} path <ArrowUpRight size={16} /></Link> : null;
}

function RecommendationDetails({ item, onClose, opener }) {
  const dialog = useRef(null);
  const close = useRef(null);
  useEffect(() => {
    const node = dialog.current;
    if (node.showModal) node.showModal();
    else node.setAttribute('open', '');
    close.current?.focus();
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const trigger = opener.current;
    return () => { document.body.style.overflow = previous; trigger?.focus(); };
  }, [opener]);
  return <dialog ref={dialog} className="job-detail-dialog" aria-labelledby="job-detail-title" onCancel={event => { event.preventDefault(); onClose(); }} onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
    <div className="job-detail-content"><button ref={close} className="job-detail-close" aria-label="Close recommendation" onClick={onClose}><X size={22} /></button>
      <p className="eyebrow">{item.type === 'career_role' ? 'A career direction to explore' : 'A job opportunity'}</p><h2 id="job-detail-title">{item.title}</h2>
      {(item.company || item.location) && <p className="landing-caption">{[item.company, item.location].filter(Boolean).join(' · ')}</p>}
      <p>{item.description}</p>{item.reason && <section><h3>Why this direction?</h3><p>{item.reason}</p></section>}
      {item.matchedSkills.length > 0 && <section><h3>Skills you can build on</h3><ul className="job-skill-tags">{item.matchedSkills.map(skill => <li key={skill}><Check size={14} />{skill}</li>)}</ul></section>}
      {item.skillsToDevelop.length > 0 && <section><h3>Skills to develop</h3><ul className="job-skill-tags job-skill-tags--next">{item.skillsToDevelop.map(skill => <li key={skill}>{skill}</li>)}</ul></section>}
      <PathLink slug={item.learningPathSlug} />
      {item.type === 'job_vacancy' && safeApplicationUrl(item.applicationUrl) && <a className="landing-button" href={safeApplicationUrl(item.applicationUrl)} target="_blank" rel="noopener noreferrer">View job listing <ExternalLink size={16} /><span className="sr-only"> (opens in a new tab)</span></a>}
    </div>
  </dialog>;
}

export function JobRecommendations() {
  const session = useAuthSession();
  const enabled = jobRecommendationsEnabled();
  const query = useQuery({ queryKey: ['job-recommendations', session?.userId], queryFn: getJobRecommendations, enabled: Boolean(session) && enabled, retry: false, staleTime: 60000 });
  const [selected, setSelected] = useState(null);
  const opener = useRef(null);
  const item = query.data?.recommendations[0];
  const detail = query.data?.recommendations.find(item => item.id === selected);
  const isVacancy = item?.type === 'job_vacancy' && /^\d+$/.test(String(item.id));
  const savedStatus = useSavedJobStatuses(isVacancy ? [{ id: item.id }] : []);
  if (!session) return null;
  return <section className="dashboard-card dashboard-job" aria-labelledby="job-recommendation-title">
    <div className="dashboard-card-label"><BriefcaseBusiness size={18} /><span>Where learning could lead</span></div><h2 id="job-recommendation-title">Recommended job</h2>
    {!enabled ? <p>Career recommendations will be available soon. Keep exploring the skills that interest you.</p> : query.isPending ? <div className="landing-skeleton" role="status">Finding a career direction…</div> : query.isError ? <div role="alert"><p>We couldn’t load your career recommendation.</p><button className="landing-text-link" onClick={() => query.refetch()}>Try again</button></div> : query.data?.status === 'insufficient_profile' ? <><p>Add your career interests to help find a direction that fits.</p><Link className="landing-text-link dashboard-cta-link" to="/profile">Complete your profile <ArrowUpRight size={16} /></Link></> : !item ? <><p>No recommendation just yet. Keep learning and exploring your interests.</p><Link className="landing-text-link dashboard-cta-link" to="/salaries/compare">Explore careers <ArrowUpRight size={16} /></Link></> : <>
      <span className="dashboard-pill">{item.type === 'career_role' ? 'Career role' : 'Job vacancy'}{import.meta.env.VITE_ENABLE_MOCKS === 'true' ? ' · Sample recommendation' : ''}</span>
      <h3>{item.title}</h3><p>{item.description}</p>
      <div className="dashboard-job__actions">{isVacancy && <SavedJobButton jobId={item.id} saved={savedStatus.savedIds.includes(String(item.id))} statusLoading={savedStatus.isPending} onUnavailable={() => query.refetch()} />}<button ref={opener} className="landing-text-link dashboard-cta-link dashboard-cta-link--solid" onClick={() => setSelected(item.id)}>View recommendation <ArrowUpRight size={16} /></button></div>
    </>}
    {detail && <RecommendationDetails key={detail.id} item={detail} opener={opener} onClose={() => setSelected(null)} />}
  </section>;
}
