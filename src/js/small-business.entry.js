import { init as mouseFollow } from './mouse-follow.js';
import { init as reveal } from './reveal.js';
import { initDemos } from './sb-demos.js';
import { initNav, initTour } from './sb-nav.js';

mouseFollow('.project-card');
reveal('.project-card', 'visible');
initDemos();
initNav();
initTour();
