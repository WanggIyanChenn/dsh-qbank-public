import { registerType } from '../registry.js';
import single from './single.js';
import multi from './multi.js';
import short from './short.js';
import cloze from './cloze.js';
import order from './order.js';

for (const t of [single, multi, short, cloze, order]) registerType(t);
