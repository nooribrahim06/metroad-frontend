import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import { renderWithProviders } from '../../tests/renderWithProviders';
import { setAuthSession } from '../../shared/auth/session';
import { getLearningMap, getStationQuiz, getStationPrerequisites } from './api';
import { saveMapStation, archiveMapStation, restoreMapStation, saveMapLine, replaceLineStops, replacePrerequisites, replaceLearningOutcomes, reorderStationResources, getQuizDraft, saveQuizQuestion, deleteQuizQuestion, publishStationQuiz } from './adminApi';
import MapManagement from './MapManagement';

const permissions = ['LEARNING_MAP_MANAGE', 'PREREQUISITE_MANAGE', 'LEARNING_OUTCOME_MANAGE', 'QUIZ_QUESTION_EDIT', 'QUIZ_QUESTION_CREATE', 'QUIZ_PUBLISH'];
const signIn = (allowed = permissions) => setAuthSession({ userId: 'editor', accessToken: 'editor-test-token', permissions: allowed });
const stationContent = { title: 'New topic', slug: 'new-topic', description: 'A learning topic.', kind: 'station', difficulty: 'beginner', gridColumn: 30, gridRow: 30, estimatedTimeMinutes: 60 };
const questionContent = { questionText: 'Which is correct?', options: [1, 2, 3, 4].map(index => ({ optionIndex: index, optionText: `Option ${index}` })), correctOptionIndex: 2 };

it('gates administration and individual operations by permission', async () => {
  renderWithProviders(<MapManagement />);
  expect(screen.getByText(/Sign in to manage/)).toBeInTheDocument();
  signIn(['LEARNING_OUTCOME_MANAGE']);
  await expect(saveMapStation(null, stationContent)).rejects.toMatchObject({ status: 403 });
});

it('creates and edits station metadata, archives without deleting, and restores by ID', async () => {
  signIn();
  const created = await saveMapStation(null, { ...stationContent, userId: 'ignored', verified: true });
  expect(created.station.stationId).toBe('new-topic');
  await saveMapStation('new-topic', { title: 'Updated topic' });
  expect((await getLearningMap()).stations.find(station => station.id === 'new-topic').title).toBe('Updated topic');
  await archiveMapStation('new-topic');
  expect((await getLearningMap()).stations.some(station => station.id === 'new-topic')).toBe(false);
  await expect(getStationQuiz('new-topic')).rejects.toMatchObject({ code: 'STATION_NOT_FOUND' });
  await restoreMapStation('new-topic');
  expect((await getLearningMap()).stations.find(station => station.id === 'new-topic').title).toBe('Updated topic');
});

it('replaces ordered line stops and prevents duplicate stations', async () => {
  signIn();
  const result = await saveMapLine(null, { title: 'New path', slug: 'new-path', colorHex: '#237349', displayOrder: 100, preferredLane: 20 });
  await replaceLineStops(result.line.lineId, [{ stationId: 'git', isMandatory: true }, { stationId: 'html', isMandatory: false }]);
  expect((await getLearningMap({ line: 'new-path' })).lines[0].stops).toEqual([{ stationId: 'git', position: 1, isMandatory: true }, { stationId: 'html', position: 2, isMandatory: false }]);
  await expect(replaceLineStops('new-path', [{ stationId: 'git', isMandatory: true }, { stationId: 'git', isMandatory: true }])).rejects.toMatchObject({ status: 400 });
});

it('rejects prerequisite cycles and saves direct prerequisites and ordered outcomes', async () => {
  signIn();
  await expect(replacePrerequisites('git', ['api-design'])).rejects.toMatchObject({ code: 'PREREQUISITE_CYCLE' });
  await saveMapStation(null, stationContent);
  await replacePrerequisites('new-topic', ['git']);
  expect((await getStationPrerequisites('new-topic')).edges).toContainEqual({ sourceStationId: 'git', targetStationId: 'new-topic' });
  await replaceLearningOutcomes('new-topic', ['Understand the basics', 'Apply the idea']);
  expect((await getLearningMap()).stations.find(station => station.id === 'new-topic').learningOutcomes).toEqual([{ outcomeNumber: 1, outcomeText: 'Understand the basics' }, { outcomeNumber: 2, outcomeText: 'Apply the idea' }]);
});

it('reorders exactly the approved resource set', async () => {
  signIn();
  const station = (await getLearningMap()).stations.find(station => station.resources.length >= 2);
  const ids = station.resources.map(resource => resource.resourceId).reverse();
  await reorderStationResources(station.id, ids);
  expect((await getLearningMap()).stations.find(item => item.id === station.id).resources.map(resource => resource.resourceId)).toEqual(ids);
  await expect(reorderStationResources(station.id, ['pending-resource'])).rejects.toMatchObject({ status: 400 });
});

it('creates a draft, requires five complete questions, and keeps correct answers out of public responses', async () => {
  signIn(); await saveMapStation(null, stationContent);
  expect((await getQuizDraft('new-topic')).status).toBe('draft');
  await expect(publishStationQuiz('new-topic')).rejects.toMatchObject({ status: 400 });
  for (let index = 0; index < 5; index++) await saveQuizQuestion('new-topic', null, { ...questionContent, questionText: `Question ${index + 1}` });
  const draft = await getQuizDraft('new-topic');
  await saveQuizQuestion('new-topic', draft.questions[0].questionId, { ...questionContent, questionText: 'Updated question' });
  await deleteQuizQuestion(draft.questions[1].questionId);
  expect((await getQuizDraft('new-topic')).questions.map(question => question.questionNumber)).toEqual([1, 2, 3, 4]);
  await saveQuizQuestion('new-topic', null, questionContent);
  await publishStationQuiz('new-topic');
  const quiz = await getStationQuiz('new-topic');
  expect(quiz.questions).toHaveLength(5);
  expect(JSON.stringify(quiz)).not.toMatch(/correctOptionIndex|isCorrect/);
  await expect(deleteQuizQuestion(draft.questions[0].questionId)).rejects.toMatchObject({ status: 409 });
});

it('saves edited metadata from the management screen', async () => {
  signIn(); const user = userEvent.setup();
  renderWithProviders(<MapManagement />);
  await user.selectOptions(await screen.findByLabelText('Station', { exact: true }), 'git');
  const title = screen.getByLabelText('Title', { exact: true });
  await user.clear(title); await user.type(title, 'Git fundamentals');
  await user.click(screen.getByRole('button', { name: 'Save changes', exact: true }));
  expect(await screen.findByText('Changes saved.')).toBeInTheDocument();
  expect((await getLearningMap()).stations.find(station => station.id === 'git').title).toBe('Git fundamentals');
});

it('edits quiz questions in a protected editor and does not offer deletion for published questions', async () => {
  signIn(); const user = userEvent.setup();
  renderWithProviders(<MapManagement />);
  await user.click(await screen.findByRole('button', { name: 'Quizzes', exact: true }));
  await user.selectOptions(screen.getByLabelText('Station', { exact: true }), 'git');
  const heading = await screen.findByRole('heading', { name: /Station quiz/ });
  const editor = within(heading.closest('section'));
  expect(await editor.findByText('published')).toBeInTheDocument();
  expect(editor.queryByRole('button', { name: 'Delete', exact: true })).not.toBeInTheDocument();
  await user.click(editor.getAllByRole('button', { name: 'Edit', exact: true })[0]);
  expect(editor.getByLabelText('Correct option')).toHaveValue('2');
  const question = editor.getByLabelText('Question text');
  await user.clear(question); await user.type(question, 'An edited Git question');
  await user.click(editor.getByRole('button', { name: 'Save question' }));
  expect(await editor.findByText('An edited Git question')).toBeInTheDocument();
});

it('allows question creators to create without requesting permission to view draft answers', async () => {
  signIn(['QUIZ_QUESTION_CREATE']); const user = userEvent.setup();
  renderWithProviders(<MapManagement />);
  await user.click(await screen.findByRole('button', { name: 'Quizzes', exact: true }));
  await user.selectOptions(screen.getByLabelText('Station', { exact: true }), 'frontend-start');
  expect(await screen.findByRole('button', { name: 'Add question' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Publish quiz' })).not.toBeInTheDocument();
  expect(screen.queryByText('Loading quiz draft…')).not.toBeInTheDocument();
});
