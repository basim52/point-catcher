import React, { useEffect } from 'react';
import { HeroAvatarSvg } from './CharacterArt';
import {
  MARIO_MINI_GAME_MAP,
  PARTY_CHARACTER_MAP,
  type MarioMiniGameId,
  type PartyCharacterId,
} from './types';

export interface MiniGameTutorialSpec {
  goalAr: string;
  goalEn: string;
  stepsAr: [string, string, string];
  stepsEn: [string, string, string];
  keysAr: string[];
  keysEn: string[];
  doAr: string;
  doEn: string;
  avoidAr: string;
  avoidEn: string;
}

export const MARIO_MINI_GAME_TUTORIALS: Record<MarioMiniGameId, MiniGameTutorialSpec> = {
  coin_block_bash: {
    goalAr: 'اضرب مربعات (؟) الذهبية من الأسفل لتجمع أكبر عدد من العملات والنجوم!',
    goalEn: 'Jump under golden ? blocks to pop out the most coins and stars!',
    stepsAr: [
      'تحرّك يميناً ويساراً للوقوف مباشرة تحت مربع (؟) الذهبي.',
      'اقفز لتضرب المربع برأسك فتتناثر العملات وتحسب لك نقاطاً فورية.',
      'تابع المربعات المضيئة باستمرار لتصنع سلسلة نقاط عالية.',
    ],
    stepsEn: [
      'Move left or right to stand directly beneath a glowing ? block.',
      'Jump to bash the block from below and pop out gold coins.',
      'Keep chaining glowing blocks to rack up a huge score.',
    ],
    keysAr: ['◀ ▶ أو A / D', 'مسافة / لمس للقفز'],
    keysEn: ['◀ ▶ or A / D', 'Space / Tap to Jump'],
    doAr: 'اضرب مربعات ؟ الذهبية والنجوم (+نقاط مضاعفة)',
    doEn: 'Bash golden ? blocks & Stars (+bonus points)',
    avoidAr: 'تجنّب المربعات الحمراء الشائكة لأنها تعطّلك وتخصم نقاطاً',
    avoidEn: 'Avoid red spike blocks — they stun you and cost points',
  },
  pipe_sprint: {
    goalAr: 'اقفز فوق الأنابيب الخضراء أثناء الركض واجمع نجوم السرعة!',
    goalEn: 'Hurdle green warp pipes at full speed and grab speed stars!',
    stepsAr: [
      'بطلك يركض للأمام تلقائياً — ركّز تماماً على توقيت القفز.',
      'اضغط للقفز قبل الوصول لكل أنبوب أخضر، واضغط مرة ثانية بالهواء للقفزة المزدوجة.',
      'التقط النجوم والعملات المعلّقة فوق الأنابيب لمضاعفة رصيدك.',
    ],
    stepsEn: [
      'Your hero sprints automatically — focus on crisp jump timing.',
      'Tap to jump over green pipes, and tap again mid-air for a double jump.',
      'Snag stars and coins floating above pipes to boost your score.',
    ],
    keysAr: ['مسافة / ▲', 'لمس الشاشة (قفزة مزدوجة)'],
    keysEn: ['Space / ▲', 'Tap Screen (Double Jump)'],
    doAr: 'القفز النظيف فوق الأنابيب وجمع النجوم بالهواء',
    doEn: 'Clean pipe hurdles & mid-air Star pickups',
    avoidAr: 'الاصطدام بالأنابيب الخضراء يبطئك ويوقف سلسلتك',
    avoidEn: 'Crashing into pipes slows you down and breaks streaks',
  },
  star_rain_catch: {
    goalAr: 'التقط النجوم والعملات المتساقطة من السماء وتفادَ القنابل والصخور!',
    goalEn: 'Catch falling Super Stars and coins while dodging bombs and stones!',
    stepsAr: [
      'حرّك بطلك يميناً ويساراً أسفل الشاشة بسرعة ومرونة.',
      'اتجه نحو النجوم الخارقة والعملات اللامعة لالتقاطها قبل سقوطها.',
      'ابتعد فوراً عن قنابل بوب-أومب السوداء وصخور ثومب الثقيلة.',
    ],
    stepsEn: [
      'Slide your hero left and right quickly along the bottom.',
      'Catch glowing Super Stars and gold coins before they hit the ground.',
      'Dodge dark Bob-ombs and heavy Thwomp stones at all costs.',
    ],
    keysAr: ['◀ ▶ أو A / D', 'السحب بالإصبع يمين ويسار'],
    keysEn: ['◀ ▶ or A / D', 'Drag Left & Right'],
    doAr: 'النجوم الخارقة الذهبية تمنحك أكبر عدد نقاط',
    doEn: 'Golden Super Stars award the highest points',
    avoidAr: 'قنابل بوب-أومب وصخور ثومب تخصم من نقاطك',
    avoidEn: 'Bob-ombs and Thwomp stones deduct points on hit',
  },
  cloud_tower_climb: {
    goalAr: 'اصعد أعلى برج السحاب بالقفز من سحابة لأخرى وجمع العملات!',
    goalEn: 'Climb as high as possible bouncing from cloud to cloud!',
    stepsAr: [
      'بطلك يقفز تلقائياً كلما هبط على سحابة.',
      'وجّه بطلك يميناً ويساراً أثناء الصعود لتهبط على السحابة التالية.',
      'مرّ عبر حلقات العملات والنجوم لزيادة ارتفاعك ونقاطك بسرعة.',
    ],
    stepsEn: [
      'Your hero bounces upward automatically on every cloud.',
      'Steer left and right in mid-air to land safely on higher clouds.',
      'Pass through coin rings and stars for extra height and score.',
    ],
    keysAr: ['◀ ▶ أو A / D', 'اسحب للتوجيه (قفز تلقائي)'],
    keysEn: ['◀ ▶ or A / D', 'Drag to Steer (Auto-Bounce)'],
    doAr: 'السحابات النطاطة وحلقات النجوم تدفعك لأعلى سريعاً',
    doEn: 'Spring clouds & Star rings launch you higher fast',
    avoidAr: 'لا تسقط في الفراغ بين السحب حتى لا تخسر الارتفاع',
    avoidEn: 'Do not fall through gaps between clouds',
  },
  balloon_pump_burst: {
    goalAr: 'انفخ بالونات باوزر بسرعة لتفجير أكبر عدد منها قبل انتهاء الوقت!',
    goalEn: 'Pump Bowser balloons fast to burst as many as you can!',
    stepsAr: [
      'اضغط زر «نفخ» أو المسافة بسرعة متواصلة لتكبير البالون.',
      'راقب عدّاد الحرارة — إذا اقترب من الأحمر توقف نصف ثانية ليبرد.',
      'كل بالون ينفجر يمنحك نقاطاً ضخمة ويظهر بالون جديد فوراً.',
    ],
    stepsEn: [
      'Tap the Pump button or Space rapidly to inflate the balloon.',
      'Watch the heat gauge — pause briefly before it hits red to cool down.',
      'Every balloon burst gives huge points and spawns the next one.',
    ],
    keysAr: ['زر النفخ على الشاشة', 'مفتاح المسافة (Space)'],
    keysEn: ['On-Screen Pump Button', 'Spacebar Rapid Tap'],
    doAr: 'إيقاع ضغط سريع ومنتظم قبل وصول الحرارة للحد الأقصى',
    doEn: 'Fast steady pumping right below the overheat line',
    avoidAr: 'سخونة المنفاخ الكاملة تعطل الضغط لثوانٍ ثمينة',
    avoidEn: 'Overheating locks the pump for precious seconds',
  },
  lava_bridge_dash: {
    goalAr: 'تحرّك فوق بلاطات الحمم قبل أن تتشقق وتغرق واجمع زهور النار والنجوم!',
    goalEn: 'Keep moving across crumbling lava tiles while grabbing Fire Flowers & Stars!',
    stepsAr: [
      'كل بلاطة تقف عليها تبدأ بالتشقق والاهتزاز ثم تسقط في الحمم.',
      'لا تتوقف في مكان واحد — انتقل دائماً إلى البلاطات السليمة المجاورة.',
      'التقط زهور النار والنجوم الظاهرة فوق البلاط لرفع رصيدك.',
    ],
    stepsEn: [
      'Every tile you step on cracks and sinks into the lava behind you.',
      'Never stand still — keep dashing onto solid neighboring tiles.',
      'Grab Fire Flowers and Super Stars on tiles for big points.',
    ],
    keysAr: ['الأسهم / WASD', 'السحب بالإصبع في كل الاتجاهات'],
    keysEn: ['Arrows / WASD', 'Touch-Drag Anywhere'],
    doAr: 'التنقل المستمر وجمع النجوم وزهور النار',
    doEn: 'Keep moving and snag Stars & Fire Flowers',
    avoidAr: 'الوقوف طويلاً على بلاطة متشققة أو السقوط في الحمم',
    avoidEn: 'Lingering on cracked tiles or falling into molten lava',
  },
  whack_goomba: {
    goalAr: 'اضغط بسرعة على الغومبا والفطر الذهبي الخارجة من الـ 9 أنابيب!',
    goalEn: 'Whack Goombas and Golden Mushrooms popping out of the 9 pipes!',
    stepsAr: [
      'راقب الأنابيب الـ 9 — ستخرج منها شخصيات غومبا وفطر ذهبي بسرعة.',
      'اضغط فوراً على الغومبا أو الفطر الذهبي قبل أن يختبئ مجدداً.',
      'توقف ولا تلمس أي قنبلة بوب-أومب تخرج من الأنابيب!',
    ],
    stepsEn: [
      'Watch all 9 pipes as Goombas and Golden Mushrooms pop up.',
      'Tap them quickly (or press keys 1–9) before they duck back down.',
      'Hold your tap whenever a dark Bob-omb appears!',
    ],
    keysAr: ['اللمس / النقر على الأنابيب', 'مفاتيح الأرقام 1 – 9'],
    keysEn: ['Tap / Click Pipes', 'Number Keys 1 – 9'],
    doAr: 'الفطر الذهبي يعطي نقاطاً مضاعفة والغومبا يرفع سلسلتك',
    doEn: 'Golden Mushrooms give bonus points & Goombas build combos',
    avoidAr: 'لا تضرب القنابل أبداً لأنها تخصم نقاطك فوراً',
    avoidEn: 'Never hit Bob-ombs — they explode and deduct points',
  },
  mushroom_memory: {
    goalAr: 'احفظ أماكن النجوم أثناء الوميض ثم افتح كل مربعات النجوم بدقة!',
    goalEn: 'Memorize the Star panels during the flash, then tap every Star!',
    stepsAr: [
      'في بداية كل لوحة ستظهر أماكن النجوم والقنابل لثانيتين — ركّز جيداً!',
      'بعد اختفاء اللوحة، اضغط على المربعات التي كانت تحتوي على النجوم.',
      'إكمال كل النجوم في اللوحة يمنحك مكافأة وينقلك للوحة جديدة.',
    ],
    stepsEn: [
      'At the start of each board, Stars flash briefly — memorize their spots!',
      'Once hidden, tap every panel that concealed a Super Star.',
      'Clearing a full board awards a big bonus and starts the next round.',
    ],
    keysAr: ['اللمس / النقر على المربعات'],
    keysEn: ['Tap / Click Memory Panels'],
    doAr: 'فتح جميع النجوم بدون أخطاء يعطيك مكافأة لوحة كاملة',
    doEn: 'Finding all Stars cleanly awards a full-board bonus',
    avoidAr: 'تجنّب فتح المربعات التي كانت تحتوي قنابل',
    avoidEn: 'Avoid tapping panels that hid bombs',
  },
  fireball_duel: {
    goalAr: 'صوّب وأطلق كرات النار على أهداف الكوبا والنجوم المتحركة!',
    goalEn: 'Aim and fire Mario Fireballs at moving Koopa targets and stars!',
    stepsAr: [
      'وجّه التصويب نحو الأهداف المتحركة باللمس أو بتحريك الفأرة.',
      'اضغط لإطلاق كرة النار بدقة نحو الأهداف والحلقات الذهبية.',
      'الإصابات المتتالية ترفع مضاعف السلسلة وتزيد نقاطك سريعاً.',
    ],
    stepsEn: [
      'Aim at the moving targets by moving your mouse or tapping the screen.',
      'Fire Mario Fireballs at Koopa targets and golden star rings.',
      'Consecutive hits raise your combo multiplier for huge scores.',
    ],
    keysAr: ['لمس الشاشة للتصويب والإطلاق', 'الفأرة + النقر'],
    keysEn: ['Tap Screen to Aim & Fire', 'Mouse Aim + Click'],
    doAr: 'إصابة الأهداف الذهبية والنجوم المتتالية بدون إضاعة',
    doEn: 'Hitting golden targets & chaining streaks without misses',
    avoidAr: 'تجنّب إطلاق النار على الأهداف الحمراء المفخخة',
    avoidEn: 'Watch out for decoy red hazard targets',
  },
  boo_red_light: {
    goalAr: 'اركض نحو علم النجمة عندما ينام الشبح بو، وتجمّد فوراً عندما يلتفت!',
    goalEn: 'Sprint to the Star Flag while Boo sleeps — freeze when Boo looks!',
    stepsAr: [
      'عندما يكون الشبح بو نائماً والضوء أخضر، اضغط باستمرار للركض بأقصى سرعة.',
      'انتبه لإشارة التحذير الصفراء قبل التفات الشبح بو.',
      'ارفع إصبعك فوراً وتجمّد عندما يتحول الضوء للأحمر ويلتفت الشبح!',
    ],
    stepsEn: [
      'While Boo sleeps (Green Light), hold down to sprint toward the Star Flag.',
      'Watch the yellow warning cue right before Boo turns around.',
      'Release immediately and FREEZE when Boo looks back (Red Light)!',
    ],
    keysAr: ['اضغط باستمرار على زر الركض', 'أو استمر بالضغط على مسافة (Space)'],
    keysEn: ['Hold Run Button / Screen', 'or Hold Spacebar'],
    doAr: 'التقدم السريع أثناء الضوء الأخضر والوصول لعلم النجمة',
    doEn: 'Sprinting cleanly on Green Light & reaching the Star Flag',
    avoidAr: 'الحركة أثناء نظر الشبح بو ترجعك للخلف وتفقدك وقتاً',
    avoidEn: 'Moving while Boo watches pushes you back',
  },
  count_toads: {
    goalAr: 'عدّ فطر تودي المار على المسرح بدقة واختر الرقم الصحيح بسرعة!',
    goalEn: 'Count every Toad crossing the stage and pick the exact number fast!',
    stepsAr: [
      'راقب الموكب العابر على المسرح وعدّ شخصيات «فطر تودي» فقط.',
      'لا تخلط بين تودي والشخصيات الأخرى التي تمر للتشتيت.',
      'اضغط على الرقم الصحيح فور ظهور الخيارات لتحصل على نقاط السرعة.',
    ],
    stepsEn: [
      'Watch the parade closely and count ONLY the Toads crossing the stage.',
      'Ignore decoy characters marching in the parade.',
      'Tap the exact number right away for a speed bonus.',
    ],
    keysAr: ['اضغط على الرقم الصحيح'],
    keysEn: ['Tap the Exact Count Option'],
    doAr: 'الإجابة الصحيحة السريعة تمنحك نقاطاً إضافية',
    doEn: 'Fast accurate answers earn speed bonus points',
    avoidAr: 'التخمين الخاطئ يضيّع نقاط الجولة',
    avoidEn: 'Wrong guesses forfeit points for that wave',
  },
  brick_smash_rush: {
    goalAr: 'كسّر قوالب الطوب اللامعة بأسرع ما يمكن لكشف النجوم والعملات!',
    goalEn: 'Smash glowing brick blocks fast to uncover Stars and Mega Coins!',
    stepsAr: [
      'اضغط بسرعة متواصلة على قوالب الطوب اللامعة والذهبية في الشبكة.',
      'الطوب الذهبي والنجوم المخفية تعطي نقاطاً أعلى بكثير.',
      'كلما كسّرت لوحة كاملة ظهرت لوحة طوب جديدة فوراً.',
    ],
    stepsEn: [
      'Tap glowing and golden brick blocks across the grid rapidly.',
      'Golden bricks and hidden Stars pay out huge bonus points.',
      'Clearing a grid instantly spawns a fresh treasure wall.',
    ],
    keysAr: ['لمس / نقر سريع على الطوب'],
    keysEn: ['Rapid Tap / Click on Bricks'],
    doAr: 'ركّز أولاً على الطوب الذهبي اللامع للنجوم المضاعفة',
    doEn: 'Prioritize sparkling golden bricks for Star bursts',
    avoidAr: 'تجنّب الطوب الشائك الداكن لأنه يبطئ إيقاعك',
    avoidEn: 'Avoid dark spiked blocks that slow your streak',
  },
  bullet_bill_dodge: {
    goalAr: 'تفادَ صواريخ المدافع فوق سطح السفينة الطائرة واجمع النجوم والدروع!',
    goalEn: 'Dodge airship Bullet Bills while collecting Stars and Shield Bubbles!',
    stepsAr: [
      'راقب خطوط الليزر الحمراء — إنها تحذرك من مسار الصاروخ قبل إطلاقه.',
      'حرّك بطلك بسرعة بعيداً عن خط الليزر قبل مرور الصاروخ.',
      'التقط فقاعات الدرع وصناديق النجوم لحماية نفسك وزيادة النقاط.',
    ],
    stepsEn: [
      'Watch the red laser sightlines — they telegraph every incoming cannon shot.',
      'Move out of the laser lane before the Bullet Bill blasts across.',
      'Grab Shield Bubbles and Star Crates for safety and big points.',
    ],
    keysAr: ['الأسهم / WASD', 'السحب بالإصبع فوق السفينة'],
    keysEn: ['Arrows / WASD', 'Touch-Drag on Airship Deck'],
    doAr: 'جمع النجوم والبقاء بدون إصابة يرفع نقاطك باستمرار',
    doEn: 'Snagging Stars & staying unhit builds continuous score',
    avoidAr: 'خطوط الليزر الحمراء وصواريخ المدافع المباشرة',
    avoidEn: 'Red laser paths and direct Bullet Bill impacts',
  },
  coin_magnet_maze: {
    goalAr: 'اجمع عملات المتاهة واستخدم الأنابيب الجانبية واطرد الأشباح بالنجمة!',
    goalEn: 'Collect maze coins, zip through Warp Tunnels, and chase Ghosts with Stars!',
    stepsAr: [
      'تنقّل داخل ممرات الطوب واجمع العملات الذهبية في طريقك.',
      'استخدم أنابيب النقل على جانبي المتاهة للهروب السريع والانتقال للجهة الأخرى.',
      'التقط النجمة الخارقة لتصبح خارقاً وتطارد الأشباح لنقاط ضخمة!',
    ],
    stepsEn: [
      'Navigate the brick corridors grabbing gold coins along the way.',
      'Use side Warp Pipes to teleport across the maze and escape Ghosts.',
      'Grab a Super Star to power up and chomp Ghosts for massive points!',
    ],
    keysAr: ['الأسهم / WASD', 'السحب بالإصبع لتغيير الاتجاه'],
    keysEn: ['Arrows / WASD', 'Swipe / Drag to Turn'],
    doAr: 'النجمة الخارقة + مطاردة الأشباح + إكمال ممرات العملات',
    doEn: 'Super Stars + chasing Ghosts + clearing coin corridors',
    avoidAr: 'لمس الأشباح قبل التقاط النجمة الخارقة',
    avoidEn: 'Touching Ghosts without a Super Star active',
  },
  paint_tiles_party: {
    goalAr: 'اركض فوق البلاطات لتلوين أكبر مساحة بلون بطلك قبل نهاية الوقت!',
    goalEn: 'Run over floor tiles to paint the biggest area in your hero color!',
    stepsAr: [
      'تحرّك في جميع الاتجاهات — كل بلاطة تدوس عليها تتلون بلون بطلك.',
      'حاول إكمال صفوف أو مناطق متصلة لتحصل على مكافآت نقاط إضافية.',
      'التقط النجوم الذهبية التي تظهر على الأرض لرشّ مساحة أكبر دفعة واحدة!',
    ],
    stepsEn: [
      'Run in all directions — every tile you step on paints in your color.',
      'Complete full rows and large zones for extra turf bonuses.',
      'Pick up Super Stars to paint extra tiles and rack up points!',
    ],
    keysAr: ['الأسهم / WASD', 'السحب بالإصبع لتحريك بطلك'],
    keysEn: ['Arrows / WASD', 'Touch-Drag to Move'],
    doAr: 'تلوين البلاطات الفارغة وإكمال الصفوف الكاملة',
    doEn: 'Painting fresh tiles & completing full rows',
    avoidAr: 'إضاعة الوقت بالركض فوق بلاطات سبق تلوينها',
    avoidEn: 'Wasting time running over already-painted tiles',
  },
  star_rhythm_beat: {
    goalAr: 'اضغط على الزر الملون الصحيح لحظة وصول النوتة إلى حلقة النجمة الذهبية!',
    goalEn: 'Hit the matching color pad right as the note crosses the golden ring!',
    stepsAr: [
      'تابع النوتات الملونة وهي تنزل في المسارات الأربعة نحو الأسفل.',
      'اضغط الزر المطابق (أو A / S / D / F) فور ملامسة النوتة للحلقة الذهبية.',
      'كل ضغطة «مثالية» متتالية تضاعف نقاطك بشكل كبير!',
    ],
    stepsEn: [
      'Watch the colored star notes drop down the 4 rhythm lanes.',
      'Tap the matching pad (or keys A S D F) right inside the golden ring.',
      'Chaining Perfect hits multiplies your score rapidly!',
    ],
    keysAr: ['الأزرار الملونة الـ 4', 'مفاتيح A · S · D · F'],
    keysEn: ['4 Color Beat Pads', 'Keys A · S · D · F'],
    doAr: 'التوقيت الدقيق داخل الحلقة الذهبية (ضربة مثالية!)',
    doEn: 'Spot-on timing inside the golden ring (Perfect!)',
    avoidAr: 'الضغط المبكر جداً أو المتأخر يقطع سلسلة الإيقاع',
    avoidEn: 'Pressing too early or too late breaks your combo',
  },
  cheep_fishing: {
    goalAr: 'انتظر وميض «اسحب الآن!» واسحب السنارة فوراً لصيد السمك الذهبي!',
    goalEn: 'Wait for the golden BITE! flash and reel in Golden Cheep-Cheeps!',
    stepsAr: [
      'راقب طوافة الصيد في الماء بهدوء ولا تسحب قبل الإشارة.',
      'بمجرد ظهور الوميض الذهبي «اسحب الآن!»، اضغط زر السحب أو المسافة فوراً.',
      'كلما كانت استجابتك أسرع اصطدت أسماكاً ذهبية وصناديق كنز أثمن!',
    ],
    stepsEn: [
      'Watch the bobber calmly — do not yank before the signal.',
      'The instant the golden BITE! flash appears, hit Reel or Space.',
      'Faster reflexes reel in Golden Cheep-Cheeps and treasure chests!',
    ],
    keysAr: ['زر «اسحب!» على الشاشة', 'مفتاح المسافة (Space)'],
    keysEn: ['On-Screen Reel Button', 'Spacebar'],
    doAr: 'السحب الفوري لحظة الوميض الذهبي',
    doEn: 'Instant yank right on the golden bite flash',
    avoidAr: 'السحب المبكر قبل الإشارة يخيف السمكة ويضيع المحاولة',
    avoidEn: 'Reeling too early scares the fish away',
  },
  penguin_ice_slide: {
    goalAr: 'انزلق عبر حلقات النجوم على الجبل الجليدي وتفادَ رجال الثلج والصخور!',
    goalEn: 'Carve down the icy slope through Star Gates while dodging snowmen!',
    stepsAr: [
      'وجّه بطلك يميناً ويساراً أثناء الانزلاق السريع على الجليد.',
      'مرّ داخل بوابات وحلقات النجوم الذهبية لكسب نقاط عالية.',
      'ابتعد عن رجال الثلج والصخور الجليدية في منتصف المنحدر.',
    ],
    stepsEn: [
      'Steer left and right smoothly as you carve down the ice track.',
      'Pass right through glowing Star Gates and coin lines for big points.',
      'Weave around snowmen and icy boulders blocking the slope.',
    ],
    keysAr: ['◀ ▶ أو A / D', 'اللمس والسحب للتزلج'],
    keysEn: ['◀ ▶ or A / D', 'Touch & Drag to Carve'],
    doAr: 'المرور عبر حلقات النجوم الذهبية المتتالية',
    doEn: 'Chaining golden Star Gates down the slope',
    avoidAr: 'الاصطدام برجال الثلج والصخور يبطئ تزلجك',
    avoidEn: 'Hitting snowmen or boulders slows your run',
  },
  shell_soccer_kick: {
    goalAr: 'سدد صدفات الكوبا داخل المرمى المتحرك وتجاوز الحارس الآلي!',
    goalEn: 'Kick Koopa Shells into the moving goal past the keeper!',
    stepsAr: [
      'راقب سهم التصويب المتحرك وحركة الحارس أمام المرمى.',
      'اضغط على الشاشة أو المسافة في اللحظة التي يتجه فيها السهم نحو الزاوية الفارغة.',
      'الصدفات الحمراء والزوايا الصعبة تمنحك نقاط أهداف مضاعفة!',
    ],
    stepsEn: [
      'Track the sweeping aim arrow and the sliding goalkeeper.',
      'Tap the screen or press Space when the arrow points to an open corner.',
      'Red shells and clean corner goals score bonus points!',
    ],
    keysAr: ['لمس الشاشة للتسديد', 'مفتاح المسافة (Space)'],
    keysEn: ['Tap Screen to Kick', 'Spacebar'],
    doAr: 'التسديد في الزاوية البعيدة عن الحارس لبناء سلسلة أهداف',
    doEn: 'Aiming for open corners to build a goal streak',
    avoidAr: 'التسديد مباشرة نحو الحارس يصد الكرة',
    avoidEn: 'Shooting straight into the keeper gets blocked',
  },
  fire_bar_jump: {
    goalAr: 'اقفز فوق حبل النار الدوار في قلعة باوزر وكلما صمدت تضاعفت النقاط!',
    goalEn: 'Jump cleanly over the spinning Castle Fire-Bar as it speeds up!',
    stepsAr: [
      'راقب دوران حبل النار — كلما اقترب من قدمي بطلك استعد للقفز.',
      'اضغط المسافة أو المس الشاشة للقفز فوق اللهب في الوقت المناسب.',
      'مع كل قفزة ناجحة تزيد السرعة وتكسب نقاطاً أعلى!',
    ],
    stepsEn: [
      'Watch the spinning Fire-Bar — get ready as it sweeps toward your hero.',
      'Tap the screen or press Space to leap cleanly over the flames.',
      'Every successful jump speeds up the bar and boosts your points!',
    ],
    keysAr: ['مسافة / ▲', 'لمس الشاشة للقفز'],
    keysEn: ['Space / ▲', 'Tap Screen to Jump'],
    doAr: 'قفزات متتالية نظيفة دون لمس النار',
    doEn: 'Clean consecutive jumps without touching fire',
    avoidAr: 'لمس شريط النار يصعقك ويوقف سلسلتك',
    avoidEn: 'Touching the Fire-Bar stuns you and resets your streak',
  },
  hammer_nail_bash: {
    goalAr: 'اضرب بالمطرقة لحظة وصول المؤشر للمنطقة الذهبية بالوسط!',
    goalEn: 'Slam the Golden Hammer right when the needle hits the gold center!',
    stepsAr: [
      'راقب المؤشر وهو يتحرك ذهاباً وإياباً فوق شريط القوة.',
      'اضغط زر الضرب أو المسافة تماماً عندما يمر المؤشر فوق المنطقة الذهبية.',
      'الضربات المثالية المتتالية ترفع نقاطك أضعافاً مضاعفة!',
    ],
    stepsEn: [
      'Watch the needle swing back and forth across the power bar.',
      'Tap Slam or Space right inside the golden sweet spot in the center.',
      'Chaining Perfect slams skyrockets your score!',
    ],
    keysAr: ['زر الضرب على الشاشة', 'مفتاح المسافة (Space)'],
    keysEn: ['On-Screen Slam Button', 'Spacebar'],
    doAr: 'إصابة المنطقة الذهبية بالمنتصف (ضربة مثالية!)',
    doEn: 'Landing dead-center in the golden zone (Perfect!)',
    avoidAr: 'الضرب خارج المنطقة الملونة يعطي نقاطاً ضعيفة',
    avoidEn: 'Missing the colored zone scores very little',
  },
  mushroom_color_dash: {
    goalAr: 'شاهد لون العلم المرفوع واضغط فوراً على جزيرة الفطر المطابقة!',
    goalEn: 'Match the raised flag color and jump onto that Toadstool fast!',
    stepsAr: [
      'انتبه إلى لون العلم الذي يرتفع في أعلى اللوحة.',
      'اضغط بأسرع وقت على جزيرة الفطر التي تحمل نفس اللون تماماً.',
      'ستغرق الجزر الأخرى — السرعة والدقة تمنحك نقاطاً عالية!',
    ],
    stepsEn: [
      'Spot the color of the flag raised at the top of the board.',
      'Tap the matching Toadstool island as quickly as possible.',
      'All other mushrooms sink — fast accurate picks score big!',
    ],
    keysAr: ['اللمس / النقر على الفطر المطابق'],
    keysEn: ['Tap / Click Matching Toadstool'],
    doAr: 'القفز السريع للون الصحيح فور رفع العلم',
    doEn: 'Instant jumps to the matching flag color',
    avoidAr: 'اختيار لون خاطئ يُغرقك ويخصم نقاط الجولة',
    avoidEn: 'Picking the wrong color drops you in the water',
  },
  bob_omb_pass: {
    goalAr: 'اضغط الرموز الثلاثة الظاهرة على القنبلة بالترتيب لتمريرها قبل الانفجار!',
    goalEn: 'Tap the 3 safety symbols shown on the Bob-omb in order before BOOM!',
    stepsAr: [
      'انظر إلى الرموز الثلاثة المطلوبة فوق قنبلة بوب-أومب.',
      'اضغط نفس الرموز بالترتيب الصحيح من اليسار لليمين بأقصى سرعة.',
      'إتمام الترتيب يمرر القنبلة ويكسبك نقاطاً قبل نفاد الفتيل!',
    ],
    stepsEn: [
      'Read the 3 target symbols shown on the ticking Bob-omb.',
      'Tap those exact symbols in order as fast as you can.',
      'Completing the code passes the bomb safely for big points!',
    ],
    keysAr: ['اضغط أزرار الرموز بالترتيب'],
    keysEn: ['Tap Symbol Buttons in Order'],
    doAr: 'إكمال التمرير بسرعة قبل قِصَر الفتيل',
    doEn: 'Fast clean relays while plenty of fuse remains',
    avoidAr: 'الضغط على رمز خاطئ أو التأخر حتى انفجار القنبلة',
    avoidEn: 'Wrong symbols or letting the fuse burn out',
  },
  sky_balloon_pop: {
    goalAr: 'حلّق بمنطاد النجوم عبر الحلقات الذهبية وفرقع بالونات العملات!',
    goalEn: 'Fly your Star Balloon through golden rings and pop coin balloons!',
    stepsAr: [
      'استمر باللمس أو استخدم الأسهم للارتفاع والهبوط بسلاسة في السماء.',
      'مرّ عبر الحلقات الذهبية وفرقع بالونات العملات لزيادة نقاطك.',
      'تفادَ الغيوم الرعدية الشائكة لأنها تهز المنطاد وتخصم نقاطاً.',
    ],
    stepsEn: [
      'Hold screen or use Arrows/WASD to float up and steer smoothly.',
      'Fly through golden rings and pop coin balloons for points.',
      'Weave past dark spiky storm clouds along the skyway.',
    ],
    keysAr: ['الأسهم / WASD', 'اللمس للتحليق والتوجيه'],
    keysEn: ['Arrows / WASD', 'Hold & Steer to Fly'],
    doAr: 'الحلقات الذهبية وبالونات النجوم المتتالية',
    doEn: 'Golden sky rings & coin balloon clusters',
    avoidAr: 'الغيوم الشائكة والبرق في السماء',
    avoidEn: 'Spiky storm clouds that knock you back',
  },
  crown_castle_sprint: {
    goalAr: 'حرّك الدرع الذهبي لترتد صدفة الكوبا وتحطّم طوب القلعة وتاج باوزر!',
    goalEn: 'Slide your Royal Paddle to bounce Koopa Shells and shatter Bowser’s Crown!',
    stepsAr: [
      'حرّك الدرع الذهبي أسفل الشاشة لتستقبل صدفة الكوبا المرتدة.',
      'وجّه الارتداد نحو طوب القلعة الملون ونحو تاج باوزر المعلّق بالأعلى.',
      'لا تدع الصدفة تسقط أسفل الدرع وحطّم أكبر قدر من الطوب والنجوم!',
    ],
    stepsEn: [
      'Slide your Royal Paddle along the bottom to rebound Koopa Shells.',
      'Aim bounces into Castle Bricks and Bowser’s floating Crown Boss.',
      'Keep the shell in play to drop Stars and rack up huge combos!',
    ],
    keysAr: ['◀ ▶ أو A / D', 'اللمس والسحب لتحريك الدرع'],
    keysEn: ['◀ ▶ or A / D', 'Touch & Drag Paddle'],
    doAr: 'إصابة تاج باوزر والطوب الذهبي لسقوط النجوم',
    doEn: 'Hitting Bowser’s Crown & gold bricks for Star drops',
    avoidAr: 'سقوط الصدفة أسفل الدرع يضيّع سلسلتك',
    avoidEn: 'Letting the shell fall past your paddle',
  },
  kart_drift_3d: {
    goalAr: 'سابق عبر 5 عوالم ثلاثية الأبعاد واجمع النجوم وتفادَ العوائق والموز!',
    goalEn: 'Race through 5 3D Worlds grabbing Stars while dodging obstacles!',
    stepsAr: [
      'وجّه سيارتك يميناً ويساراً على المضمار ثلاثي الأبعاد عبر الأسهم أو السحب.',
      'اقفز فوق الحواجز وقشر الموز وصدفات الكوبا بضغط المسافة أو اللمس.',
      'التقط العملات والنجوم الذهبية وسهام التسريع لتتقدم بأقصى سرعة!',
    ],
    stepsEn: [
      'Steer your 3D kart left and right across the track with Arrows or drag.',
      'Hop over barricades, bananas, and Koopa shells using Space or Tap.',
      'Hit boost pads and collect gold coins & Stars to surge ahead!',
    ],
    keysAr: ['◀ ▶ أو السحب للتوجيه', 'مسافة / لمس للقفز'],
    keysEn: ['◀ ▶ or Drag to Steer', 'Space / Tap to Hop'],
    doAr: 'النجوم الذهبية ومناطق التسريع لتعزيز النقاط',
    doEn: 'Gold Stars & turbo pads for top speed and points',
    avoidAr: 'الحواجز والبراميل وقشر الموز تبطئ سيارتك',
    avoidEn: 'Barricades, barrels & bananas spin out your kart',
  },
  sky_island_hop_3d: {
    goalAr: 'اقفز بين جزر السماء ثلاثية الأبعاد والفطر النطاط واجمع حلقات النجوم!',
    goalEn: 'Leap across floating 3D sky islands & bounce pads to grab Star Rings!',
    stepsAr: [
      'تحرّك بحرية فوق الجزر العائمة نحو العملات وحلقات النجوم.',
      'اضغط المسافة أو المس للقفز بين الجزر (ويمكنك القفز مرتين بالهواء!).',
      'استفد من الفطر النطاط للوصول السريع إلى النجوم العالية.',
    ],
    stepsEn: [
      'Move across floating 3D islands toward glowing coins and Star Rings.',
      'Press Space or Tap to leap gaps (Double Jump works mid-air!).',
      'Use Mushroom Bounce Pads to reach high Star Rings effortlessly.',
    ],
    keysAr: ['الأسهم / السحب للحركة', 'مسافة / لمس (قفزة مزدوجة)'],
    keysEn: ['Arrows / Drag to Move', 'Space / Tap (Double Jump)'],
    doAr: 'حلقات النجوم والفطر النطاط تمنحك أعلى النقاط',
    doEn: 'Star Rings & Mushroom Bounce Pads award top points',
    avoidAr: 'لا تسقط من حواف الجزر العائمة إلى الفراغ',
    avoidEn: 'Watch the island edges so you do not fall off',
  },
  bumper_arena_3d: {
    goalAr: 'ادفع خصوم الكوبا خارج الحلبة العائمة بكرة التصادم واجمع نجوم التاج!',
    goalEn: 'Knock Koopa bots off the floating 3D arena and snatch Crown Stars!',
    stepsAr: [
      'تحكّم بكرة التصادم 3D وتحرّك داخل الحلبة بالأسهم أو السحب.',
      'اضغط المسافة أو المس لتفعيل «اندفاعة التيربو» وضرب الخصوم نحو الحافة!',
      'التقط نجوم التاج التي تظهر وسط الحلبة وابقَ بعيداً عن السقوط.',
    ],
    stepsEn: [
      'Roll your 3D Bumper Orb around the sky stadium with Arrows or drag.',
      'Tap or press Space for a Turbo Dash to knock rivals off the edge!',
      'Grab Crown Stars spawning in the arena while staying on the platform.',
    ],
    keysAr: ['الأسهم / السحب للقيادة', 'مسافة / لمس لاندفاعة التيربو'],
    keysEn: ['Arrows / Drag to Roll', 'Space / Tap for Turbo Dash'],
    doAr: 'إخراج الخصوم من الحلبة + التقاط نجوم التاج',
    doEn: 'Ring-out knockoffs + grabbing Crown Stars',
    avoidAr: 'الاندفاع نحو الحافة دون انتباه قد يسقطك خارج الحلبة',
    avoidEn: 'Dashing carelessly near the edge can drop you off',
  },
  star_stadium_3d: {
    goalAr: 'اركض بحرية في ملعب الفطر 3D واجمع النجوم الخارقة وتفادَ صخور ثومب!',
    goalEn: 'Sprint across the 3D Mushroom Stadium grabbing Stars & jumping Thwomps!',
    stepsAr: [
      'اركض في أنحاء الملعب ثلاثي الأبعاد نحو النجوم الخارقة المتوهجة.',
      'راقب صخور ثومب المتدحرجة واقفز فوقها أو راوغها في الوقت المناسب.',
      'كل نجمة متتالية ترفع سرعتك ومجموع نقاطك بقوة!',
    ],
    stepsEn: [
      'Sprint freely around the 3D stadium chasing glowing Super Stars.',
      'Watch for rolling Thwomp stones and jump over or dodge past them.',
      'Collecting Stars in streaks builds huge scores quickly!',
    ],
    keysAr: ['الأسهم / السحب للركض', 'مسافة / لمس للقفز'],
    keysEn: ['Arrows / Drag to Run', 'Space / Tap to Jump'],
    doAr: 'ملاحقة النجوم الخارقة والعملات المضيئة باستمرار',
    doEn: 'Chasing glowing Super Stars and coin clusters',
    avoidAr: 'صخور ثومب المتدحرجة تسقطك وتؤخرك',
    avoidEn: 'Rolling Thwomp stones knock you back on impact',
  },
  bowser_tower_3d: {
    goalAr: 'اندفع فوق جسر قلعة النار 3D واقفز فوق اللهب والحمم لجمع النجوم!',
    goalEn: 'Dash down Bowser’s 3D Fire Castle leaping over fire-bars & lava!',
    stepsAr: [
      'تحرّك يميناً ويساراً فوق جسر القلعة لتفادي برك الحمم المشتعلة.',
      'اضغط المسافة أو المس للقفز فوق قضبان النار الدوارة والحمم.',
      'التقط النجوم الذهبية الموزعة على الجسر لتتصدّر الترتيب!',
    ],
    stepsEn: [
      'Weave left and right down the 3D castle bridge around molten lava pools.',
      'Press Space or Tap to jump cleanly over spinning Fire-Bars and lava.',
      'Grab golden Stars scattered down the fortress bridge to lead!',
    ],
    keysAr: ['◀ ▶ أو السحب للمراوغة', 'مسافة / لمس للقفز'],
    keysEn: ['◀ ▶ or Drag to Weave', 'Space / Tap to Jump'],
    doAr: 'القفز فوق النار وجمع النجوم الذهبية المتتالية',
    doEn: 'Clean jumps over flames & chaining gold Stars',
    avoidAr: 'لمس النار أو برك الحمم يبطئ سرعتك بشكل كبير',
    avoidEn: 'Touching fire or lava heavily slows your hero',
  },
  trampoline_stars: {
    goalAr: 'ارتدّ على نطّاطة الفطر لجمع النجوم السماوية ومضاعفة نقاط القفز!',
    goalEn: 'Bounce off the spring trampoline to collect aerial Stars and chain combos!',
    stepsAr: [
      'حرّك النطّاطة يميناً ويساراً لتلتقط شخصيتك في كل مرة تهبط فيها.',
      'وجّه الارتداد نحو النجوم والعملات الطائرة في السماء.',
      'كل ارتداد ناجح يزيد سلسلة الكومبو ويضاعف نقاطك!',
    ],
    stepsEn: [
      'Slide the trampoline left and right to catch your hero on every drop.',
      'Angle your bounce directly through floating coins and Super Stars.',
      'Every consecutive catch builds your combo multiplier!',
    ],
    keysAr: ['◀ ▶ أو السحب لتحريك النطّاطة'],
    keysEn: ['◀ ▶ or Drag to Move Trampoline'],
    doAr: 'التقاط النجوم المتتالية والحفاظ على سلسلة الارتداد',
    doEn: 'Chaining consecutive trampoline catches & Stars',
    avoidAr: 'السقوط بجانب النطّاطة أو ملامسة صدفات الأشواك الحمراء',
    avoidEn: 'Missing the trampoline or hitting Spiny shells',
  },
  piranha_garden: {
    goalAr: 'رشّ نباتات البيرانا في الحديقة وحوّلها إلى زهور ذهبية تمنحك النقاط!',
    goalEn: 'Spray snapping Piranha Plants into golden blooms for big points!',
    stepsAr: [
      'تنقّل في الحديقة نحو النباتات التي تخرج من الأنابيب.',
      'اضغط مسافة أو انقر لرشّ موجة الماء السحرية نحو النباتات.',
      'اجمع العملات والنجوم التي تتساقط من كل نبتة تروضها!',
    ],
    stepsEn: [
      'Move around the garden toward popping Piranha Plants.',
      'Press Space or Tap to launch water sprays toward the plants.',
      'Collect the gold coins & Stars blooming from every tamed plant!',
    ],
    keysAr: ['▲ ▼ ◀ ▶ أو السحب', 'مسافة / نقر للرشّ'],
    keysEn: ['▲ ▼ ◀ ▶ or Drag', 'Space / Tap to Spray'],
    doAr: 'إصابة نباتات البيرانا الذهبية وجمع الزهور بسرعة',
    doEn: 'Taming Golden Piranha Plants & scooping blooms',
    avoidAr: 'الاقتراب المباشر من فك نبتة البيرانا قبل رشّها',
    avoidEn: 'Bumping directly into an untamed Piranha Plant',
  },
  sub_treasure_dive: {
    goalAr: 'قد الغواصة عبر أعماق البحر واجمع اللآلئ والكنوز وتجنّب الألغام!',
    goalEn: 'Pilot your Mario sub through coral depths collecting pearls & chests!',
    stepsAr: [
      'حرّك الغواصة للأعلى والأسفل وللأمام عبر الشعاب المرجانية.',
      'التقط اللآلئ اللامعة وصناديق الكنز الذهبية (+30).',
      'راوغ الأخطبوطات السريعة والألغام البحرية الشائكة!',
    ],
    stepsEn: [
      'Steer your submarine freely through the scrolling coral reef.',
      'Scoop glowing pearls and sunken golden treasure chests (+30).',
      'Weave past Blooper squids and spiky underwater mines!',
    ],
    keysAr: ['▲ ▼ ◀ ▶ أو السحب باللمس'],
    keysEn: ['▲ ▼ ◀ ▶ or Touch-Drag'],
    doAr: 'جمع صناديق الكنز الذهبية والمرور بسلاسل اللآلئ',
    doEn: 'Collecting golden chests & full pearl trails',
    avoidAr: 'الاصطدام بالألغام البحرية أو الأخطبوطات',
    avoidEn: 'Crashing into sea mines or Bloopers',
  },
  meteor_shield: {
    goalAr: 'أدِر الدرع الذهبي 360° لحماية النجمة من النيازك وادخال المذنّبات الذهبية!',
    goalEn: 'Rotate your 360° golden shield to block meteors and absorb gold comets!',
    stepsAr: [
      'حرّك الدرع الدائري حول النجمة بالأسهم أو بحركة الإصبع/الماوس.',
      'صدّ النيازك النارية الحمراء بوجه الدرع لتربح نقاط الدفاع (+15).',
      'أبعِد الدرع لحظة اقتراب المذنّبات الذهبية لتغذي النجمة (+25)!',
    ],
    stepsEn: [
      'Rotate the shield around the center Star with Arrows or pointer angle.',
      'Block incoming red fire meteors with your shield (+15).',
      'Open the path for golden comets so they charge the Star (+25)!',
    ],
    keysAr: ['◀ ▶ لتدوير الدرع', 'أو حرّك المؤشر حول المركز'],
    keysEn: ['◀ ▶ to Spin Shield', 'or Aim Pointer Around Star'],
    doAr: 'صدّ النيازك الحمراء وإدخال المذنّبات الذهبية للقلب',
    doEn: 'Blocking red meteors & letting gold comets reach the Star',
    avoidAr: 'ترك النيازك الحمراء تصيب النجمة المركزية',
    avoidEn: 'Letting red meteors strike the center Star',
  },
  mine_cart_jump: {
    goalAr: 'اقفز بعربة المنجم فوق الفجوات والخفافيش واجمع أحجار الياقوت!',
    goalEn: 'Jump rail gaps & cave hazards in your minecart to grab rubies!',
    stepsAr: [
      'عربة المنجم تنطلق تلقائياً على السكة بسرعة متصاعدة.',
      'اضغط مسافة أو المس الشاشة للقفز فوق الفجوات وصناديق الديناميت.',
      'استخدم القفزة المزدوجة لالتقاط أقواس الياقوت والنجوم العالية!',
    ],
    stepsEn: [
      'Your minecart speeds down the glowing ruby tracks automatically.',
      'Press Space or Tap to jump chasms, Swooper bats, and TNT crates.',
      'Use your Double-Jump to grab high ruby arcs and Stars!',
    ],
    keysAr: ['مسافة / نقر للقفز', 'ضغطتان للقفز المزدوج'],
    keysEn: ['Space / Tap to Jump', 'Double-Tap for Double Jump'],
    doAr: 'التقاط الياقوت والنجوم المتتالية فوق السكة',
    doEn: 'Grabbing high ruby trails & Super Stars',
    avoidAr: 'السقوط في الفجوات أو الاصطدام بصناديق الديناميت',
    avoidEn: 'Falling into chasms or hitting TNT crates',
  },
  chain_chomp_dodge: {
    goalAr: 'ابقَ صامداً أمام هجمات تشين تشومب واجمع النجوم الذهبية في الساحة!',
    goalEn: 'Survive lunging Chain Chomps while grabbing Stars in the courtyard!',
    stepsAr: [
      'راقب خطوط السلاسل لتعرف اتجاه اندفاع تشين تشومب القادم.',
      'اركض في الساحة والتقط النجوم والعملات فور ظهورها.',
      'اضغط مسافة لتنفيذ اندفاعة سريعة للهروب في اللحظة الحاسمة!',
    ],
    stepsEn: [
      'Watch the chain tension to predict each Chain Chomp lunge.',
      'Sprint across the arena to scoop spawned coins and Stars.',
      'Press Space for a quick dash burst to escape tight spots!',
    ],
    keysAr: ['▲ ▼ ◀ ▶ أو السحب', 'مسافة للاندفاع السريع'],
    keysEn: ['▲ ▼ ◀ ▶ or Drag', 'Space to Quick Dash'],
    doAr: 'جمع النجوم الذهبية والبقاء بعيداً عن مدى السلسلة',
    doEn: 'Scooping Stars & timing dashes around lunges',
    avoidAr: 'الوقوف أمام فك تشين تشومب عند الاندفاع',
    avoidEn: 'Getting chomped during a sudden lunge',
  },
  ufo_coin_beam: {
    goalAr: 'شغّل شعاع طبق الفضاء لسحب العملات والنجوم وتوقّف قبل القنابل!',
    goalEn: 'Beam up gold coins and Stars with your UFO — release before Bob-ombs!',
    stepsAr: [
      'حرّك طبق ماريو الفضائي يميناً ويساراً فوق الكنوز.',
      'اضغط مع الاستمرار (مسافة أو لمس) لتشغيل شعاع الجذب الأخضر.',
      'ارفع يدك فوراً إذا مرّت قنبلة سوداء تحت الشعاع!',
    ],
    stepsEn: [
      'Fly your Mario UFO left and right above the moving ground treasures.',
      'Hold Space or Touch to activate the green tractor beam.',
      'Release the beam immediately whenever a Bob-omb passes below!',
    ],
    keysAr: ['◀ ▶ أو السحب للتحريك', 'استمر بالضغط (مسافة/لمس) للشعاع'],
    keysEn: ['◀ ▶ or Drag to Fly', 'Hold Space/Touch for Beam'],
    doAr: 'جذب النجوم الذهبية وتودز الإضافية بشعاع نظيف',
    doEn: 'Beaming up Super Stars & golden coins cleanly',
    avoidAr: 'جذب القنابل السوداء إلى طبقك الفضائي',
    avoidEn: 'Pulling explosive Bob-ombs into your UFO',
  },
  ice_hockey_shell: {
    goalAr: 'سجّل أكبر عدد من الأهداف بصدفة الكوبا في مرمى الجليد!',
    goalEn: 'Smash the Koopa Shell puck into the top ice goal past the goalie!',
    stepsAr: [
      'حرّك مضرب شخصيتك في نصف ملعبك السفلي بالأسهم أو السحب.',
      'اضرب صدفة الكوبا بزاوية سريعة نحو المرمى العلوي.',
      'كل هدف يمنحك +35 نقطة وتعود الصدفة فوراً لجولة جديدة!',
    ],
    stepsEn: [
      'Slide your striker across the bottom half of the ice rink.',
      'Angle powerful shots with the Koopa Shell past the rival goalie.',
      'Every goal awards +35 points and drops a fresh shell right away!',
    ],
    keysAr: ['▲ ▼ ◀ ▶ أو السحب باللمس'],
    keysEn: ['▲ ▼ ◀ ▶ or Touch-Drag'],
    doAr: 'تسديد زوايا قوية تتجاوز حارس المرمى العلوي',
    doEn: 'Angled power shots into the top goal corners',
    avoidAr: 'ترك الصدفة تدخل مرماك السفلي (-12 نقطة)',
    avoidEn: 'Letting the shell rebound into your own goal',
  },
  vine_swing_jungle: {
    goalAr: 'تأرجح بين كروم الغابة وطر عبر حلقات النجوم الذهبية!',
    goalEn: 'Swing from jungle vines and launch through aerial Star rings!',
    stepsAr: [
      'بطلك يتأرجح تلقائياً على الكرمة المعلّقة.',
      'اضغط مسافة أو انقر عند أعلى نقطة للأمام للإفلات والطيران.',
      'امرُر عبر حلقات النجوم لتتمسّك بالكرمة التالية وتواصل السلسلة!',
    ],
    stepsEn: [
      'Your hero swings automatically on each hanging jungle vine.',
      'Press Space or Tap near peak forward swing to launch through the air.',
      'Soar through Star rings and latch onto the next vine!',
    ],
    keysAr: ['مسافة / نقر للإفلات والقفز'],
    keysEn: ['Space / Tap to Release & Swing'],
    doAr: 'الإفلات عند ذروة التأرجح والمرور بكل حلقات النجوم',
    doEn: 'Releasing at peak arc & flying through Star rings',
    avoidAr: 'الإفلات مبكراً جداً والسقوط في الوادي',
    avoidEn: 'Releasing too early and falling below the canopy',
  },
  mystery_chest_pick: {
    goalAr: 'راقب الصندوق الذي يخفي النجمة الذهبية أثناء التبديل واختره بدقة!',
    goalEn: 'Keep your eyes on the Star chest as the chests shuffle, then pick it!',
    stepsAr: [
      'في بداية كل جولة تُفتح الصناديق لحظة لتكشف مكان النجمة الذهبية.',
      'تُغلق الصناديق وتتبادل مواقعها بسرعة — تابع الصندوق بعينيك!',
      'بعد التوقف، المس الصندوق الصحيح لتكسب +40 وتنتقل لجولة أسرع!',
    ],
    stepsEn: [
      'Watch the chests reveal which one hides the glowing Super Star.',
      'Track that exact chest closely as the 3 chests rapidly swap places.',
      'Tap the winning chest when shuffling stops for +40 points!',
    ],
    keysAr: ['لمس الصندوق الصحيح', 'أو مفاتيح 1 - 2 - 3'],
    keysEn: ['Tap the Star Chest', 'or Keys 1 - 2 - 3'],
    doAr: 'التركيز المستمر على صندوق النجمة ومضاعفة السلسلة',
    doEn: 'Tracking the Star chest cleanly for streak bonuses',
    avoidAr: 'فتح صندوق فخ باوزر (-15 نقطة)',
    avoidEn: 'Opening the Bowser trap chest (-15 pts)',
  },
  math_block_blitz: {
    goalAr: 'حلّ مسائل الحساب السريعة واضغط مكعب ? المطابق للإجابة!',
    goalEn: 'Crack rapid mental math puzzles by tapping the right ?-Block!',
    stepsAr: [
      'تظهر معادلة حسابية سريعة أعلى الشاشة.',
      'اضغط مكعب ? الذي يحمل الناتج الصحيح فوراً (+28).',
      'كل سلسلة إجابات صحيحة تمنحك مكافأة كومبو إضافية!',
    ],
    stepsEn: [
      'Read the quick math equation displayed on the golden banner.',
      'Tap the ?-Block showing the exact answer immediately (+28).',
      'Chain correct answers to earn bonus Star streak points!',
    ],
    keysAr: ['لمس مكعب ? الصحيح', 'أو مفاتيح 1 - 2 - 3 - 4'],
    keysEn: ['Tap Matching ?-Block', 'or Keys 1 - 2 - 3 - 4'],
    doAr: 'الحل السريع وبناء سلسلة إجابات متتالية بدون أخطاء',
    doEn: 'Fast accuracy and building consecutive answer streaks',
    avoidAr: 'التسرع في اختيار ناتج خاطئ (-12 نقطة)',
    avoidEn: 'Picking a wrong answer (-12 pts)',
  },
  simon_star_echo: {
    goalAr: 'احفظ تسلسل ألوان منصات النجوم وكرّره بنفس الترتيب بالضبط!',
    goalEn: 'Memorize the glowing Star Pad color pattern and repeat it cleanly!',
    stepsAr: [
      'انتظر حتى تنتهي المنصات الأربع من الوميض والعزف.',
      'اضغط المنصات الملونة بنفس الترتيب الذي شاهدته.',
      'كل جولة ناجحة تمنحك نقاطاً أكبر وتضيف خطوة جديدة!',
    ],
    stepsEn: [
      'Watch and listen as the 4 Mario Star Pads flash a pattern.',
      'Tap the colored pads in the exact same sequence.',
      'Every cleared pattern scores big and adds another step!',
    ],
    keysAr: ['لمس المنصات الأربع', 'أو مفاتيح 1-4 / A S D F'],
    keysEn: ['Tap the 4 Star Pads', 'or Keys 1-4 / A S D F'],
    doAr: 'حفظ النغمة واللون معاً لإكمال سلاسل طويلة',
    doEn: 'Remembering color + pitch for longer high-value chains',
    avoidAr: 'الضغط أثناء عرض التسلسل أو اختيار لون خاطئ',
    avoidEn: 'Pressing the wrong pad and resetting the streak',
  },
  odd_goomba_out: {
    goalAr: 'اعثر على الشكل المختلف الوحيد في الشبكة واضغط عليه فوراً!',
    goalEn: 'Find the single impostor Goomba in the grid and tap it fast!',
    stepsAr: [
      'تظهر شبكة مليئة بشخصيات متشابهة مع عنصر واحد مختلف فقط.',
      'امسح الشبكة بعينيك واضغط على الغومبا أو النجمة الفريدة فوراً.',
      'كل جولة تنجح فيها تكبر الشبكة وتزداد المكافأة!',
    ],
    stepsEn: [
      'Scan the grid filled with matching characters to spot the 1 odd icon.',
      'Tap the sneaky Goomba impostor immediately (+32).',
      'Each clear advances to a faster, bigger grid with higher rewards!',
    ],
    keysAr: ['لمس أو نقر الشكل المختلف'],
    keysEn: ['Tap or Click the Odd One Out'],
    doAr: 'المسح البصري السريع من الزوايا للمنتصف',
    doEn: 'Quick visual scanning for fast streak clears',
    avoidAr: 'النقر العشوائي على الشخصيات المتشابهة (-12 نقطة)',
    avoidEn: 'Tapping decoy Toads randomly (-12 pts)',
  },
  pipe_plumbing_tap: {
    goalAr: 'أدِر أنابيب ماريو الخضراء لتوصيل المسار من البداية إلى أنبوب النجمة!',
    goalEn: 'Rotate green Mario pipes to complete a path from Start to the Star!',
    stepsAr: [
      'المس أي قطعة أنبوب داخل اللوحة لتدويرها 90 درجة.',
      'صلّ المسار الأخضر المتصل من فتحة الدخول (يسار) حتى النجمة (يمين).',
      'فور اكتمال التوصيل تتدفق العملات (+55) وتظهر شبكة جديدة!',
    ],
    stepsEn: [
      'Tap any green pipe tile on the board to rotate it 90°.',
      'Connect an unbroken path from the Start pipe (left) to the Star pipe (right).',
      'Instant +55 Star Flow bonus & a brand-new board as soon as it connects!',
    ],
    keysAr: ['لمس / نقر الأنابيب لتدويرها'],
    keysEn: ['Tap / Click Pipe Tiles to Rotate'],
    doAr: 'البدء بالتوصيل من فتحة البداية نحو فتحة النجمة',
    doEn: 'Tracing from the glowing Start pipe directly to the Star',
    avoidAr: 'تدوير القطع المتصلة بالفعل بالخطأ',
    avoidEn: 'Over-rotating tiles that are already glowing green',
  },
  vault_lock_spin: {
    goalAr: 'اضغط بالتوقيت الدقيق داخل منطقة النجمة الذهبية لفتح أقفال الخزنة!',
    goalEn: 'Tap right inside the golden Star notch to crack vault locks!',
    stepsAr: [
      'يدور المؤشر اللامع حول دائرة قفل الخزنة الذهبية.',
      'اضغط مسافة أو زر الفتح لحظة مروره داخل القوس الذهبي.',
      'مع كل قفل تفتحه ينعكس اتجاه الدوران وتزداد السرعة والنقاط!',
    ],
    stepsEn: [
      'Watch the glowing dial needle spin around the royal vault ring.',
      'Press Space or Tap right when it enters the golden Star zone.',
      'Each cracked lock scores big, reverses spin direction, and speeds up!',
    ],
    keysAr: ['مسافة أو زر «افتح القفل!»'],
    keysEn: ['Space or Tap "CRACK LOCK!"'],
    doAr: 'الاستعداد لانعكاس الاتجاه بعد كل إصابة ناجحة',
    doEn: 'Anticipating the direction reversal after every hit',
    avoidAr: 'الضغط خارج القوس الذهبي (-12 نقطة)',
    avoidEn: 'Tapping outside the golden lock arc (-12 pts)',
  },
  snow_slalom_3d: {
    goalAr: 'تزلّج من جبل الثلج 3D عبر بوابات النجوم وتفادَ الصنوبر وكرات الثلج!',
    goalEn: 'Carve down the 3D snow mountain through Star gates, dodging snowballs!',
    stepsAr: [
      'وجّه بطلك يميناً ويساراً للمرور وسط بوابات الأعلام الزرقاء والحمراء (+20).',
      'اقفز فوق كرات الثلج المتدحرجة والتقط النجوم الذهبية الطائرة.',
      'تجنّب أشجار الصنوبر الثلجية على المنحدر للحفاظ على سرعتك!',
    ],
    stepsEn: [
      'Steer left and right cleanly through the red/blue ski slalom gates (+20).',
      'Jump over rolling snowballs and snatch floating golden Stars.',
      'Avoid snowy pine trees along the slope to keep full downhill speed!',
    ],
    keysAr: ['◀ ▶ أو السحب للتزلج', 'مسافة / لمس للقفز'],
    keysEn: ['◀ ▶ or Drag to Ski', 'Space / Tap to Jump'],
    doAr: 'المرور بوسط كل بوابة تزلج متتالية وجمع النجوم',
    doEn: 'Carving through consecutive slalom gates & Stars',
    avoidAr: 'الاصطدام بأشجار الصنوبر أو كرات الثلج',
    avoidEn: 'Crashing into pine trees or rolling snowballs',
  },
  volcano_climb_3d: {
    goalAr: 'تسلّق المنصات الحجرية 3D فوق فوهة البركان واهرب من الحمم المتصاعدة!',
    goalEn: 'Climb spiral 3D stone ledges inside the volcano above rising lava!',
    stepsAr: [
      'اقفز من منصة حجرية إلى المنصة الأعلى منها حول فوهة البركان.',
      'استفد من القفزة المزدوجة (مسافة مرتين) للوصول للمنصات المرتفعة.',
      'التقط النجوم الذهبية فوق المنصات ولا تهبط نحو الحمم!',
    ],
    stepsEn: [
      'Leap upward from ledge to ledge climbing higher around the volcano.',
      'Use Double-Jump (Space twice) to reach elevated stone platforms.',
      'Collect golden Stars on the ledges and stay above the glowing magma!',
    ],
    keysAr: ['▲ ▼ ◀ ▶ أو السحب للحركة', 'مسافة مرتين للقفز المزدوج'],
    keysEn: ['▲ ▼ ◀ ▶ or Drag to Move', 'Double-Tap Space to Double-Jump'],
    doAr: 'الصعود المستمر نحو المنصات الأعلى وجمع نجوم البركان',
    doEn: 'Climbing steadily upward and collecting volcano Stars',
    avoidAr: 'السقوط في الحمم المشتعلة أسفل الفوهة',
    avoidEn: 'Falling into the molten lava pool below',
  },
  galaxy_orbit_3d: {
    goalAr: 'حلّق في مدار المجرة 3D عبر حلقات الكواكب وتجنّب الكويكبات!',
    goalEn: 'Fly through the 3D galaxy ring tunnel collecting Star Bits!',
    stepsAr: [
      'حرّك بطلك في الفضاء بكل الاتجاهات (يمين/يسار/أعلى/أسفل).',
      'طِر داخل حلقات المجرة المضيئة (+25) والتقط شظايا النجوم.',
      'اضغط مسافة لتفعيل اندفاع التيربو وتفادي الكويكبات الصخرية!',
    ],
    stepsEn: [
      'Steer your hero freely in 3D space (Left/Right/Up/Down).',
      'Fly straight through glowing cosmic rings (+25) and Star Bits.',
      'Press Space for Star Boost while weaving past tumbling asteroids!',
    ],
    keysAr: ['▲ ▼ ◀ ▶ أو السحب للطيران', 'مسافة للتيربو الفضائي'],
    keysEn: ['▲ ▼ ◀ ▶ or Drag to Fly', 'Space for Cosmic Boost'],
    doAr: 'المرور بمركز الحلقات المضيئة وجمع شظايا النجوم',
    doEn: 'Flying cleanly through cosmic rings & Star clusters',
    avoidAr: 'الاصطدام بالكويكبات والنيازك الصخرية',
    avoidEn: 'Colliding with tumbling space asteroids',
  },
  cannon_island_3d: {
    goalAr: 'صوّب مدفع القراصنة 3D وفجّر سفن الكوبا وبراميل الكنز العائمة!',
    goalEn: 'Aim your 3D pirate cannon and blast Koopa ships & treasure barrels!',
    stepsAr: [
      'حرّك مؤشر التصويب 3D بالأسهم أو السحب فوق البحيرة.',
      'اضغط مسافة أو انقر على الشاشة لإطلاق قذائف المدفع السريعة.',
      'أصب سفن الكوبا (+25) وبراميل النجوم (+35) وتجنّب قنابل بو الحمراء!',
    ],
    stepsEn: [
      'Move the 3D cannon crosshair across the lagoon with Arrows or Drag.',
      'Press Space or Tap to fire cannonballs at moving targets.',
      'Blast Koopa ships (+25) & Star barrels (+35) — avoid red Bob-omb buoys!',
    ],
    keysAr: ['▲ ▼ ◀ ▶ أو السحب للتصويب', 'مسافة / نقر للإطلاق'],
    keysEn: ['▲ ▼ ◀ ▶ or Drag to Aim', 'Space / Tap to Fire'],
    doAr: 'إصابة سفن القراصنة وبراميل الكنز الذهبية المتتالية',
    doEn: 'Chaining hits on Koopa ships & golden treasure barrels',
    avoidAr: 'إطلاق النار على عوامات القنابل الحمراء (-10)',
    avoidEn: 'Shooting explosive red Bob-omb buoys (-10)',
  },
  coin_coaster_3d: {
    goalAr: 'بدّل بين 3 سكك قطار 3D معلّقة واقفز فوق الحواجز لجمع بلورات النجوم!',
    goalEn: 'Switch across 3 elevated 3D railway tracks & jump barriers for Stars!',
    stepsAr: [
      'قطار العملات ينطلق بسرعة عالية فوق 3 مسارات حديدية.',
      'حرّك يميناً ويساراً للانتقال نحو مسار العملات وبلورات النجوم.',
      'اقفز (مسافة/لمس) فوق حواجز السكة وبراميل الديناميت!',
    ],
    stepsEn: [
      'Ride your 3D minecart along 3 high-altitude glowing railway tracks.',
      'Steer Left/Right to switch tracks cleanly onto coin & crystal lines.',
      'Press Space or Tap to leap over rail gates and dynamite barrels!',
    ],
    keysAr: ['◀ ▶ أو السحب لتبديل السكة', 'مسافة / لمس للقفز'],
    keysEn: ['◀ ▶ or Drag to Switch Track', 'Space / Tap to Jump'],
    doAr: 'تبديل السكك السلس والتقاط بلورات النجوم (+25)',
    doEn: 'Smooth track switching & grabbing crystal Stars (+25)',
    avoidAr: 'الاصطدام بحواجز السكة أو الديناميت',
    avoidEn: 'Crashing into rail barricades or TNT barrels',
  },
  pyramid_roll_3d: {
    goalAr: 'راوغ الصخور العملاقة المتدحرجة على منحدر الهرم الذهبي 3D!',
    goalEn: 'Dodge giant rolling boulders down the 3D golden pyramid ramp!',
    stepsAr: [
      'اركض عبر ممر الهرم الذهبي المضاء بالمشاعل.',
      'تنقّل يميناً ويساراً للهروب من الصخور العملاقة المتدحرجة نحوك.',
      'اقفز فوق الفخاخ المنخفضة واجمع جواهر ونجوم الفرعون!',
    ],
    stepsEn: [
      'Sprint along the torch-lit 3D sandstone pyramid ramp.',
      'Weave left and right out of the path of giant rolling stone boulders.',
      'Jump over low sand traps and snatch Pharaoh gems & Stars!',
    ],
    keysAr: ['◀ ▶ أو السحب للمراوغة', 'مسافة / لمس للقفز'],
    keysEn: ['◀ ▶ or Drag to Weave', 'Space / Tap to Jump'],
    doAr: 'قراءة مسار الصخور مبكراً وجمع الجواهر الذهبية',
    doEn: 'Reading boulder lanes early & grabbing golden gems',
    avoidAr: 'الاصطدام بالصخور المتدحرجة العملاقة',
    avoidEn: 'Getting flattened by giant rolling boulders',
  },
  hex_drop_3d: {
    goalAr: 'ابقَ على السداسيات المضيئة 3D قبل سقوطها واجمع النجوم فوق الغيوم!',
    goalEn: 'Keep moving across vanishing 3D hex tiles and collect floating Stars!',
    stepsAr: [
      'كل بلاطة سداسية تقف عليها تتحول للبرتقالي وتسقط بعد لحظة.',
      'لا تتوقف في مكانك! واصل الجري والقفز إلى بلاطات جديدة.',
      'التقط النجوم والعملات المنتشرة على السداسيات لتحصد أعلى نقاط!',
    ],
    stepsEn: [
      'Every hexagonal tile flashes orange and drops moments after you touch it.',
      'Never stand still — keep sprinting and hopping onto fresh hex tiles.',
      'Scoop floating Stars and coins across the arena for big points!',
    ],
    keysAr: ['▲ ▼ ◀ ▶ أو السحب للجري', 'مسافة / لمس للقفز بين البلاط'],
    keysEn: ['▲ ▼ ◀ ▶ or Drag to Run', 'Space / Tap to Hop Gaps'],
    doAr: 'التخطيط لمسارك والقفز فوق الفجوات نحو النجوم',
    doEn: 'Planning routes across fresh tiles & jumping gaps to Stars',
    avoidAr: 'التوقف فوق البلاط البرتقالي أو السقوط في الفراغ',
    avoidEn: 'Standing on flashing orange tiles or falling through gaps',
  },
  laser_vault_3d: {
    goalAr: 'تجنّب أشعة الليزر الدوّارة داخل الخزنة 3D واجمع جواهر التاج!',
    goalEn: 'Jump & weave past rotating 3D laser beams inside the vault for gems!',
    stepsAr: [
      'تتحرك أشعة الليزر الحمراء والزرقاء داخل قاعة الخزنة.',
      'اقفز (مسافة/لمس) فوق أشعة الليزر المنخفضة بالتوقيت الصحيح.',
      'اركض لالتقاط الجواهر والنجوم الذهبية التي تظهر حول القاعة!',
    ],
    stepsEn: [
      'Watch the rotating red and cyan 3D laser beams sweep the vault.',
      'Jump cleanly (Space/Tap) over low sweeping floor lasers.',
      'Sprint to collect spawned vault diamonds & golden Stars!',
    ],
    keysAr: ['▲ ▼ ◀ ▶ أو السحب', 'مسافة / لمس للقفز فوق الليزر'],
    keysEn: ['▲ ▼ ◀ ▶ or Drag', 'Space / Tap to Jump Lasers'],
    doAr: 'القفز فوق الأشعة المنخفضة وجمع نجوم الخزنة',
    doEn: 'Jumping low laser sweeps & collecting vault Stars',
    avoidAr: 'ملامسة أشعة الليزر المتوهجة (-8 نقاط)',
    avoidEn: 'Touching the glowing red/cyan laser beams (-8 pts)',
  },
  airship_wing_3d: {
    goalAr: 'حلّق بطائرة ماريو 3D عبر حلقات السماء الذهبية وتجنّب الصواريخ!',
    goalEn: 'Fly your 3D Wing-Glider through golden sky rings above the clouds!',
    stepsAr: [
      'وجّه الطائرة للأعلى والأسفل ويميناً ويساراً بين السحب.',
      'مرّ داخل كل حلقة سماوية ذهبية (+25) واجمع العملات الطائرة.',
      'راوغ صواريخ بوليت السوداء واستخدم التيربو عند فتح المسار!',
    ],
    stepsEn: [
      'Pilot your 3D glider smoothly up, down, left, and right among clouds.',
      'Fly straight through giant golden sky rings (+25) and coin trails.',
      'Dodge incoming Bullet Bills and tap Boost on open stretches!',
    ],
    keysAr: ['▲ ▼ ◀ ▶ أو السحب للطيران', 'مسافة لتفعيل التيربو'],
    keysEn: ['▲ ▼ ◀ ▶ or Drag to Fly', 'Space for Sky Turbo'],
    doAr: 'المرور بمركز الحلقات الذهبية المتتالية',
    doEn: 'Chaining clean passes through golden sky rings',
    avoidAr: 'الاصطدام بصواريخ بوليت الطائرة',
    avoidEn: 'Crashing into oncoming Bullet Bills',
  },
  bowling_shell_3d: {
    goalAr: 'أطلق صدفة الكوبا العملاقة 3D لإسقاط كل الدبابيس بضربة سترايك!',
    goalEn: 'Aim and roll giant 3D Koopa Shells to smash Goomba & Star pins!',
    stepsAr: [
      'حرّك الصدفة يميناً ويساراً لتصويبها نحو مركز دبابيس الغومبا.',
      'اضغط مسافة أو المس الشاشة لإطلاق صدفة الكوبا بقوة على الممر.',
      'إسقاط كل الدبابيس يمنحك مكافأة سترايك ضخمة (+40) وصفّ دبابيس جديد!',
    ],
    stepsEn: [
      'Slide your giant Koopa Shell left and right to line up with the pins.',
      'Press Space or Tap to launch the shell roaring down the wooden lane.',
      'Clearing all pins awards a huge STRIKE bonus (+40) & fresh rack!',
    ],
    keysAr: ['◀ ▶ أو السحب للتصويب', 'مسافة / نقر لإطلاق الصدفة'],
    keysEn: ['◀ ▶ or Drag to Aim', 'Space / Tap to Launch Shell'],
    doAr: 'التصويب على الدبوس الذهبي الأمامي لإسقاط الصف بالكامل',
    doEn: 'Hitting the golden lead pin cleanly for full-rack STRIKES',
    avoidAr: 'إطلاق الصدفة نحو جوانب الممر الفارغة',
    avoidEn: 'Rolling shells into the side gutters',
  },
};

export interface TutorialReadyPlayer {
  uid: string;
  displayName: string;
  characterId: PartyCharacterId;
  isReady: boolean;
  isMe: boolean;
}

export interface MiniGameTutorialScreenProps {
  lang: 'ar' | 'en';
  gameId: MarioMiniGameId;
  roundLabel: string;
  myCharId: PartyCharacterId;
  rivalCharId?: PartyCharacterId;
  /** Online multiplayer ready roster — NO timer; round starts once every player clicks Ready. */
  readyPlayers?: TutorialReadyPlayer[];
  isMyReady?: boolean;
  readyBusy?: boolean;
  onToggleReady?: () => void;
  /** For Solo mode (or manual preview modal): button to start immediately when Ready. */
  onStartNow?: () => void;
  startLabel?: string;
  /** Optional checkbox to control whether tutorial shows automatically before each Solo round. */
  showEveryRound?: boolean;
  onToggleShowEveryRound?: (next: boolean) => void;
  /** Optional close handler when opened as a preview modal from the Lobby. */
  onClosePreview?: () => void;
}

export const MiniGameTutorialScreen: React.FC<MiniGameTutorialScreenProps> = ({
  lang,
  gameId,
  roundLabel,
  myCharId,
  rivalCharId,
  readyPlayers,
  isMyReady,
  readyBusy,
  onToggleReady,
  onStartNow,
  startLabel,
  showEveryRound,
  onToggleShowEveryRound,
  onClosePreview,
}) => {
  const ar = lang === 'ar';
  const spec = MARIO_MINI_GAME_MAP[gameId];
  const tutorial = MARIO_MINI_GAME_TUTORIALS[gameId];
  const myChar = PARTY_CHARACTER_MAP[myCharId];
  const rivalChar = rivalCharId ? PARTY_CHARACTER_MAP[rivalCharId] : null;

  // Allow pressing Space or Enter to mark Ready / start right away
  useEffect(() => {
    const primaryAction = onStartNow ?? (onToggleReady && !isMyReady ? onToggleReady : undefined);
    if (!primaryAction) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA') return;
        e.preventDefault();
        primaryAction();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onStartNow, onToggleReady, isMyReady]);

  const steps = ar ? tutorial.stepsAr : tutorial.stepsEn;
  const keys = ar ? tutorial.keysAr : tutorial.keysEn;

  return (
    <div
      dir={ar ? 'rtl' : 'ltr'}
      className="rounded-3xl border-2 border-amber-300/65 bg-gradient-to-b from-[#132957] via-[#0d1f44] to-[#08132a] p-4 sm:p-6 shadow-2xl space-y-4"
    >
      {/* Top Header Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            className="font-num text-xs font-black px-2.5 py-1 rounded-lg text-slate-950 shrink-0"
            style={{ backgroundColor: spec.accent }}
          >
            {roundLabel}
          </span>
          {spec.is3D && (
            <span className="font-num text-[11px] font-black px-2 py-0.5 rounded-md bg-sky-400 text-slate-950 shrink-0">
              3D
            </span>
          )}
          <span className="text-xs font-black px-2.5 py-1 rounded-lg bg-amber-400/20 border border-amber-300/40 text-amber-200 whitespace-nowrap">
            {ar ? 'تعليم اللعبة قبل البدء' : 'HOW TO PLAY'}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="font-num text-xs font-bold text-slate-300">
            {ar ? `المدة: ${spec.durationSec} ثانية` : `Time: ${spec.durationSec}s`}
          </span>
          {onClosePreview && (
            <button
              type="button"
              onClick={onClosePreview}
              className="h-8 px-3 rounded-lg border border-white/15 bg-white/10 hover:bg-white/15 text-xs font-bold text-white cursor-pointer"
            >
              {ar ? 'إغلاق' : 'Close'}
            </button>
          )}
        </div>
      </div>

      {/* Hero Matchup + Title & Goal */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-white/10 bg-[#09152e]/80 p-3.5 sm:p-4">
        <div className="space-y-1.5 min-w-0 flex-1">
          <h3 className="text-xl sm:text-2xl font-black text-white leading-tight">
            {ar ? spec.nameAr : spec.nameEn}
          </h3>
          <p className="text-sm font-bold text-amber-200 leading-relaxed">
            {ar ? tutorial.goalAr : tutorial.goalEn}
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0 self-center sm:self-auto">
          <div className="flex flex-col items-center">
            <HeroAvatarSvg characterId={myCharId} size={56} />
            <span className="text-[10px] font-bold text-sky-200 mt-0.5 whitespace-nowrap">
              {ar ? myChar.nameAr : myChar.nameEn}
            </span>
          </div>
          {rivalChar && (
            <>
              <span className="font-num text-base font-black text-amber-300 px-1">VS</span>
              <div className="flex flex-col items-center">
                <HeroAvatarSvg characterId={rivalChar.id} size={56} />
                <span className="text-[10px] font-bold text-rose-200 mt-0.5 whitespace-nowrap">
                  {ar ? rivalChar.nameAr : rivalChar.nameEn}
                </span>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Main Tutorial Grid: 3 Steps + Controls & Tips */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
        {/* Step-by-Step Instructions */}
        <div className="lg:col-span-7 rounded-2xl border border-sky-400/25 bg-[#0a1836] p-4 space-y-2.5">
          <div className="text-xs font-black text-sky-300 uppercase tracking-wide">
            {ar ? 'طريقة اللعب (3 خطوات سريعة)' : 'HOW TO PLAY (3 QUICK STEPS)'}
          </div>
          <ol className="space-y-2">
            {steps.map((step, i) => (
              <li
                key={i}
                className="flex items-start gap-2.5 rounded-xl bg-[#0e2044] border border-white/8 px-3 py-2"
              >
                <span
                  className="font-num w-6 h-6 rounded-lg flex items-center justify-center text-xs font-black text-slate-950 shrink-0 mt-0.5"
                  style={{ backgroundColor: spec.accent }}
                >
                  {i + 1}
                </span>
                <span className="text-xs sm:text-sm text-slate-100 leading-relaxed font-semibold">
                  {step}
                </span>
              </li>
            ))}
          </ol>
        </div>

        {/* Controls + Do / Avoid */}
        <div className="lg:col-span-5 flex flex-col gap-3">
          {/* Controls Card */}
          <div className="rounded-2xl border border-amber-300/30 bg-[#0a1836] p-3.5 space-y-2">
            <div className="text-xs font-black text-amber-300">
              {ar ? 'أزرار التحكم' : 'CONTROLS'}
            </div>
            <div className="flex flex-wrap gap-2">
              {keys.map((k, idx) => (
                <span
                  key={idx}
                  className="inline-flex items-center rounded-lg border border-amber-300/45 bg-amber-400/15 px-2.5 py-1 text-xs font-black text-amber-100"
                >
                  {k}
                </span>
              ))}
            </div>
            <p className="text-[11px] text-slate-300 leading-relaxed">
              {ar ? spec.controlsAr : spec.controlsEn}
            </p>
          </div>

          {/* Do / Avoid Quick Tips */}
          <div className="grid grid-cols-1 gap-2 flex-1">
            <div className="rounded-xl border border-emerald-400/35 bg-emerald-500/10 px-3 py-2.5">
              <div className="text-[11px] font-black text-emerald-300">
                {ar ? 'اكسب النقاط' : 'SCORE BIG'}
              </div>
              <p className="text-xs text-emerald-100 mt-0.5 leading-relaxed font-semibold">
                {ar ? tutorial.doAr : tutorial.doEn}
              </p>
            </div>
            <div className="rounded-xl border border-rose-400/35 bg-rose-500/10 px-3 py-2.5">
              <div className="text-[11px] font-black text-rose-300">
                {ar ? 'احذر!' : 'WATCH OUT!'}
              </div>
              <p className="text-xs text-rose-100 mt-0.5 leading-relaxed font-semibold">
                {ar ? tutorial.avoidAr : tutorial.avoidEn}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Footer Action Bar: Zero-Timer Ready System (Online Multiplayer OR Solo) */}
      <div className="pt-1 flex flex-col gap-3">
        {readyPlayers && readyPlayers.length > 0 ? (
          <div className="w-full space-y-3 rounded-2xl border border-emerald-400/30 bg-[#08152e]/90 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs sm:text-sm font-black text-amber-200">
                {ar
                  ? `اضغط «جاهز» لتبدأ اللعبة — بدون مؤقت (${readyPlayers.filter((p) => p.isReady).length} / ${readyPlayers.length})`
                  : `Tap Ready to start — no timer (${readyPlayers.filter((p) => p.isReady).length} / ${readyPlayers.length})`}
              </div>
              <span className="text-[11px] font-bold text-slate-300">
                {ar ? 'تبدأ فور استعداد الجميع' : 'Starts as soon as everyone is ready'}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {readyPlayers.map((p) => (
                <div
                  key={p.uid}
                  className={`flex items-center gap-2 rounded-xl border px-2.5 py-1.5 ${
                    p.isReady
                      ? 'border-emerald-400/60 bg-emerald-500/15'
                      : 'border-white/10 bg-[#0d1d3d]'
                  }`}
                >
                  <HeroAvatarSvg characterId={p.characterId} size={28} className="shrink-0" />
                  <span className="text-xs font-extrabold text-white max-w-[110px] truncate">
                    {p.displayName}
                  </span>
                  <span
                    className={`text-[10px] font-black px-1.5 py-0.5 rounded-md whitespace-nowrap ${
                      p.isReady
                        ? 'bg-emerald-400 text-slate-950'
                        : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    {p.isReady
                      ? ar
                        ? 'جاهز ✓'
                        : 'READY ✓'
                      : ar
                      ? 'يقرأ...'
                      : 'Reading...'}
                  </span>
                </div>
              ))}
            </div>

            {onToggleReady && (
              <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                {isMyReady ? (
                  <>
                    <span className="text-xs font-black text-emerald-300">
                      {ar
                        ? 'أنت جاهز ✓ بانتظار باقي اللاعبين...'
                        : 'You are Ready ✓ Waiting for others...'}
                    </span>
                    <button
                      type="button"
                      disabled={readyBusy}
                      onClick={onToggleReady}
                      className="h-10 px-4 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-slate-200 font-bold text-xs whitespace-nowrap cursor-pointer disabled:opacity-60"
                    >
                      {ar ? 'إلغاء الجاهزية' : 'Cancel Ready'}
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    disabled={readyBusy}
                    onClick={onToggleReady}
                    className="w-full sm:w-auto h-12 px-8 rounded-2xl bg-gradient-to-b from-emerald-300 to-emerald-500 hover:from-emerald-200 hover:to-emerald-400 active:scale-[0.98] text-slate-950 font-black text-base shadow-xl transition-all whitespace-nowrap cursor-pointer disabled:opacity-60"
                  >
                    {readyBusy
                      ? ar
                        ? 'جاري التأكيد...'
                        : 'Confirming...'
                      : ar
                      ? 'جاهز — ابدأ اللعبة!'
                      : 'Ready — Start Game!'}
                  </button>
                )}
              </div>
            )}
          </div>
        ) : (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
            {onToggleShowEveryRound ? (
              <label className="inline-flex items-center gap-2 text-xs text-slate-300 font-semibold cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={showEveryRound !== false}
                  onChange={(e) => onToggleShowEveryRound(e.target.checked)}
                  className="w-4 h-4 accent-amber-400 rounded cursor-pointer"
                />
                <span>
                  {ar
                    ? 'إظهار تعليم اللعبة قبل كل جولة'
                    : 'Show game tutorial before every round'}
                </span>
              </label>
            ) : (
              <div />
            )}

            {onStartNow && (
              <button
                type="button"
                onClick={onStartNow}
                className="w-full sm:w-auto h-12 px-8 rounded-2xl bg-gradient-to-b from-emerald-300 to-emerald-500 hover:from-emerald-200 hover:to-emerald-400 active:scale-[0.98] text-slate-950 font-black text-base shadow-xl transition-all whitespace-nowrap cursor-pointer"
              >
                {startLabel ?? (ar ? 'جاهز — ابدأ اللعبة!' : 'Ready — Start Game!')}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export interface PartyQuickGuideModalProps {
  lang: 'ar' | 'en';
  onClose: () => void;
}

export const PartyQuickGuideModal: React.FC<PartyQuickGuideModalProps> = ({ lang, onClose }) => {
  const ar = lang === 'ar';
  return (
    <div
      dir={ar ? 'rtl' : 'ltr'}
      className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[88dvh] overflow-y-auto rounded-3xl border-2 border-amber-300/55 bg-gradient-to-b from-[#132957] to-[#09142b] p-5 sm:p-6 shadow-2xl space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-3">
          <div>
            <div className="text-xs font-black text-amber-300">
              {ar ? 'دليل البداية السريع' : 'QUICK START GUIDE'}
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-white">
              {ar ? 'كيف تلعب حفلة ماريو أونلاين؟' : 'How to Play Mario Party Online'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-3.5 rounded-xl border border-white/15 bg-white/10 hover:bg-white/15 text-xs font-black text-white cursor-pointer"
          >
            {ar ? 'إغلاق' : 'Close'}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="rounded-2xl border border-amber-300/30 bg-[#0b1834] p-3.5 space-y-1.5">
            <div className="font-num text-xs font-black text-amber-300">01</div>
            <h3 className="text-sm font-black text-white">
              {ar ? 'اختر بطلك من 8 شخصيات' : 'Pick From 8 Mario Heroes'}
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              {ar
                ? 'قبل بدء المباراة اختر شخصيتك المفضلة لتظهر بها أمام أصدقائك داخل جميع الـ 55 لعبة (40 2D + 15 3D).'
                : 'Choose your favorite character before kickoff — your hero plays in all 55 mini-games (40 2D + 15 3D).'}
            </p>
          </div>

          <div className="rounded-2xl border border-sky-400/30 bg-[#0b1834] p-3.5 space-y-1.5">
            <div className="font-num text-xs font-black text-sky-300">02</div>
            <h3 className="text-sm font-black text-white">
              {ar ? 'تعليم واضح قبل كل لعبة' : 'Tutorial Before Every Game'}
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              {ar
                ? 'قبل بداية كل جولة سيظهر لك شرح سريع يوضح الهدف وخطوات اللعب وأزرار التحكم وما يجب تجنّبه.'
                : 'Before every mini-game begins, a quick tutorial card explains the goal, controls, and hazards.'}
            </p>
          </div>

          <div className="rounded-2xl border border-emerald-400/30 bg-[#0b1834] p-3.5 space-y-1.5">
            <div className="font-num text-xs font-black text-emerald-300">03</div>
            <h3 className="text-sm font-black text-white">
              {ar ? 'اربح النجوم والعملات' : 'Win Stars & Coins'}
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              {ar
                ? 'صاحب أعلى نقاط في كل جولة يفوز بنجمة ★ و15 عملة! صاحب أكبر عدد من النجوم بنهاية البطولة يتوّج التوب #1.'
                : 'The highest scorer each round wins 1 Star ★ and 15 coins! Most Stars at the end wins TOP #1.'}
            </p>
          </div>

          <div className="rounded-2xl border border-fuchsia-400/30 bg-[#0b1834] p-3.5 space-y-1.5">
            <div className="font-num text-xs font-black text-fuchsia-300">04</div>
            <h3 className="text-sm font-black text-white">
              {ar ? 'أونلاين أو ضد الكمبيوتر' : 'Online Rooms or vs Bot'}
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              {ar
                ? 'أنشئ غرفة وشارك الكود مع أصدقائك، أو العب مباشرة ضد الكمبيوتر في بطولة من 3 حتى 10 ألعاب متنوعة!'
                : 'Create a live room and invite friends by code, or jump straight into a 3–10 game Cup vs Bot!'}
            </p>
          </div>
        </div>

        <div className="flex justify-end pt-1">
          <button
            type="button"
            onClick={onClose}
            className="h-11 px-7 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-sm cursor-pointer"
          >
            {ar ? 'فهمت، لنلعب!' : 'Got It, Let’s Play!'}
          </button>
        </div>
      </div>
    </div>
  );
};
