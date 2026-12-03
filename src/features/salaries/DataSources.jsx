import { ArrowUpRight, BookOpen, FileCheck2, Layers3 } from 'lucide-react';
import { PageContainer } from '../../shared/components';
import { careerLines } from '../career-lines';
import { CountryFlag } from './components/CountryFlag';
import { useInsightFilters } from './insightFiltersHooks';
import './salaries.css';

export function DataSources() {
  const query = useInsightFilters();
  return <PageContainer className="salary-page">
    <header className="salary-header salary-header--sources">
      <div className="intro-reveal">
        <p className="salary-eyebrow"><span /> SOURCES & METHODOLOGY</p>
        <h1><span className="intro-reveal__line">Know the source.</span><br /><em className="intro-reveal__line">Understand the story.</em></h1>
        <p className="salary-intro">Every useful comparison starts with knowing what was measured, who was counted, and what the numbers can tell you.</p>
      </div>
      <BookOpen className="salary-source-mark" size={100} strokeWidth={1} aria-hidden="true" />
    </header>
    {query.isPending && <p className="salary-selection-note" role="status">Loading available survey filters…</p>}
    {query.error && <div className="salary-selection-note" role="alert">{query.error.message} <button type="button" onClick={() => query.refetch()}>Try again</button></div>}
    {query.data && <>
        <div className="salary-source-layout">
          <aside className="salary-source-index" aria-label="On this page"><span className="salary-eyebrow">ON THIS PAGE</span><a href="#dataset">01 / The dataset</a><a href="#definitions">02 / Reading the metrics</a><a href="#role-mapping">03 / Career mapping</a><a href="#limitations">04 / The limitations</a></aside>
          <div className="salary-source-content">
            <section id="dataset"><p className="salary-eyebrow">01 / THE DATASET</p><h2>Survey analytics</h2>
              <div className="salary-scope">{query.data.years.map((year) => <span key={year}>{year}</span>)}<span>Annual compensation · USD</span></div>
              <p>Available survey years and countries are supplied by the running analytics API. Salary statistics describe survey respondents and are returned with sample counts and suppression status.</p>
              <div className="salary-reference-box"><FileCheck2 size={20} aria-hidden="true" /><div><h3>Survey reference</h3><p>The API data package is based on Stack Overflow Developer Survey responses. Verify each release’s source URL, license, and import notes against the team’s prepared dataset.</p><a href="https://survey.stackoverflow.co/" target="_blank" rel="noreferrer">Explore the official survey <ArrowUpRight size={16} aria-hidden="true" /></a></div></div>
              <h3>Countries in this dataset</h3><div className="salary-country-list">{query.data.countries.map((country) => <span key={country.code}><CountryFlag code={country.code} />{country.name}</span>)}</div>
            </section>
            <section id="definitions"><p className="salary-eyebrow">02 / READING THE METRICS</p><h2>The labels matter.</h2>
              <dl className="salary-definition-list"><div><dt>Median annual compensation</dt><dd>The middle reported annual value in a group, expressed in USD. It is different from the arithmetic mean and does not predict your compensation.</dd></div><div><dt>Mean professional experience</dt><dd>The average years of professional experience in the measured group. This describes respondents; it is not the number of years needed to enter a career.</dd></div><div><dt>Respondent count</dt><dd>The number of responses supporting a metric. Salary and experience can have different counts when respondents leave fields unanswered.</dd></div><div><dt>Data availability</dt><dd>Unavailable means no usable observation is published. Insufficient data means the group cannot support a published comparison. Neither status means zero salary.</dd></div></dl>
            </section>
            <section id="role-mapping"><p className="salary-eyebrow">03 / CAREER MAPPING</p><h2>A career line, a defined role.</h2><p>Learning paths are broader than survey job titles. These are the proposed mappings for the initial four paths; the published dataset must confirm its exact role labels.</p>
              <div className="salary-table-scroll" role="region" aria-label="Career role mapping" tabIndex={0}><table className="salary-table"><caption>Proposed DevAtlas-to-survey role mapping</caption><thead><tr><th scope="col">DevAtlas career</th><th scope="col">Survey role label</th></tr></thead><tbody>{careerLines.map((career) => <tr key={career.slug}><th scope="row"><span className="salary-table-route" style={{ backgroundColor: career.color }} aria-hidden="true" />{career.name}</th><td>{career.surveyRole}</td></tr>)}</tbody></table></div>
            </section>
            <section id="limitations"><p className="salary-eyebrow">04 / THE LIMITATIONS</p><h2>Context before conclusions.</h2><ul className="salary-limitations"><li>Developer surveys are self-selected samples, not a census of all developers.</li><li>Global observations cannot be relabelled as Egyptian or any other local salaries.</li><li>Different career roles can have different country and experience distributions.</li><li>A salary for a career role cannot be attached to a single skill such as Docker or SQL.</li><li>Group medians cannot be averaged into an overall median.</li><li>Year-to-year changes can reflect changes in the respondents and survey definitions.</li></ul>
              <p className="salary-attribution"><Layers3 size={18} aria-hidden="true" /> Live datasets must retain their original source attribution and data-license notes. Demo fixtures are available only when preview mode is explicitly enabled.</p>
            </section>
          </div>
        </div>
    </>}
  </PageContainer>;
}
