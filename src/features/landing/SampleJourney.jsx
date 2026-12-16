import { JourneyBoard } from './JourneyBoard';
import { exhibits } from './exhibits';

const sampleDescriptions = {
  html: 'Give a page a clear structure with semantic elements.',
  css: 'Build responsive layouts with styles, flexbox, and grid.',
  javascript: 'Make pages respond to user input with JavaScript.',
  'http-web': 'Understand how the web exchanges requests and responses.',
  databases: 'Model real information as structured data.',
  sql: 'Select, filter, and join records with a query.',
  linux: 'Navigate files and run commands in a Linux environment.',
  docker: 'Package an application and its dependencies in a container.',
  'ci-cd': 'Automate build, test, and deployment checks.',
  python: 'Write Python scripts to work with data.',
  'model-training': 'Fit a model to patterns in training data.',
  'model-evaluation': 'Measure how a model performs on new data.',
};

export function SampleJourney({ career, journey, newAccount, ...actions }) {
  const exhibit = exhibits[career.slug];
  const steps = exhibit.stationIds.map((id, index) => ({
    id,
    name: exhibit.stops[index],
    hasQuiz: true,
    description: sampleDescriptions[id],
  }));
  const passed = newAccount ? [] : [steps[0].id];

  return (
    <JourneyBoard
      career={career}
      steps={steps}
      journey={{ ...journey, passed }}
      preview
      {...actions}
    />
  );
}
