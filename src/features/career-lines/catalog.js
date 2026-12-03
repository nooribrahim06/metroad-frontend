export const careerLines = [
  {
    slug: 'backend', learningLineSlug: 'backend', number: '01', name: 'Backend', role: 'Backend developer',
    color: 'var(--career-backend)', surveyRole: 'Developer, back-end',
    description: 'Build the systems, services, and data foundations behind the web.',
    focus: 'Systems · APIs · Databases',
  },
  {
    slug: 'frontend', learningLineSlug: 'frontend', number: '02', name: 'Frontend', role: 'Frontend developer',
    color: 'var(--career-frontend)', surveyRole: 'Developer, front-end',
    description: 'Turn ideas into thoughtful, accessible experiences people can use.',
    focus: 'Interfaces · Accessibility · Web platforms',
  },
  {
    slug: 'devops', learningLineSlug: 'devops', number: '03', name: 'DevOps', role: 'DevOps engineer',
    color: 'var(--career-devops)', surveyRole: 'DevOps engineer or professional',
    description: 'Connect development and operations to keep software running reliably.',
    focus: 'Infrastructure · Delivery · Reliability',
  },
  {
    slug: 'ai', learningLineSlug: 'ml-engineer', number: '04', name: 'AI / ML', role: 'AI / ML engineer',
    color: 'var(--career-ai)', surveyRole: 'AI/ML engineer',
    description: 'Work with data and models to build useful, intelligent applications.',
    focus: 'Data · Models · Applied machine learning',
  },
];

export const getCareerLine = (slug) => careerLines.find((career) => career.slug === slug);
