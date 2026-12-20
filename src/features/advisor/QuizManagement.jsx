import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, ChevronRight, CircleCheck, MapPin, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { Button, EmptyState, ErrorState, LoadingState } from '../../shared/components';
import { useLearningMap } from '../learning-map/hooks';
import { createManagedQuestion, deleteManagedQuestion, getManagedQuestions, updateManagedQuestion } from './advisorApi';
import './quiz-management.css';

const letters = 'ABCD';

function QuestionDialog({ station, target, close, refresh }) {
  const { question, mode } = target;
  const deleting = mode === 'delete';
  const dialog = useRef(null);
  const [text, setText] = useState(question?.questionText ?? '');
  const [answers, setAnswers] = useState(() => Array.from(letters, (_, i) => question?.options[i]?.optionText ?? ''));
  const [correct, setCorrect] = useState(question?.options.findIndex(option => option.isCorrect) ?? -1);
  const [discard, setDiscard] = useState(false);
  const changed = text !== (question?.questionText ?? '') ||
    answers.some((answer, i) => answer !== (question?.options[i]?.optionText ?? '')) ||
    correct !== (question?.options.findIndex(option => option.isCorrect) ?? -1);
  const normalized = answers.map(answer => answer.trim().toLowerCase());
  const duplicate = normalized.some((answer,i) => answer && normalized.indexOf(answer) !== i);
  const valid = text.trim() && normalized.every(Boolean) && !duplicate && correct >= 0;

  useEffect(() => {
    const node = dialog.current;
    node.showModal();
    node.querySelector('textarea')?.focus();
    return () => node.close();
  }, []);

  const mutation = useMutation({
    mutationFn: () => {
      if (deleting) return deleteManagedQuestion(question.questionId);
      const body = {
        questionText: text.trim(),
        options: answers.map((answer,i) => ({ optionText: answer.trim(), isCorrect: correct === i })),
      };
      return question ? updateManagedQuestion(question.questionId, body) : createManagedQuestion(station.id, body);
    },
    onSuccess: async () => {
      await refresh();
      close(deleting ? 'Question deleted.' : 'Question saved.');
    },
    onError: error => {
      if ([404,409].includes(error.status)) return refresh();
    },
  });

  function cancel() {
    if (mutation.isPending) return;
    if (discard) setDiscard(false);
    else if (changed) setDiscard(true);
    else close();
  }

  return <dialog className="aq-dialog" ref={dialog} aria-labelledby="aq-title"
    onCancel={event => { event.preventDefault(); cancel(); }}
    onClick={event => { if (event.target === dialog.current) cancel(); }}>
    <form onSubmit={event => {
      event.preventDefault();
      if (!discard && !mutation.isPending && (deleting || valid)) mutation.mutate();
    }}>
      <header><div><small>{station.title}</small>
        <h2 id="aq-title">{deleting ? 'Delete question?' : question ? 'Edit question' : 'Add question'}</h2></div>
        <button type="button" aria-label="Close question editor" disabled={mutation.isPending} onClick={cancel}><X size={20}/></button>
      </header>
      {deleting ? <p>“{question.questionText}” will be permanently removed from this quiz.</p> :
        <fieldset disabled={mutation.isPending || discard}>
          <label>Question<textarea required rows={3} placeholder="Write your question…" value={text} onChange={event => setText(event.target.value)}/></label>
          <h3>Answer choices</h3><p>Enter four different answers and select the correct one.</p>
          {answers.map((answer,i) => <div className="aq-choice" key={i} data-correct={correct===i}>
            <span>{letters[i]}</span>
            <textarea rows={2} required aria-label={'Option '+letters[i]} value={answer} placeholder={'Answer '+letters[i]}
              onChange={event => setAnswers(answers.map((value,index) => i === index ? event.target.value : value))}/>
            <label><input name="correct" type="radio" aria-label={'Mark '+letters[i]+' correct'} checked={correct === i} onChange={() => setCorrect(i)}/>
              {correct === i ? 'Correct' : 'Set correct'}</label>
          </div>)}
          <div className="aq-feedback" role="status">{duplicate ? 'Each answer must be different.' :
            !text.trim() ? 'Enter a question.' : normalized.includes('') ? 'Complete all four answers.' :
              correct < 0 ? 'Choose one correct answer.' : 'Correct answer · '+letters[correct]}</div>
        </fieldset>}
      {mutation.isError && <ErrorState title={deleting ? 'Delete failed' : 'Question was not saved'} message={mutation.error.message} error={mutation.error}/>}
      {discard ? <footer key="discard"><strong>Discard your changes?</strong>
        <Button variant="secondary" onClick={cancel}>Keep editing</Button><Button variant="danger" onClick={()=>close()}>Discard</Button></footer> :
        <footer key="save"><Button variant="secondary" disabled={mutation.isPending} onClick={cancel}>Cancel</Button>
          <Button type="submit" variant={deleting ? 'danger' : 'primary'} loading={mutation.isPending}
            disabled={!deleting && !valid}>{deleting ? 'Delete question' : 'Save question'}</Button></footer>}
    </form>
  </dialog>;
}

function StationQuiz({ station }) {
  const client = useQueryClient();
  const [target,setTarget] = useState(null);
  const [notice,setNotice] = useState('');
  const key = ['advisor','questions',station.id];
  const questions = useQuery({
    queryKey: key,
    queryFn: ({signal}) => getManagedQuestions(station.id,{signal}),
    enabled: station.kind !== 'start', retry:false,
  });
  const refresh = () => Promise.all([
    client.invalidateQueries({queryKey:key}),
    client.invalidateQueries({queryKey:['career-map']}),
  ]);
  const rows = questions.data?.questions;
  return <section className="aq-content" aria-label="Station quiz">
    <header><div><small>Station quiz</small><h2>{station.title}</h2></div>
      {rows && <span>{rows.length} / 5 questions</span>}</header>
    {station.kind === 'start' ? <EmptyState title="Starting stations do not have quizzes" explanation="Choose another station to edit its questions."/> :
      questions.isPending ? <LoadingState message="Loading questions…"/> :
      questions.isError ? <ErrorState title="Questions unavailable" message={questions.error.message} error={questions.error} onRetry={()=>questions.refetch()}/> :
      <>
        <div className="aq-controls"><span role="status">{station.archived ? 'Archived station' : notice}</span>
          {!station.archived && rows.length<5 && <Button leadingIcon={Plus} onClick={()=>setTarget({mode:'add'})}>Add question</Button>}
        </div>
        {!rows.length && <EmptyState title="No questions yet" explanation="This station has no quiz questions."/>}
        {rows.map(question => <article key={question.questionId}>
          <div className="aq-question"><strong>Q{question.questionNumber}</strong><h3>{question.questionText}</h3>
            {!station.archived && <div>
              <button aria-label={'Edit question '+question.questionNumber} onClick={()=>setTarget({question,mode:'edit'})}><Pencil size={16}/> Edit</button>
              <button aria-label={'Delete question '+question.questionNumber} title="Delete question" onClick={()=>setTarget({question,mode:'delete'})}><Trash2 size={17}/></button>
            </div>}
          </div>
          <ul>{question.options.map((answer,i) => <li key={answer.optionIndex ?? i} data-correct={answer.isCorrect}>
            <b>{letters[i]}</b>{answer.optionText}{answer.isCorrect && <CircleCheck size={18} aria-label="Correct answer"/>}
          </li>)}</ul>
        </article>)}
      </>}
    {target && <QuestionDialog station={station} target={target} refresh={refresh} close={message=>{ setNotice(message ?? ''); setTarget(null); }}/>}
  </section>;
}

export function AdvisorQuizManagement() {
  const map = useLearningMap();
  const [search,setSearch] = useState('');
  const [selected,setSelected] = useState('');
  const stations = map.data?.stations ?? [];
  const visible = stations.filter(station => station.title.toLowerCase().includes(search.trim().toLowerCase()));
  const current = visible.find(s=>s.id===selected) ?? visible.find(s=>s.kind!=='start') ?? visible[0];
  const paths = new Map(map.data?.lines.map(line=>[line.id,line.title]));
  return <section className="advisor-page aq-page">
    <header className="advisor-page-heading"><p className="learning-map__eyebrow">Advisor portal</p>
      <h1>Quiz questions</h1><p>Choose a station to review its questions and correct answers.</p></header>
    {map.isPending ? <LoadingState message="Loading stations…"/> :
      map.isError ? <ErrorState title="Stations unavailable" message={map.error.message} error={map.error} onRetry={()=>map.refetch()}/> :
      <div className="aq-layout">
        <aside aria-label="Station directory">
          <h2>Stations <span>{visible.length}</span></h2>
          <label className="aq-search"><Search size={18}/><input type="search" aria-label="Search stations" placeholder="Search stations…" value={search}
            onChange={event=>setSearch(event.target.value)}/></label>
          <div className="aq-stations">
            {visible.map(station => <button key={station.id} aria-pressed={current?.id===station.id} onClick={()=>setSelected(station.id)}>
              <MapPin size={17}/><span>{station.title}<small>{station.kind==='start' ? 'Start · No quiz' : station.lineIds.map(id=>paths.get(id)).filter(Boolean).join(' · ')}</small></span>
              {current?.id===station.id ? <Check size={17}/> : <ChevronRight size={16}/>}
            </button>)}
          </div>
        </aside>
        {current ? <StationQuiz key={current.id} station={current}/> : <div className="aq-empty">
          <h2>{stations.length ? 'No matching stations' : 'No stations available'}</h2>
          {search && <Button variant="secondary" onClick={()=>setSearch('')}>Clear search</Button>}</div>}
      </div>}
  </section>;
}
