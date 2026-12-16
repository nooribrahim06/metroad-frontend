import questionsRaw from './seed/08_station_questions.json';
import optionsRaw from './seed/09_question_options.json';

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

export function quizDraftFixture(stationId) {
  return { stationId, status: questionsByStation.has(stationId) ? 'published' : 'draft', questions: structuredClone(questionsByStation.get(stationId) ?? []) };
}
