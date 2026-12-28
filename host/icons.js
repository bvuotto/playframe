const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)];
const paths={
 volume:'M3 9H7L13 4V20L7 15H3Z M16 8Q20 12 16 16 M19 5Q26 12 19 19',
 muted:'M3 9H7L13 4V20L7 15H3Z M17 10L22 15 M17 15L22 10',
 save:'M4 3H17L21 7V21H3V3Z M8 3V9H16V3 M7 21V14H17V21',
 folder:'M3 17V6a2 2 0 0 1 2-2h4l3 3h7a2 2 0 0 1 2 2v2 M6 11H22L19 20H2Z',
 download:'M12 3V15M7 10L12 15L17 10M4 16V20H20V16',
 left:'M20 12H4L11 5M4 12L11 19',right:'M4 12H20L13 5M20 12L13 19',
 rotate:'M20 10a8 8 0 1 0 0 5 M20 4V10H14',
 down:'M12 4V20L5 13M12 20L19 13',drop:'M6 4L12 10L18 4M6 10L12 16L18 10M4 20H20',
 pad:'M8 6H16Q20 6 21 11L22 16Q22 21 18 18L15 15H9L6 18Q2 21 2 16L3 11Q4 6 8 6Z M6 10.5H10M8 8.5V12.5M15 11.5h.1M17.5 9.5h.1',
 video:'M3 5H16V19H3Z M16 10L22 7V17L16 14Z',
 restart:'M3 10A9 9 0 1 1 5 18M3 4V10H9',
 pause:'M6 4H10V20H6ZM14 4H18V20H14Z',play:'M5 3L21 12L5 21Z',
 keyboard:'M2 5H22V19H2Z M6 9h.1M10 9h.1M14 9h.1M18 9h.1M6 12h.1M10 12h.1M14 12h.1M18 12h.1M8 15.5H16',
 full:'M4 9V4H9M15 4H20V9M4 15V20H9M15 20H20V15',
 shrink:'M9 4V9H4M15 4V9H20M4 15H9V20M15 20V15H20',
 x:'M5 5L19 19M5 19L19 5'
};
function icon(n){return '<svg viewBox="0 0 24 24" fill="'+(n==='play'||n==='pause'?'currentColor':'none')+'" stroke="currentColor" stroke-width="'+(n==='pause'?0:2)+'" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[n]+'"/></svg>'}
paths.up='M12 20V4L5 11M12 4L19 11';
paths.action='M12 2L14 9L21 12L14 15L12 22L10 15L3 12L10 9Z';
paths.flux='M3 3H10V10H3Z M3 14H10V21H3Z M14 14H21V21H14Z';
paths.orbit='M5 12A7 7 0 1 0 19 12A7 7 0 1 0 5 12 M5 11Q-4 19 9 16Q24 11 22 7Q21 6 18 7';
all('i[data-i]').forEach(i=>i.innerHTML=icon(i.dataset.i));
function label(el,str){el.title=str;el.setAttribute('aria-label',str)}
