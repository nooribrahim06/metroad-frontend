import questionsRaw from './seed/08_station_questions.json';
import optionsRaw from './seed/09_question_options.json';
import { quizRules, stationById } from './fixtures';

const optionsByQuestion = new Map();
const questionsByStation = new Map();

for (const option of optionsRaw) {
  const options = optionsByQuestion.get(option.question_id) ?? [];
  options.push(option);
  optionsByQuestion.set(option.question_id, options);
}

for (const raw of questionsRaw) {
  const questions = questionsByStation.get(raw.station_id) ?? [];
  const ordered = [...optionsByQuestion.get(raw.question_id)].sort((a, b) => a.option_index - b.option_index);
  questions.push({
    questionId: raw.question_id,
    questionNumber: raw.question_number,
    questionText: raw.question_text,
    options: ordered.map(({ option_index, option_text }) => ({ optionIndex: option_index, optionText: option_text })),
    correctOptionIndex: ordered.find(({ is_true }) => is_true).option_index,
  });
  questionsByStation.set(raw.station_id, questions);
}

export function quizFixture(stationId) {
  const questions = questionsByStation.get(stationId);
  if (!questions) return null;

  return {
    stationId,
    stationTitle: stationById.get(stationId).title,
    ...quizRules,
    questions: [...questions].sort((a, b) => a.questionNumber - b.questionNumber).map((question) => ({
      questionId: question.questionId,
      questionNumber: question.questionNumber,
      questionText: question.questionText,
      options: question.options,
    })),
  };
}

export function gradeQuizFixture(stationId, answers) {
  const questions = questionsByStation.get(stationId);
  if (!Array.isArray(answers) || answers.length !== quizRules.questionCount) return null;

  const byQuestion = new Map(answers.map((answer) => [answer?.questionId, answer?.selectedOptionIndex]));
  if (byQuestion.size !== questions.length || !questions.every(({ questionId, options }) =>
    options.some(({ optionIndex }) => optionIndex === byQuestion.get(questionId)))) return null;

  const incorrectQuestionIds = questions.filter(({ questionId, correctOptionIndex }) =>
    byQuestion.get(questionId) !== correctOptionIndex).map(({ questionId }) => questionId);
  const questionCount = questions.length;
  const correctCount = questionCount - incorrectQuestionIds.length;
  return { passed: correctCount >= quizRules.passRequiredCorrect, correctCount, questionCount, incorrectQuestionIds };
}
