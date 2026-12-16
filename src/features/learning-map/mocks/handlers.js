import { upcomingMapHandlers } from './upcomingHandlers';
import { mapAdminHandlers } from './managementHandlers';

export const learningMapHandlers = [...upcomingMapHandlers, ...mapAdminHandlers];
