import { learningMapHandlers } from '../features/learning-map/mocks/handlers';
import { salaryHandlers } from '../features/salaries/mocks/handlers';

// The root only combines handlers; each feature owns its endpoint contract.
export const handlers = [...salaryHandlers, ...learningMapHandlers];
