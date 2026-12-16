export const exhibits = {
  frontend: {
    title: 'Design the departure board', subject: 'CSS Grid', station: 'css',
    prompt: 'Change the column count. Watch one rule rearrange the whole board.',
    stops: ['HTML', 'CSS', 'JavaScript'], ink: '#17655c', tint: '#cfe6d4', accent: '#f8be71',
    mapPreviewStops: ['Frontend Career Start', 'Web Foundations', 'Git', 'HTTP & the Web', 'HTML', 'CSS'],
    stationIds: ['html','css','javascript'],
    poster: 'Interface district', code: 'FE', origin: 'Build an interface',
  },
  backend: {
    title: 'Query the timetable', subject: 'SQL', station: 'sql',
    prompt: 'Choose which services to include. See how a filter changes the result.',
    stops: ['HTTP', 'Databases', 'SQL'], ink: '#83233e', tint: '#f1d4ce', accent: '#edb165',
    mapPreviewStops: ['HTTP', 'Programming', 'APIs', 'Databases', 'SQL', 'Authentication'],
    stationIds: ['http-web','databases','sql'],
    poster: 'Systems district', code: 'BE', origin: 'Build an API',
  },
  devops: {
    title: 'Run a release', subject: 'CI/CD', station: 'ci-cd',
    prompt: 'Send a change through the pipeline. See which checks must pass before deployment.',
    stops: ['Linux', 'Docker', 'CI/CD'], ink: '#904026', tint: '#f0d8b5', accent: '#84b5a5',
    mapPreviewStops: ['Linux', 'Networking', 'Git', 'Docker', 'CI/CD', 'Monitoring'],
    stationIds: ['linux','docker','ci-cd'],
    poster: 'Infrastructure district', code: 'DO', origin: 'Ship a service',
  },
  ai: {
    title: 'Tune a classifier', subject: 'Model evaluation', station: 'model-evaluation',
    prompt: 'Move the threshold to decide which sample signals the model flags.',
    stops: ['Python', 'Model training', 'Model evaluation'], ink: '#48477d', tint: '#dad9f1', accent: '#efa988',
    mapPreviewStops: ['Python', 'Mathematics', 'Data preparation', 'Model training', 'Model evaluation', 'Deployment'],
    stationIds: ['python','model-training','model-evaluation'],
    poster: 'Pattern district', code: 'ML', origin: 'Train a model',
  },
};

