/**
 * Illustrations for the boarding-pass screens: the mascot plane, the city skylines and the cabin faces.
 * They are plain SVG strings built from constants. Never put anything a student typed in here:
 * <Art> writes them straight into the page.
 */
export const INK = '#1c0b3a';
export const VIOLET = '#6b2fe0';
export const ORANGE = '#ff7a3d';
export const SUN = '#ffd23f';
export const GREEN = '#12a67c';
export const PINK = '#ffb0d0';
export const SKY = '#bfe4ff';
export const GOLD = '#f3c969';
const [V, T, G, P, LI] = [VIOLET, ORANGE, GREEN, PINK, '#ece4ff'];

type Mood = 'happy' | 'wow' | 'calm' | 'grin' | 'hmm';
interface VoloOptions { x?: number; y?: number; s?: number; r?: number; wing?: string; mood?: Mood; look?: [number, number]; scarf?: boolean }

// Mascot: a plump little plane
export function volo({ x = 0, y = 0, s = 1, r = 0, wing = T, mood = 'happy', look = [0, 0], scarf = true }: VoloOptions = {}): string {
 const e={happy:'M84 122 Q100 138 116 122',wow:'M92 124 a8 9 0 1 0 16 0 a8 9 0 1 0 -16 0',calm:'M88 124 Q100 131 112 124',grin:'M80 118 Q100 148 120 118 Z',hmm:'M88 127 Q99 120 112 126'}[mood];
 const fill=mood==='grin'||mood==='wow';const dx=look[0],dy=look[1];
 return `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s}) translate(-100 -100)">
 <path d="M88 52 L93 8 Q95 0 103 2 L114 5 Q120 7 119 14 L114 54Z" fill="${wing}"/><path d="M107 3 L114 5 Q120 7 119 14 L114 54 L104 54Z" fill="#000" opacity=".12"/>
 <path d="M58 92 L-28 112 Q-42 116 -38 128 Q-35 136 -22 135 L62 128Z" fill="${wing}"/><path d="M142 92 L228 112 Q242 116 238 128 Q235 136 222 135 L138 128Z" fill="${wing}"/>
 <path d="M-37 126 Q-35 136 -22 135 L62 128 L61 119Z M237 126 Q235 136 222 135 L138 128 L139 119Z" fill="#000" opacity=".14"/>
 <rect x="4" y="122" width="26" height="30" rx="12" fill="#fff"/><rect x="170" y="122" width="26" height="30" rx="12" fill="#fff"/><ellipse cx="17" cy="142" rx="9" ry="8" fill="${INK}"/><ellipse cx="183" cy="142" rx="9" ry="8" fill="${INK}"/>
 <ellipse cx="100" cy="104" rx="60" ry="61" fill="#fff"/><path d="M41 114 A60 61 0 0 0 159 114 Q150 142 100 142 Q50 142 41 114Z" fill="${LI}"/>
 <path d="M58 72 Q100 34 142 72 Q100 60 58 72Z" fill="${V}"/>
 <g><ellipse cx="78" cy="94" rx="15" ry="18" fill="${INK}"/><ellipse cx="122" cy="94" rx="15" ry="18" fill="${INK}"/><circle cx="${83+dx}" cy="${87+dy}" r="6" fill="#fff"/><circle cx="${127+dx}" cy="${87+dy}" r="6" fill="#fff"/><circle cx="${74+dx}" cy="${100+dy}" r="2.6" fill="#fff"/><circle cx="${118+dx}" cy="${100+dy}" r="2.6" fill="#fff"/></g>
 <ellipse cx="58" cy="115" rx="8" ry="5.5" fill="${P}"/><ellipse cx="142" cy="115" rx="8" ry="5.5" fill="${P}"/>
 <path d="${e}" fill="${fill?INK:'none'}" stroke="${INK}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>${mood==='grin'?`<path d="M92 131 Q100 125 109 131 Q100 138 92 131Z" fill="${T}"/>`:''}
 ${scarf?`<g><path d="M52 143 Q100 176 148 143 L144 157 Q100 186 56 157Z" fill="#fff"/><path d="M52 143 Q66 153 82 158 L80 172 Q66 167 56 157Z" fill="${G}"/><path d="M148 143 Q134 153 118 158 L120 172 Q134 167 144 157Z" fill="#e5383b"/></g>`:''}
 </g>`}
export const cloud = (x: number, y: number, s = 1, c = '#fff', o = 1) =>`<g transform="translate(${x} ${y}) scale(${s})" fill="${c}" opacity="${o}"><rect x="0" y="22" width="120" height="26" rx="13"/><circle cx="42" cy="22" r="20"/><circle cx="72" cy="16" r="26"/></g>`;
export const cypress = (x: number, y: number, h: number, c: string) =>`<path d="M${x} ${y} C${x-h*.17} ${y-h*.2} ${x-h*.1} ${y-h*.75} ${x} ${y-h} C${x+h*.1} ${y-h*.75} ${x+h*.17} ${y-h*.2} ${x} ${y}Z" fill="${c}"/>`;
export const pine = (x: number, y: number, h: number, c: string, t: string) =>`<path d="M${x-2.5} ${y} L${x-1.5} ${y-h*.7} h3 L${x+2.5} ${y}Z" fill="${t}"/><path d="M${x-h*.45} ${y-h*.62} Q${x-h*.4} ${y-h} ${x} ${y-h} Q${x+h*.4} ${y-h} ${x+h*.45} ${y-h*.62} Q${x} ${y-h*.5} ${x-h*.45} ${y-h*.62}Z" fill="${c}"/>`;
// Bologna: two towers and porticoes. Origin = ground centre
export function bologna(c1: string, c2: string, c3: string, dark: string): string {let a='';for(let i=0;i<7;i++)a+=`<path d="M${-108+i*31} 0 v-26 a12 12 0 0 1 24 0 v26z" fill="${dark}"/>`;
 const win = (x: number, y: number) =>`<rect x="${x}" y="${y}" width="6" height="11" rx="3" fill="${dark}"/>`;
 return `<g><path d="M-22 0 L-17 -262 h34 L22 0Z" fill="${c1}"/><path d="M4 0 L4 -262 h13 L22 0Z" fill="${dark}" opacity=".22"/><path d="M-23 -262 h46 v-14 h-7 v7 h-7 v-7 h-8 v7 h-8 v-7 h-8 v7 h-8 v-7z" fill="${c1}"/><rect x="-11" y="-300" width="22" height="27" fill="${c1}"/><path d="M-13 -300 L0 -318 L13 -300Z" fill="${c3}"/><rect x="-4" y="-294" width="8" height="14" rx="4" fill="${dark}"/>${win(-3,-230)}${win(-3,-185)}${win(-3,-140)}
 <g transform="rotate(5 62 0)"><path d="M44 0 L47 -132 h30 L80 0Z" fill="${c2}"/><path d="M66 0 V-132 h11 L80 0Z" fill="${dark}" opacity=".22"/><path d="M42 -132 h40 v-9 h-7 v5 h-7 v-5 h-12 v5 h-7 v-5 h-7z" fill="${c2}"/>${win(58,-108)}</g>
 <path d="M-118 0 v-74 l14 -12 h72 v26 h70 v-14 h66 l12 10 v64z" fill="${c3}"/><path d="M-122 -73 l18 -15 h74 l0 8 h-70z" fill="${dark}" opacity=".35"/>${[-94,-70].map(x=>win(x,-66)).join('')}${[62,86].map(x=>win(x,-58)).join('')}${a}</g>`}
export function rome(c1: string, c2: string, dark: string): string {let o='';const row = (y: number, h: number, n: number, w: number, x0: number, st: number) =>{for(let i=0;i<n;i++){const x=x0+i*st;o+=`<path d="M${x} ${y} v${-h+w/2} a${w/2} ${w/2} 0 0 1 ${w} 0 v${h-w/2}z" fill="${dark}"/>`}};
 row(-6,34,8,17,-104,27);row(-54,32,8,16,-103,27);row(-100,28,5,14,-102,27);
 return `<g><path d="M-122 0 L-116 -136 Q-60 -150 6 -146 L14 -128 L30 -124 L36 -100 L56 -98 L62 -92 L112 -86 L120 0Z" fill="${c1}"/><path d="M50 0 L56 -98 L62 -92 L112 -86 L120 0Z" fill="${dark}" opacity=".16"/><path d="M-119 -46 h237 v5 h-238z M-117 -92 h186 l0 5 h-187z" fill="${c2}"/>${o}</g>`}
export function milan(c1: string, c2: string, dark: string): string {let sp='';[[-96,-92],[-66,-122],[-34,-152],[0,-196],[34,-152],[66,-122],[96,-92]].forEach(([x,y])=>sp+=`<path d="M${x-6} ${y+44} L${x-5} ${y} L${x} ${y-34} L${x+5} ${y} L${x+6} ${y+44}Z" fill="${c1}"/><circle cx="${x}" cy="${y-36}" r="2.6" fill="${c2}"/>`);
 let but='';[-81,-50,-17,17,50,81].forEach(x=>but+=`<rect x="${x-2}" y="-96" width="4" height="96" fill="${dark}" opacity=".18"/>`);
 return `<g>${sp}<path d="M-106 0 V-72 L0 -164 L106 -72 V0Z" fill="${c1}"/>${but}<path d="M-20 0 v-44 q0 -20 20 -30 q20 10 20 30 v44z" fill="${dark}"/>${[-66,66].map(x=>`<path d="M${x-12} 0 v-30 q0 -12 12 -20 q12 8 12 20 v30z" fill="${dark}"/>`).join('')}<circle cx="0" cy="-102" r="13" fill="${dark}"/><path d="M0 -115 v26 M-13 -102 h26 M-9 -111 l18 18 M9 -111 l-18 18" stroke="${c2}" stroke-width="2"/></g>`}
export function face({ skin, hair, shirt, st = 0, bg }: { skin: string; hair: string; shirt: string; st?: number; bg: string }): string {const h=[
 `<path d="M27 46 Q24 18 50 17 Q76 18 73 46 Q70 32 58 30 Q44 34 32 32 Q28 38 27 46Z" fill="${hair}"/>`,
 `<path d="M22 78 Q16 20 50 15 Q84 20 78 78 L68 78 Q72 44 62 33 Q46 40 34 36 Q28 48 32 78Z" fill="${hair}"/>`,
 `<path d="M20 90 Q14 14 50 13 Q86 14 80 90 L70 88 Q74 40 50 30 Q26 40 30 88Z" fill="${hair}"/><path d="M30 34 Q50 22 70 34 L68 40 Q50 28 32 40Z" fill="${hair}"/>`,
 `<g fill="${hair}"><circle cx="34" cy="31" r="12"/><circle cx="50" cy="24" r="14"/><circle cx="66" cy="31" r="12"/><circle cx="27" cy="43" r="7"/><circle cx="73" cy="43" r="7"/></g>`,
 `<circle cx="50" cy="12" r="10" fill="${hair}"/><path d="M27 48 Q22 20 50 19 Q78 20 73 48 Q68 32 50 31 Q32 32 27 48Z" fill="${hair}"/>`][st];
 const back=st===1||st===2?`<path d="M24 40 Q22 90 26 96 H74 Q78 90 76 40Z" fill="${hair}"/>`:'';
 return `<rect width="100" height="120" fill="${bg}"/>${back}<path d="M8 124 Q10 88 50 86 Q90 88 92 124Z" fill="${shirt}"/><path d="M41 70 h18 v20 q-9 9 -18 0z" fill="${skin}"/><path d="M41 74 q9 8 18 0 v6 q-9 6 -18 0z" fill="#000" opacity=".12"/><ellipse cx="50" cy="51" rx="22" ry="26" fill="${skin}"/>${h}<circle cx="42" cy="53" r="2.7" fill="${INK}"/><circle cx="58" cy="53" r="2.7" fill="${INK}"/><path d="M42 63 Q50 71 58 63" stroke="${INK}" stroke-width="2.6" fill="none" stroke-linecap="round"/>`}

/** Turin: the Mole Antonelliana. Origin = ground centre. */
export function turin(c1: string, c2: string, dark: string): string {
  const cols = [-58, -36, -14, 8, 30].map((x) => `<path d="M${x} 0 v-32 a7 7 0 0 1 14 0 v32z" fill="${dark}"/>`).join('');
  const arches = [-42, -24, -6, 12, 30].map((x) => `<path d="M${x} -66 v-18 a6 6 0 0 1 12 0 v18z" fill="${dark}"/>`).join('');
  const ribs = [-30, -15, 0, 15, 30].map((x) => `<path d="M${x * 1.4} -106 Q${x * 1.35} -178 ${x * 0.24} -214" fill="none" stroke="${dark}" stroke-width="2.5" opacity=".3"/>`).join('');
  return `<g><path d="M-74 0 V-58 H74 V0Z" fill="${c1}"/><path d="M-80 -58 H80 V-66 H-80Z" fill="${c2}"/>${cols}<path d="M-54 -66 V-98 H54 V-66Z" fill="${c1}"/>${arches}<path d="M-60 -98 H60 V-106 H-60Z" fill="${c2}"/><path d="M-52 -106 Q-48 -180 -10 -216 H10 Q48 -180 52 -106Z" fill="${c1}"/><path d="M6 -106 Q14 -180 4 -216 H10 Q48 -180 52 -106Z" fill="${dark}" opacity=".16"/>${ribs}<rect x="-13" y="-240" width="26" height="24" fill="${c2}"/><path d="M-6 -218 v-12 a6 6 0 0 1 12 0 v12z" fill="${dark}"/><path d="M-9 -240 L0 -322 L9 -240Z" fill="${c1}"/><circle cx="0" cy="-324" r="4" fill="${c2}"/></g>`;
}

/** Naples: Castel Nuovo in front of Vesuvius. Origin = ground centre. */
export function naples(c1: string, c2: string, hill: string, dark: string): string {
  const tower = (x: number, h: number) => `<path d="M${x - 24} 0 L${x - 20} ${-h} H${x + 20} L${x + 24} 0Z" fill="${c1}"/><path d="M${x + 4} 0 V${-h} H${x + 20} L${x + 24} 0Z" fill="${dark}" opacity=".18"/><path d="M${x - 26} ${-h} v-18 h9 v7 h8 v-7 h8 v7 h8 v-7 h8 v7 h2 v-7 h9 v18z" fill="${c1}"/><path d="M${x - 24} ${-h} h48 v5 h-48z" fill="${dark}" opacity=".3"/><rect x="${x - 4}" y="${-h * 0.62}" width="8" height="16" rx="4" fill="${dark}"/>`;
  return `<g><path d="M-190 0 Q-96 -40 -44 -168 Q-26 -156 -8 -166 Q8 -152 24 -160 Q82 -46 190 0Z" fill="${hill}"/><path d="M-44 -168 Q-26 -156 -8 -166 Q8 -152 24 -160 L36 -134 Q14 -118 4 -134 Q-14 -116 -26 -136 Q-44 -120 -58 -136Z" fill="${c2}" opacity=".85"/><path d="M-8 -178 Q-30 -204 -4 -222 Q18 -240 4 -262" fill="none" stroke="#fff" stroke-width="13" stroke-linecap="round" opacity=".75"/><rect x="-84" y="-74" width="168" height="74" fill="${c1}"/><path d="M-84 -74 v-12 h10 v6 h10 v-6 h10 v6 h10 v-6 h10 v6 h10 v-6 h10 v6 h10 v-6 h10 v6 h10 v-6 h10 v6 h10 v-6 h10 v6 h10 v-6 h10 v6 h8 v-6 h10 v12z" fill="${c1}"/><rect x="-17" y="-86" width="34" height="86" fill="${c2}"/><path d="M-10 0 v-36 a10 10 0 0 1 20 0 v36z" fill="${dark}"/><path d="M-9 -58 h18 M-9 -66 h18" stroke="${dark}" stroke-width="3" opacity=".5"/>${tower(-84, 104)}${tower(84, 104)}${tower(-36, 90)}${tower(36, 90)}</g>`;
}

/** Destination not picked yet: a signpost with three blank arrows. Origin = ground centre. */
export function signpost(c1: string, c2: string, c3: string, dark: string): string {
  return `<g><rect x="-7" y="-236" width="14" height="236" rx="6" fill="${dark}"/><path d="M-86 -222 H62 L84 -200 L62 -178 H-86Z" fill="${c1}"/><path d="M86 -166 H-62 L-84 -144 L-62 -122 H86Z" fill="${c2}"/><path d="M-72 -110 H50 L70 -90 L50 -70 H-72Z" fill="${c3}"/><circle cx="-60" cy="-200" r="5" fill="${dark}"/><circle cx="60" cy="-144" r="5" fill="${dark}"/><circle cx="-50" cy="-90" r="5" fill="${dark}"/><path d="M-40 0 Q-20 -22 0 -6 Q20 -24 44 0Z" fill="${dark}"/></g>`;
}
