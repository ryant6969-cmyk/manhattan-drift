// your saved progress first, then the game
import { open } from './keep.js';
open().catch(() => { }).finally(() => import('./main.js'));
