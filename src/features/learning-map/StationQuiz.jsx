import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuthSession } from '../../shared/auth/useAuthSession';
import { hasPermission } from '../../shared/auth/session';
import { MapAccessNotice, MapRequestError } from './MapAccess';
import { Check, ChevronLeft, ChevronRight, ClipboardCheck } from 'lucide-react';
import { submitStationQuiz } from './api';
import { useStationQuiz } from './hooks';
import { LearningMapDialog } from './LearningMapDialog';
import { PicoSprite, usePico } from '../pico';

function QuizForm({ stationId, stationTitle, onPass }) {
  const session = useAuthSession();
  const formId = useId();
  const viewRef = useRef(null);
  const [answers, setAnswers] = useState({});
  const [questionIndex, setQuestionIndex] = useState(0);
  const quiz = useStationQuiz(stationId);
  const queryClient = useQueryClient();
  const { react } = usePico();
  const submission = useMutation({
    mutationKey: ['map-station-quiz-submit', stationId],
    mutationFn: ({ choices }) => submitStationQuiz(stationId, choices),
    onSuccess: async result => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['map-personal', session.userId] }),
        queryClient.invalidateQueries({ queryKey: ['job-recommendations', session.userId] }),
      ]);
      if (result.passed) {
        const perfect = result.correctCount !== undefined && result.correctCount === result.questionCount;
        react({
          state: perfect ? 'victory' : 'celebrating',
          title: perfect ? 'Perfect quiz score!' : 'Station verified!',
          message: `You passed ${stationTitle || 'this station'} (${result.correctCount ?? ''}/${result.questionCount ?? ''}).`,
          durationMs: 6000,
        });
        onPass?.(stationId);
      } else {
        react({
          state: 'disappointed',
          title: 'Almost there!',
          message: 'Review the missed items and retry — your best score stays saved.',
          durationMs: 5200,
        });
      }
    },
    onError: () => {
      react({
        state: 'disappointed',
        title: 'Submission interrupted',
        message: 'Could not submit your quiz right now. Try again in a moment.',
        durationMs: 4500,
      });
    },
  });

  useEffect(() => {
    viewRef.current?.focus();
  }, [questionIndex, submission.isSuccess]);

  if (quiz.isPending) return <p role="status">Loading quiz…</p>;
  if (!quiz.data) return (
    <div>
      <p role="alert">{quiz.error.message}</p>
      <button type="button" className="learning-map__action-button" onClick={() => quiz.refetch()}>Reload quiz</button>
    </div>
  );

  const { questions } = quiz.data;
  const { questionId, questionText, options } = questions[questionIndex];
  const answeredCount = questions.filter(({ questionId: id }) => Object.hasOwn(answers, id)).length;
  const complete = answeredCount === questions.length;

  function submit(event) {
    event.preventDefault();
    if (!complete || submission.isPending) return;
    const choices = questions.map(({ questionId }) => ({ questionId, selectedOptionIndex: answers[questionId] }));
    if (hasPermission(session, 'QUIZ_SUBMIT')) submission.mutate({ choices });
  }

  function retry() {
    submission.reset();
    setAnswers({});
    setQuestionIndex(0);
  }

  if (submission.isSuccess) {
    const { passed, correctCount, questionCount, incorrectQuestionIds = [] } = submission.data;
    const missedQuestions = questions.filter(question => incorrectQuestionIds.includes(question.questionId));
    const perfect = passed && correctCount !== undefined && correctCount === questionCount;
    return (
      <div className="learning-map__quiz-result">
        <div className="pico-inline-banner" data-tone={passed ? 'success' : 'retry'}>
          <PicoSprite state={perfect ? 'victory' : passed ? 'celebrating' : 'disappointed'} size={104} decorative />
          <div className="pico-inline-banner__copy">
            <strong>{perfect ? 'Pico is cheering — 100% score!' : passed ? 'Way to go — station verified!' : 'Don’t sweat it — you’ve got this!'}</strong>
            <p>{passed ? 'Your progress on the metro map is now updated.' : 'Check the missed questions below and take another run.'}</p>
          </div>
        </div>
        <p ref={viewRef} tabIndex={-1} data-passed={passed}>
          <strong>{passed ? 'Passed' : 'Try again'}</strong>
          {correctCount !== undefined && ` · ${correctCount} / ${questionCount} correct`}
        </p>
        {missedQuestions.length > 0 && <>
          <h3>Questions you missed</h3>
          <ol className="learning-map__quiz-missed">{missedQuestions.map(question => <li key={question.questionId} value={question.questionNumber}>{question.questionText}</li>)}</ol>
        </>}
        <p>{passed ? 'Your progress has been updated.' : 'Review the station resources and try again. Your best score is kept.'}</p>
        {!passed && <button type="button" className="learning-map__action-button" onClick={retry}>Retry quiz</button>}
      </div>
    );
  }

  const quizPicoState = submission.isPending ? 'thinking' : complete ? 'pointing' : 'lets_go_running';
  const quizPicoText = submission.isPending
    ? 'Checking your answers…'
    : complete
      ? 'All questions answered — ready to submit!'
      : answeredCount > 0
        ? `Great momentum — ${questions.length - answeredCount} left to go.`
        : 'Pick an option below to get rolling.';

  return (
    <form className="learning-map__quiz" onSubmit={submit}>
      <div className="pico-inline-banner">
        <PicoSprite state={quizPicoState} size={92} decorative />
        <div key={quizPicoText} className="pico-inline-banner__copy">
          <strong>Pico’s quiz check</strong>
          <p>{quizPicoText}</p>
        </div>
      </div>
      <div className="learning-map__quiz-overview">
        <div className="learning-map__quiz-progress">
          <span aria-live="polite">{answeredCount} of {questions.length} answered</span>
          <progress aria-label="Questions answered" value={answeredCount} max={questions.length} />
        </div>
        <div className="learning-map__quiz-jump" role="group" aria-label="Jump to question">
          {questions.map(({ questionId: id }, index) => {
            const answered = Object.hasOwn(answers, id);
            return (
              <button
                key={id}
                type="button"
                aria-label={`Question ${index + 1}, ${answered ? 'answered' : 'unanswered'}`}
                aria-current={index === questionIndex ? 'step' : undefined}
                data-answered={answered}
                disabled={submission.isPending}
                onClick={() => setQuestionIndex(index)}
              >
                {index + 1}
                {answered && <Check size={12} aria-hidden="true" />}
              </button>
            );
          })}
        </div>
      </div>
      <fieldset key={questionId} disabled={submission.isPending}>
        <legend ref={viewRef} tabIndex={-1}>
          <span className="learning-map__quiz-position">Question {questionIndex + 1} of {questions.length}</span>
          {questionText}
        </legend>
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
      {submission.isError && <MapRequestError error={submission.error} />}
      {!hasPermission(session, 'QUIZ_SUBMIT') && <MapAccessNotice action="submit quiz answers" />}
      <div className="learning-map__quiz-actions">
        <div className="learning-map__quiz-navigation">
          <button
            className="learning-map__action-button"
            type="button"
            aria-label="Previous question"
            disabled={submission.isPending || questionIndex === 0}
            onClick={() => setQuestionIndex(questionIndex - 1)}
          >
            <ChevronLeft size={16} aria-hidden="true" /> <span>Previous</span>
          </button>
          <button
            className="learning-map__action-button"
            type="button"
            aria-label="Next question"
            disabled={submission.isPending || questionIndex === questions.length - 1}
            onClick={() => setQuestionIndex(questionIndex + 1)}
          >
            <span>Next</span> <ChevronRight size={16} aria-hidden="true" />
          </button>
        </div>
        <button
          type="submit"
          className="learning-map__action-button learning-map__action-button--primary"
          disabled={submission.isPending || !complete || !hasPermission(session, 'QUIZ_SUBMIT')}
        >
          {submission.isPending ? 'Submitting…' : 'Submit answers'}
        </button>
      </div>
    </form>
  );
}

export function StationQuiz({ stationId, stationTitle, quiz, onPass }) {
  const session = useAuthSession();
  const headingId = useId();
  const [open, setOpen] = useState(false);
  const { react } = usePico();

  return (
    <section className="learning-map__quiz-card" aria-labelledby={headingId}>
      <h3 className="learning-map__section-title" id={headingId}><ClipboardCheck size={16} aria-hidden="true" /> Station quiz</h3>
      {quiz.available ? (
        <>
          <p>{quiz.questionCount} questions · Pass with {quiz.passRequiredCorrect} correct</p>
          <button
            className="learning-map__action-button learning-map__action-button--primary"
            type="button"
            aria-haspopup="dialog"
            onClick={() => {
              setOpen(true);
              react({
                state: 'lets_go_running',
                title: `Quiz started: ${stationTitle}`,
                message: `Answer ${quiz.questionCount} questions — you need ${quiz.passRequiredCorrect} to verify this stop.`,
                openBubble: false,
                durationMs: 4000,
              });
            }}
          >
            Take quiz
          </button>
          {open && createPortal(
            <LearningMapDialog
              label="Station quiz"
              title="Station quiz"
              closeLabel="Close quiz"
              eyebrow={stationTitle}
              variant="quiz"
              onClose={() => setOpen(false)}
            >
              <QuizForm key={session?.userId ?? 'guest'} stationId={stationId} stationTitle={stationTitle} onPass={onPass} />
            </LearningMapDialog>,
            document.fullscreenElement ?? document.body,
          )}
        </>
      ) : <p>Assessment unavailable</p>}
    </section>
  );
}
