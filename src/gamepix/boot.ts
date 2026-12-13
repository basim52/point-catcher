// Imported FIRST by main.tsx. In the GamePix build it hooks the SDK's pause/resume and starts
// tracking audio before any game module runs. In every other build it does nothing.
import { initGamePix } from '../lib/gamepixSdk';
import { IS_GAMEPIX } from './target';

if (IS_GAMEPIX) initGamePix();
