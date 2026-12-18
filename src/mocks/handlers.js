import { learningMapHandlers } from '../features/learning-map/mocks/handlers';
import { salaryHandlers } from '../features/salaries/mocks/handlers';
import { profileHandlers } from '../features/profile/mocks/handlers';
import { cvExtractionHandlers } from '../features/cv-extraction/mocks/handlers';
import { adminHandlers } from '../features/admin/mocks/handlers';
import { jobsFixtureHandlers } from '../features/jobs/mocks/handlers';

// The root only combines handlers; each feature owns its endpoint contract.
export const handlers = [...salaryHandlers, ...profileHandlers, ...cvExtractionHandlers, ...learningMapHandlers, ...adminHandlers, ...jobsFixtureHandlers];
