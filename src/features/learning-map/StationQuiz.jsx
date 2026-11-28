import { useId, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { ClipboardCheck } from 'lucide-react';
import { submitStationQuiz } from './api';
import { useStationQuiz } from './hooks';

function QuizForm({ stationId }) {
  const formId = useId();
  const [answers, setAnswers] = useState({});
  const quiz = useStationQuiz(stationId);
  const submission = useMutation({
    mutationKey: ['map-station-quiz-submit', stationId],
    mutationFn: (choices) => submitStationQuiz(stationId, choices),
  });

  if (quiz.isPending) return <p role="status">Loading quiz…</p>;
  if (!quiz.data) return (
    <div>
      <p role="alert">{quiz.error.message}</p>
      <button type="button" className="learning-map__action-button" onClick={() => quiz.refetch()}>Reload quiz</button>
    </div>
  );

  const { questions } = quiz.data;
  const complete = questions.every(({ questionId }) => Object.hasOwn(answers, questionId));

  function submit(event) {
    event.preventDefault();
    if (!complete || submission.isPending) return;
    submission.mutate(questions.map(({ questionId }) => ({ questionId, selectedOptionIndex: answers[questionId] })));
  }

  function retry() {
    submission.reset();
    setAnswers({});
  }

  if (submission.isSuccess) {
    return (
      <div className="learning-map__quiz-result">
        <p role="status"><strong>{submission.data ? 'Passed' : 'Try again'}</strong></p>
        {!submission.data && <button type="button" className="learning-map__action-button" onClick={retry}>Retry quiz</button>}
      </div>
    );
  }

  return (
    <form className="learning-map__quiz" onSubmit={submit}>
      {questions.map(({ questionId, questionNumber, questionText, options }) => (
        <fieldset key={questionId} disabled={submission.isPending}>
          <legend>{questionNumber}. {questionText}</legend>
          {options.map(({ optionIndex, optionText }) => (
            <label key={optionIndex}>
              <input
                type="radio"
                name={`${formId}-${questionId}`}
                checked={answers[questionId] === optionIndex}
                onChange={() => setAnswers((previous) => ({ ...previous, [questionId]: optionIndex }))}
              />
              {optionText}
            </label>
          ))}
        </fieldset>
      ))}
      {submission.isError && <p role="alert">{submission.error.message}</p>}
      <button
        type="submit"
        className="learning-map__action-button learning-map__action-button--primary"
        disabled={submission.isPending || !complete}
      >
        {submission.isPending ? 'Submitting…' : 'Submit answers'}
      </button>
    </form>
  );
}

export function StationQuiz({ stationId, quiz }) {
  const headingId = useId();
  const panelId = useId();
  const [open, setOpen] = useState(false);

  return (
    <section className="learning-map__quiz-card" aria-labelledby={headingId}>
      <h3 className="learning-map__section-title" id={headingId}><ClipboardCheck size={16} aria-hidden="true" /> Station quiz</h3>
      {quiz.available ? (
        <>
          <p>{quiz.questionCount} questions · Pass with {quiz.passRequiredCorrect} correct</p>
          <button
            className="learning-map__action-button learning-map__action-button--primary"
            type="button"
            aria-expanded={open}
            aria-controls={panelId}
            onClick={() => setOpen((value) => !value)}
          >
            {open ? 'Close quiz' : 'Take quiz'}
          </button>
          <div id={panelId} hidden={!open}>{open && <QuizForm stationId={stationId} />}</div>
        </>
      ) : <p>Assessment unavailable</p>}
    </section>
  );
}
