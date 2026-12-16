const PICO_ASSET_BASE = '/assets/pico_character_states';

export const PICO_STATES = Object.freeze({
  idle_hello: {
    id: 'idle_hello',
    folder: '01_idle_hello',
    label: 'Friendly Greeting',
    alt: 'Pico waves and smiles.',
    moodTone: 'warm',
  },
  pointing: {
    id: 'pointing',
    folder: '02_pointing',
    label: 'Guiding the Way',
    alt: 'Pico points toward the next step.',
    moodTone: 'guide',
  },
  thinking: {
    id: 'thinking',
    folder: '03_thinking',
    label: 'Thinking',
    alt: 'Pico looks up thoughtfully with a question bubble.',
    moodTone: 'curious',
  },
  progress_dashboard: {
    id: 'progress_dashboard',
    folder: '04_progress_dashboard',
    label: 'Progress Check',
    alt: 'Pico presents a dashboard with charts.',
    moodTone: 'analytics',
  },
  ai_coach: {
    id: 'ai_coach',
    folder: '05_ai_coach',
    label: 'Career Coach',
    alt: 'Pico explains an idea beside a laptop and AI bubble.',
    moodTone: 'coach',
  },
  celebrating: {
    id: 'celebrating',
    folder: '06_celebrating',
    label: 'Celebrating',
    alt: 'Pico jumps with raised wings and confetti.',
    moodTone: 'celebrate',
  },
  victory: {
    id: 'victory',
    folder: '07_victory',
    label: 'Milestone Victory',
    alt: 'Pico proudly holds a golden trophy.',
    moodTone: 'victory',
  },
  disappointed: {
    id: 'disappointed',
    folder: '08_disappointed',
    label: 'Needs Another Try',
    alt: 'Pico sits sadly ready to help you retry.',
    moodTone: 'support',
  },
  lets_go_running: {
    id: 'lets_go_running',
    folder: '09_lets_go_running',
    label: 'Ready to Sprint',
    alt: 'Pico runs energetically toward the next station.',
    moodTone: 'energetic',
  },
});

export const PICO_STATE_LIST = Object.values(PICO_STATES);

export const CAREER_ACCENTS = Object.freeze({
  frontend: { name: 'Frontend', code: 'FE', color: '#247c78', soft: '#e6f4f3' },
  backend: { name: 'Backend', code: 'BE', color: '#a32143', soft: '#f9e8ed' },
  devops: { name: 'DevOps', code: 'DO', color: '#b84b2b', soft: '#fbefe9' },
  ai: { name: 'AI / ML', code: 'ML', color: '#5151a6', soft: '#ededf9' },
});

const CAREER_STARTER_HINTS = Object.freeze({
  frontend: 'Start with HTML and CSS to structure and style pages before adding JavaScript interactivity.',
  backend: 'Start with Databases and SQL to model structured information and query real records.',
  devops: 'Start with Linux, then move into Docker and CI/CD to automate reliable deployments.',
  ai: 'Start with Python fundamentals before moving on to Model Training and Model Evaluation.',
});

export function toLearningMapPath(careerSlug) {
  return careerSlug === 'ai' ? 'ml-engineer' : careerSlug;
}

export function getPicoAssetUrls(stateId = 'idle_hello', size = 256) {
  const entry = PICO_STATES[stateId] || PICO_STATES.idle_hello;
  const resolution = size > 256 ? 512 : 256;
  const base = `${PICO_ASSET_BASE}/${entry.folder}`;
  return {
    webp: `${base}/SQUARE_WEBP/${entry.folder}_square_${resolution}x${resolution}.webp`,
    png: `${base}/SQUARE_PNG/${entry.folder}_square_${resolution}x${resolution}.png`,
    alt: entry.alt,
    label: entry.label,
  };
}

export const PICO_POKES = [
  { state: 'idle_hello', title: 'All aboard!', message: 'Pick any metro line and I will help you map your next skill.' },
  { state: 'pointing', title: 'Next stop ahead', message: 'Try clicking a station or testing a live sandbox to see how roles feel.' },
  { state: 'lets_go_running', title: 'Express mode!', message: 'Ready to sprint through a station quiz and verify what you learned?' },
  { state: 'ai_coach', title: 'Coach tip', message: 'Compare salaries alongside the learning map before locking in your track.' },
  { state: 'celebrating', title: 'High five!', message: 'Every verified station brings you one step closer to career confidence.' },
];

export function getPicoCoachPrompts(careerSlug) {
  const validCareer = careerSlug && CAREER_ACCENTS[careerSlug] ? careerSlug : null;
  const careerName = validCareer ? CAREER_ACCENTS[validCareer].name : null;
  const mapHref = validCareer ? `/learning-map?path=${toLearningMapPath(validCareer)}` : '/learning-map';

  return [
    {
      id: 'pick-line',
      question: 'Which tech line fits me?',
      answerState: 'ai_coach',
      title: 'Four lines, four strengths',
      answer: 'Frontend fits visual builders, Backend suits systems and APIs, DevOps powers reliable delivery, and AI / ML focuses on data and models.',
      action: { label: 'Compare all 4 careers', to: '/salaries/compare' },
    },
    {
      id: 'how-quizzes',
      question: 'How do station quizzes work?',
      answerState: 'lets_go_running',
      title: careerName ? `Verify ${careerName} skills` : 'Verify skills at each stop',
      answer: careerName
        ? `Open any station on your ${careerName} line, study the curated resources, and pass its quiz to verify your progress.`
        : 'Open any station on the Learning Map, study the curated resources, and pass its quiz to verify your progress and unlock recommendations.',
      action: { label: 'Learning Map', to: mapHref },
    },
    {
      id: 'salary-truth',
      question: 'Why are some salaries hidden?',
      answerState: 'progress_dashboard',
      title: 'No guesswork in numbers',
      answer: 'DevAtlas suppresses small survey cohorts instead of showing misleading averages. Check Sources to see exact definitions and limits.',
      action: { label: 'View sources', to: '/salaries/sources' },
    },
    {
      id: 'surprise-stop',
      question: 'Suggest a starting station',
      answerState: 'pointing',
      title: careerName ? `${careerName} starter stops` : 'Great starter stops',
      answer: (validCareer && CAREER_STARTER_HINTS[validCareer])
        || 'Start with HTML or CSS for Frontend, Databases or SQL for Backend, Docker for DevOps, or Python for AI / ML.',
      action: { label: 'Explore stations', to: validCareer ? mapHref : '/learning-map?path=frontend' },
    },
  ];
}

export const PICO_COACH_PROMPTS = getPicoCoachPrompts();

export function resolveCareerSlugFromRoute(pathname, searchParams) {
  const line = searchParams.get('line') || searchParams.get('path');
  if (line === 'ml-engineer' || line === 'ai-data' || line === 'ai') return 'ai';
  if (line && CAREER_ACCENTS[line]) return line;
  if (pathname.startsWith('/salaries/')) {
    const slug = pathname.split('/')[2];
    if (slug && CAREER_ACCENTS[slug]) return slug;
  }
  return null;
}

export function getRoutePicoScene({ pathname, search, isAuthenticated, userName, preferredCareerSlug = null }) {
  const params = new URLSearchParams(search || '');
  const urlCareerSlug = resolveCareerSlugFromRoute(pathname, params);
  const careerSlug = urlCareerSlug || (preferredCareerSlug && CAREER_ACCENTS[preferredCareerSlug] ? preferredCareerSlug : null);
  const careerName = careerSlug ? CAREER_ACCENTS[careerSlug].name : null;
  const mapCareerName = urlCareerSlug ? CAREER_ACCENTS[urlCareerSlug].name : null;
  const station = params.get('station');
  const firstName = userName?.trim().split(/\s+/)[0];

  if (pathname === '/' || pathname === '/home-preview') {
    if (isAuthenticated || pathname === '/home-preview') {
      const resolvedSlug = careerSlug || 'frontend';
      const resolvedName = CAREER_ACCENTS[resolvedSlug].name;
      return {
        state: 'progress_dashboard',
        careerSlug: resolvedSlug,
        title: firstName ? `Welcome back, ${firstName}` : 'Your station board is ready',
        message: careerName
          ? `Tracking your ${resolvedName} line. Click any stop to resume or verify your next skill.`
          : 'Pick a career line below to check your progress and jump to your next station.',
        tips: [
          `Use the To do filter on your ${resolvedName} board to find quizzes you haven’t passed yet.`,
          `Pass ${resolvedName} station quizzes to raise your overall map verification score.`,
          'Switch between Frontend, Backend, DevOps, and AI / ML anytime.',
        ],
        actions: [
          { label: 'Continue on map', to: `/learning-map?path=${toLearningMapPath(resolvedSlug)}` },
          { label: 'Career insights', to: `/salaries/${resolvedSlug}` },
        ],
      };
    }

    return {
      state: careerSlug ? 'pointing' : 'idle_hello',
      careerSlug: careerSlug || 'frontend',
      title: careerName ? `Exploring ${careerName} line` : 'Hi! I’m Pico, your DevAtlas guide',
      message: station
        ? `Checking out the ${station.replace(/-/g, ' ')} stop! Open it on the map or try the live sandbox below.`
        : 'Tap the 3D metro train, inspect stations on the map, or try a live coding sandbox!',
      tips: [
        'Click the 3D metro train in the hero to cycle through all 4 career lines.',
        'Click "Try live" in the map section for an interactive mini-sandbox.',
        'Every station links straight to curated learning resources.',
      ],
      actions: [
        { label: 'Learning Map', to: `/learning-map${careerSlug ? `?path=${toLearningMapPath(careerSlug)}` : ''}` },
        { label: 'Compare careers', to: '/salaries/compare' },
      ],
    };
  }

  if (pathname.startsWith('/learning-map/submissions') || pathname.startsWith('/learning-map/reviews')) {
    return {
      state: 'ai_coach',
      careerSlug,
      title: 'Community resources',
      message: 'Great learning stations grow from learners sharing clear docs, videos, and courses.',
      tips: [
        'Every submission is reviewed before appearing on a station.',
        'Include why a resource helped you so reviewers can approve it fast.',
      ],
      actions: [{ label: 'Learning Map', to: '/learning-map' }],
    };
  }

  if (pathname.startsWith('/learning-map')) {
    return {
      state: station ? 'lets_go_running' : 'pointing',
      careerSlug,
      title: station ? `Station: ${station.replace(/-/g, ' ')}` : mapCareerName ? `${mapCareerName} line` : 'All metro lines',
      message: station
        ? 'Review the learning outcomes and curated resources, then test yourself with the station quiz!'
        : 'Click any station node to see prerequisites, resources, and quizzes.',
      tips: [
        'Use the line filter pills at the top to highlight one career path.',
        'Shared transfer stations connect skills across multiple tech careers.',
        'Stuck on order? Open a station’s Prerequisite map to see what comes first.',
      ],
      actions: [
        { label: 'Compare salaries', to: '/salaries/compare' },
        { label: 'My journey home', to: '/' },
      ],
    };
  }

  if (pathname.startsWith('/salaries/compare')) {
    return {
      state: 'progress_dashboard',
      careerSlug,
      title: 'Side-by-side comparison',
      message: 'Compare median salaries, spread, and sample sizes across all four tech tracks.',
      tips: [
        'Switch survey years to see how sample sizes and medians changed.',
        'Insufficient cohorts stay labeled honestly instead of guessing.',
      ],
      actions: [
        { label: 'Deep analytics', to: '/salaries/analytics' },
        { label: 'View sources', to: '/salaries/sources' },
      ],
    };
  }

  if (pathname.startsWith('/salaries/sources')) {
    return {
      state: 'thinking',
      careerSlug,
      title: 'Methodology & data sources',
      message: 'Want to know how survey roles map to DevAtlas lines? Everything is documented right here.',
      tips: [
        'DevAtlas reports Global survey cohorts and never fabricates missing data.',
        'Check role mapping to see how survey titles align with our 4 lines.',
      ],
      actions: [
        { label: 'Open analytics', to: '/salaries/analytics' },
        { label: 'Learning Map', to: '/learning-map' },
      ],
    };
  }

  if (pathname.startsWith('/salaries')) {
    return {
      state: 'progress_dashboard',
      careerSlug: careerSlug || 'backend',
      title: careerName ? `${careerName} salary snapshot` : 'Career & salary analytics',
      message: 'Filter by year, country, role, or technology to inspect real market signals.',
      tips: [
        'Apply multiple filters to narrow down a specific technology or org size.',
        'Click "Show details" below any chart to inspect the exact table figures.',
      ],
      actions: [
        { label: 'Compare careers', to: '/salaries/compare' },
        { label: 'Learning Map', to: '/learning-map' },
      ],
    };
  }

  if (pathname.startsWith('/profile')) {
    return {
      state: 'ai_coach',
      careerSlug,
      title: 'Personalize your ticket',
      message: 'Keep your bio, experience level, and links updated to tailor your DevAtlas experience.',
      tips: [
        'Your first name appears in your personal Metro departure board.',
      ],
      actions: [{ label: 'Go to My Journey', to: '/' }],
    };
  }

  if (pathname.startsWith('/showcase')) {
    return {
      state: 'celebrating',
      careerSlug,
      title: 'Design system showcase',
      message: 'Try every shared control and preview all 9 of my character states below!',
      tips: [
        'Scroll down to the Pico Character States section to test every mood live.',
      ],
      actions: [{ label: 'Back home', to: '/' }],
    };
  }

  return {
    state: 'idle_hello',
    careerSlug,
    title: 'Need a hand?',
    message: 'Click me anytime for route tips, career guidance, or quick shortcuts.',
    tips: [
      'Explore the interactive Learning Map to verify your skills.',
      'Check Career Insights for real salary distributions.',
    ],
    actions: [
      { label: 'Home', to: '/' },
      { label: 'Learning Map', to: '/learning-map' },
    ],
  };
}
