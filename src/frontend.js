import { estateOptions, estatePath, estateCell, DISTRICTS, ITEMS, TAROT, ESTATE_GUIDE, estatePrice, estateRent, estateTotal } from './estate.js';
import { ESTATE_ART } from './estate-art.js';
import { ORDER_METHODS, STAKES, stakeText, actorId, sideOf, sideMembers, modeName, seatName, formSides, YUT_POS, nodeName, fmtLabel, fmtHM, fmtSpan, GAMES, yutPath, GRADE_LABEL, YUT_GUIDE } from './core.js';

// 투게더 화면. 2026-12-08 Claude.
// 창: 이세계 편지처럼 앱 화면 전체(mountApp app-overlay, Esc로 닫기). 안 되면 떠 있는 창 → 오른쪽 붙이기(dock).
// 열기: 입력창 부가 버튼 「투게더」 / 서랍 탭 「투게더」(설정·지난 방 기억·본편에 넣는 글 보기).

function el(tag, props = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') node.className = v;
    else if (k === 'text') node.textContent = v;
    else if (k === 'html') node.innerHTML = v; // 우리 코드의 고정 SVG에만 쓴다
    else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else if (k === 'style') node.setAttribute(k, v);
    else if (k in node) { try { node[k] = v; } catch { node.setAttribute(k, v); } } else node.setAttribute(k, v);
  }
  for (const c of [].concat(children)) if (c !== null && c !== undefined && c !== false) node.append(c);
  return node;
}
const SVGNS = 'http://www.w3.org/2000/svg';
function sv(tag, attrs = {}, children = []) {
  const n = document.createElementNS(SVGNS, tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null) { if (k === 'text') n.textContent = v; else n.setAttribute(k, v); }
  for (const c of [].concat(children)) if (c) n.append(c);
  return n;
}
const ICON = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="3" width="18" height="18" rx="3"/><path d="M3 3l18 18M21 3L3 21"/><circle cx="12" cy="12" r="2.5" fill="currentColor"/></svg>';
const MODE_LABEL = { summary: '요약', line: '한 줄', off: '끄기' };
const SCOPE_LABEL = { all: '모두', seat: '한 자리', hidden: '숨김' };

const CSS = `
.tw-root{--tw-bg:var(--lumiverse-bg,#15161a);--tw-el:var(--lumiverse-bg-elevated,#1e2026);--tw-fill:var(--lumiverse-fill,#262931);--tw-sub:var(--lumiverse-fill-subtle,rgba(127,127,140,.14));--tw-bd:var(--lumiverse-border,rgba(127,127,140,.28));--tw-tx:var(--lumiverse-text,#e9e9ee);--tw-mu:var(--lumiverse-text-muted,#9aa0ac);--tw-pri:var(--lumiverse-primary,#e8554e);--tw-danger:var(--lumiverse-danger,#e5484d);--tw-gold:#f2b233;
width:100%;height:100%;display:flex;flex-direction:column;background:var(--tw-bg);color:var(--tw-tx);font:14px/1.5 system-ui,-apple-system,'Segoe UI','Malgun Gothic',sans-serif;overflow:hidden}
.tw-root *{box-sizing:border-box}
.tw-page{position:fixed;inset:0;z-index:40;display:flex}
.tw-float{border-radius:16px;box-shadow:0 20px 60px -20px rgba(0,0,0,.6)}
.tw-bar{flex:0 0 auto;display:flex;align-items:center;gap:12px;padding:10px 16px;background:color-mix(in srgb,var(--tw-el) 85%,transparent);border-bottom:1px solid var(--tw-bd);user-select:none}
.tw-bar .ttl{display:flex;flex-direction:column;line-height:1.25;min-width:0}
.tw-bar .ttl b{font-size:16px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.tw-bar .ttl small{color:var(--tw-mu);font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.tw-bar .sp{flex:1}.tw-bar .tw-btn{flex:0 0 auto;white-space:nowrap}.tw-bar .ttl{flex:1 1 auto}
.tw-logo{display:grid;place-items:center;width:34px;height:34px;border-radius:10px;background:var(--tw-sub);color:var(--tw-pri)}
.tw-x{flex:0 0 auto;width:34px;height:34px;border-radius:50%;border:1px solid var(--tw-bd);background:var(--tw-el);color:var(--tw-tx);font-size:15px;line-height:1;cursor:pointer}
.tw-x:hover{background:var(--tw-sub)}
.tw-btn{border:1px solid var(--tw-bd);background:var(--tw-el);color:var(--tw-tx);border-radius:10px;padding:6px 12px;cursor:pointer;font:inherit;font-size:13px;transition:background .15s,border-color .15s,filter .15s}
.tw-btn:hover{background:var(--tw-sub)}
.tw-btn.pri,.tw-btn.on{background:var(--tw-pri);border-color:var(--tw-pri);color:#fff}
.tw-btn.pri:hover,.tw-btn.on:hover{filter:brightness(1.08);background:var(--tw-pri)}
.tw-btn.ghost{background:transparent;border-color:transparent}.tw-btn.ghost:hover{background:var(--tw-sub)}
.tw-btn:disabled{opacity:.45;cursor:default}
.tw-body{flex:1;min-height:0;overflow:auto;padding:16px}
.tw-wrap{max-width:820px;margin:0 auto}
.tw-err{background:color-mix(in srgb,var(--tw-danger) 18%,transparent);color:var(--tw-tx);border:1px solid color-mix(in srgb,var(--tw-danger) 45%,transparent);padding:7px 12px;border-radius:10px;margin:0 0 10px}
.tw-h{font-size:12px;color:var(--tw-mu);margin:18px 0 8px;letter-spacing:.02em;font-weight:600}
.tw-root .m{color:var(--tw-mu);font-size:12px}
.tw-card{background:var(--tw-el);border:1px solid var(--tw-bd);border-radius:14px;padding:12px 14px;margin:0 0 10px}
.tw-card .t{font-weight:650}
.tw-row{display:flex;gap:6px;align-items:center;flex-wrap:wrap}
.tw-seg{display:inline-flex;border:1px solid var(--tw-bd);border-radius:10px;overflow:hidden}
.tw-seg button{border:0;background:var(--tw-el);color:var(--tw-mu);padding:4px 10px;cursor:pointer;font:inherit;font-size:12px}
.tw-seg button.on{background:var(--tw-pri);color:#fff}
.tw-in{display:flex;gap:6px;align-items:center}
.tw-in input,.tw-in textarea,.tw-f input,.tw-f select,.tw-f textarea,.tw-tr input,.tw-tr select,.tw-tr textarea,.tw-root select{background:var(--tw-bg);border:1px solid var(--tw-bd);color:var(--tw-tx);border-radius:8px;padding:6px 8px;font:inherit}
.tw-in input,.tw-in textarea,.tw-f input,.tw-f select,.tw-f textarea{flex:1}
.tw-f{display:flex;flex-direction:column;gap:4px;margin:0 0 10px}.tw-f label{font-size:12px;color:var(--tw-mu)}
.tw-res{font-size:13px;color:var(--tw-mu)}
.tw-chip{display:inline-block;background:var(--tw-sub);border-radius:6px;padding:1px 7px;margin:0 3px 0 0;font-weight:600}
.tw-tr{border:1px solid var(--tw-bd);border-radius:10px;padding:8px;margin:0 0 8px;background:var(--tw-bg)}.tw-tr textarea{width:100%;min-height:54px;margin-top:6px}
/* 방 */
.tw-game.tw-village{--tw-el:#fff8e9;--tw-bg:#fff7e5;--tw-fill:#f6e9d5;--tw-sub:#f7e6d2;--tw-tx:#40291d;--tw-mu:#785b48;--tw-pri:#97422f;--tw-gold:#995614;--tw-bd:#d3b99c;color:var(--tw-tx)}
.tw-village .tw-stage{background:linear-gradient(#bcf3e0,#eff9db);gap:9px;padding-top:10px}
.tw-village .tw-pl{border:2px solid var(--c);padding-block:3px}
.tw-village .tw-side{border-left:2px solid #805a42}
.tw-village .tw-pl .tag{background:#67452e}
.tw-village .tw-m .who{color:#614232!important}
.tw-village .tw-m.me .bub{background:#386552;color:white}
.tw-village .tw-center .tw-decision{white-space:normal}
@media(prefers-reduced-motion:no-preference){
  .tw-village .tw-fresh{animation:tw-est-in .38s ease-out}
  @keyframes tw-est-in{from{transform:translateY(-6px) scale(.89);opacity:.55}to{transform:none;opacity:1}}
}
.tw-cash-delta{position:absolute;right:-3px;bottom:-14px;z-index:5;pointer-events:none;font-weight:900;color:#fff;background:#187255;padding:2px 10px;border:2px solid ivory;border-radius:20px;box-shadow:0 2px 4px #5420003d}
.tw-cash-delta.loss{background:#b13b46}
.tw-grid .tw-lot.changed{outline:3px solid #fc8d22;outline-offset:-3px;background:#ffea9a}
@media(prefers-reduced-motion:no-preference){
.tw-cash-delta{animation:tw-money .36s ease-out}
.tw-grid .changed>img{animation:tw-construct .55s ease-out}
@keyframes tw-money{from{opacity:0;transform:translateY(10px) scale(.7)}to{opacity:1;transform:none}}
@keyframes tw-construct{0%{transform:scale(.3)}55%{transform:scale(1.25)}100%{transform:none}}
}
.tw-scene{display:grid;gap:2cqw;justify-items:center;line-height:1.35}
.tw-scene strong{font-size:1.18em;color:#673918}
.tw-transfer{display:grid;grid-template-columns:1fr .9fr 1fr;width:100%;align-items:center}
.tw-party{display:grid;justify-items:center;gap:.7cqw;min-width:0;padding:1cqw .4cqw;border-radius:2.4cqw;background:#ffe5df;color:#862737;overflow-wrap:anywhere}
.tw-party.plus{background:#d7f7dd;color:#145438}
.tw-party b{font-size:1.16em}
.tw-party img{border:3px solid var(--rim);border-radius:50%!important}
.tw-party small{font-size:.9em;white-space:nowrap}
.tw-wire{display:grid;gap:.6cqw;justify-items:center;font-size:1.35em;font-weight:900;color:#985006}
.tw-wire i{display:block;font-style:normal;font-size:1.25em;line-height:1.1}
@media(prefers-reduced-motion:no-preference){
.tw-wire i{animation:tw-send var(--send) ease-in-out both}
@keyframes tw-send{0%{opacity:0;transform:translate(-8cqw,2cqw)}30%{opacity:1}55%{transform:translateY(-1.3cqw)}100%{opacity:0;transform:translate(8cqw,2cqw)}}
}
.tw-observe{display:grid;gap:1.7cqw;justify-items:center}
.tw-observe .tw-offer{border:2px solid #cab592;padding:1.4cqw 2cqw;border-radius:12px;background:#fffaf1;font-weight:700;line-height:1.35}
.tw-observe .picked{background:#adf3c9;border-color:#247654;box-shadow:0 3px 0 #428561}
.tw-fan{display:flex;justify-content:center;gap:2cqw;margin:2cqw auto 1cqw;perspective:700px}
.tw-fan .tw-card-back{border-radius:10%;background:#562879;padding:3px;display:grid;width:15cqw;aspect-ratio:3/4;box-shadow:0 3px 6px #42346d66}
.tw-card-back.chosen{transform:translateY(-1.5cqw) scale(1.09);box-shadow:0 0 0 3px #ffca3e,0 0 16px #fac75d}
.tw-card-back.muted{opacity:.48}
.tw-card-back img{width:100%;height:100%;object-fit:fill!important}
.tw-observe strong{color:#543079}
.tw-center .tw-next-seat{background:#9beebd;color:#184934;box-shadow:0 3px #377355;padding:8px 18px}
@media(prefers-reduced-motion:no-preference){
.tw-card-back.face-up{animation:tw-turn-card .6s ease-out}
.tw-observe .picked,.tw-card-back.chosen:not(.face-up){animation:tw-pick .45s ease-out}
@keyframes tw-turn-card{from{transform:translateY(-1.5cqw) rotateY(90deg)}}
@keyframes tw-pick{from{opacity:.55;transform:translateY(5px)}}
}
.tw-pair{--edge:clamp(40px,11cqw,82px);display:flex;justify-content:center;gap:calc(var(--edge)*.58);padding:calc(var(--edge)*.26) 0}
.tw-d6{width:var(--edge);height:var(--edge);perspective:500px;border-radius:22%;box-shadow:0 5px 0 #9e673937,0 8px 14px #80552b33}
.tw-cube{position:relative;width:100%;height:100%;transform-style:preserve-3d;transform:translateZ(calc(var(--edge)*-.5)) rotateX(var(--rx)) rotateY(var(--ry))}
.tw-pips{position:absolute;inset:0;display:grid;grid-template:repeat(3,1fr)/repeat(3,1fr);place-items:center;background:linear-gradient(140deg,#fff,#fff1d3);padding:9%;border:2px solid #673f26;border-radius:20%;backface-visibility:hidden;box-shadow:inset 0 -3px #edcd9b}
.tw-pips i{width:76%;aspect-ratio:1;border-radius:50%;background:#473038;box-shadow:inset 0 2px 2px #1d1225aa}
.tw-pips i:only-child{width:126%;background:#ed5444}
.tw-jumper{z-index:2;display:grid;place-items:center;min-height:0;min-width:0;pointer-events:none}
.tw-jumper img{width:88%;height:88%;border:3px solid var(--seat);border-radius:50%!important;object-fit:cover!important;box-shadow:0 3px 5px #5c390a55}
.tw-grid .tw-lot.trail{background:#ffe184}
.tw-grid .tw-lot.trail:after{content:'';position:absolute;inset:0;background:#ffcb3855;box-shadow:inset 0 0 0 2px #ffbc40;border-radius:inherit}
.tw-distance{font-size:1.15em;font-weight:900;color:#8a4022;min-height:1.5em}
.tw-center .tw-meter{display:flex;gap:4px;justify-content:center;margin:2px}
.tw-meter i{width:3cqw;height:1.3cqw;background:#edd9b6;border-radius:2cqw}
.tw-meter i.lit{background:#e88129}
@media(prefers-reduced-motion:no-preference){
.tw-pair.rolling .tw-cube{animation:tw-cast calc(var(--roll-time) * .85) cubic-bezier(.32,.08,.45,1) calc(-1 * var(--elapsed)) both}
.tw-pair.rolling .tw-d6:nth-child(2) .tw-cube{animation-duration:var(--roll-time)}
@keyframes tw-cast{
  0%{transform:translate3d(calc(var(--spin)*-42%),-35%,calc(var(--edge)*-.5)) rotateX(calc(var(--rx) + 360deg)) rotateY(calc(var(--ry) + var(--spin)*360deg))}
  60%{transform:translate3d(0,4%,calc(var(--edge)*-.5)) rotateX(calc(var(--rx) + 75deg)) rotateY(calc(var(--ry) + var(--spin)*85deg))}
  80%{transform:translate3d(0,-8%,calc(var(--edge)*-.5)) rotateX(calc(var(--rx) + 16deg)) rotateY(calc(var(--ry) + var(--spin)*20deg))}
  100%{transform:translate3d(0,0,calc(var(--edge)*-.5)) rotateX(var(--rx)) rotateY(var(--ry))}
}}
.tw-estate{container-type:inline-size;flex:none;max-width:100%;text-align:center;font-size:13px}
.tw-grid{display:grid;grid-template:repeat(9,1fr)/repeat(9,1fr);width:100%;aspect-ratio:1;gap:2px;background:#633e32;border:3px solid #633e32;border-radius:4cqw;overflow:hidden}
.tw-grid .tw-lot{position:relative;display:grid;place-items:center;min-width:0;min-height:0;background:#fff7e3;border:0;border-radius:1.6cqw;font-size:5cqw;padding:2px;cursor:pointer;overflow:hidden}
.tw-lot img{width:100%;min-height:0}
.tw-lot.active{outline:3px solid #ffbd27;outline-offset:-3px}
.tw-pawns{position:absolute;inset:0;display:flex;justify-content:center;align-content:center;flex-wrap:wrap;pointer-events:none}
.tw-pawns span{display:flex;width:47%;aspect-ratio:1;padding:2px;border-radius:50%;box-shadow:0 1px 3px #47332266}
.tw-pawns span:only-child{width:88%}
.tw-lot.owned{--strip:clamp(12px,2.65cqw,18px)}
.tw-lot.owned>img{position:absolute;bottom:0;height:calc(100% - var(--strip));object-fit:contain}
.tw-lot .tw-owner{position:absolute;inset:0 0 auto;background:color-mix(in srgb,var(--owner) 52%,white);color:#1e1821;font-size:clamp(10px,2cqw,13px);font-weight:900;line-height:var(--strip);white-space:nowrap;text-overflow:ellipsis;overflow:hidden;z-index:1;border-bottom:1px solid var(--owner)}
.tw-lot.owned .tw-pawns{top:var(--strip);justify-content:flex-end;align-content:flex-end}
.tw-lot.owned .tw-pawns span{width:32%;padding:1px}
.tw-lot.owned .tw-pawns span:only-child{width:56%;padding:1px}
.tw-lot.owned:has(.tw-pawns span:only-child)>img{width:64%;left:0}
.tw-lot.owned:has(.tw-pawns span:nth-child(4)) .tw-pawns span{width:26%}
.tw-jumper.owned{align-items:end;justify-items:end}
.tw-jumper.owned img{width:54%;height:auto;aspect-ratio:1;border-width:2px}
.tw-pawns img{border-radius:50%!important;object-fit:cover!important}
.tw-center{grid-area:2/2/9/9;display:flex;padding:2cqw;overflow:auto;border-radius:2cqw;color:#462814;background:linear-gradient(#b7edff,#fff5d4 33%,#b3eba7);font-size:clamp(12px,2.7cqw,18px);word-break:keep-all}
.tw-center>div{background:#fff9eaf5;border:2px solid #84543b;border-radius:4cqw;padding:2cqw;margin:auto;width:100%;display:grid;gap:1.3cqw;box-shadow:0 5px 0 #7e572444}
.tw-center.final{background:radial-gradient(ellipse at center,#fff8da 20%,transparent 75%),repeating-conic-gradient(#ffeaaa 0deg 12deg,#ffdb85 12deg 24deg)}
.tw-center.final>div{background:#fffbed;border-color:#994e24;box-shadow:0 5px #ac682c66,inset 0 0 0 4px #ffedb6;gap:1.1cqw;padding:2.4cqw}
.tw-podium{display:flex;align-items:center;justify-content:center;gap:2cqw;line-height:1.2;font-weight:900;color:#853713;font-size:clamp(18px,5cqw,34px);overflow-wrap:anywhere}
.tw-podium img{border:3px solid #ecaa2c;border-radius:50%!important;height:10cqw;background:#fff2af}
.tw-score{display:grid;grid-template-columns:4em 1fr repeat(3,1fr);align-items:center;padding:.65cqw .6cqw;font-size:clamp(11px,2.5cqw,17px);line-height:1.35;font-variant-numeric:tabular-nums}
.tw-score span{overflow-wrap:anywhere}
.tw-score.gold{background:#ffe292;border-radius:1.5cqw;color:#712b08;font-weight:900}
.tw-score.head{color:#855326;font-weight:700;border-bottom:1px solid #e9ceb0}
.tw-center button.tw-finish{background:#166647;color:white;border:2px solid #11452f;box-shadow:0 3px #103d29;font-size:clamp(16px,3.6cqw,24px);padding:1.2cqw 0;min-height:40px;width:85%;margin:1cqw auto}
.tw-end-time input{width:6em;font:inherit;color:#442810;background:white;border:1px solid #a67a42;border-radius:8px;text-align:center;padding:6px}
.tw-center.night{background:linear-gradient(#453574,#c69cff)}
.tw-land-row,.tw-item{display:flex;gap:6px;align-items:center;flex-wrap:wrap;justify-content:center}
.tw-center .tw-land-row>div{flex:1;min-width:70px}
.tw-item{font-size:12px}.tw-land-info{padding:4px;color:var(--tw-mu)}
.tw-center button{font:inherit;cursor:pointer;font-weight:800;min-height:36px;border:2px solid #65432b;border-radius:14px;background:#fff1d5;color:#452b1c;padding:4px 8px}
.tw-center button:first-child{background:#91efb9}
.tw-center button.tw-fate{background:linear-gradient(150deg,#8156b8,#26174a);color:#ffdb82;border:3px double #ffc961;font-size:8cqw;width:15cqw;aspect-ratio:3/4;padding:0}
.tw-center button:disabled{opacity:.6;cursor:wait}
.tw-center button:hover:not(:disabled){filter:brightness(1.07);transform:translateY(-2px)}
.tw-game{display:flex;height:100%;min-height:0}
.tw-stage{flex:1;min-width:0;display:flex;flex-direction:column;align-items:center;gap:14px;padding:18px 16px 16px;overflow:auto;background:radial-gradient(ellipse 70% 55% at 50% 45%,color-mix(in srgb,#d9b77c 13%,transparent),transparent)}
.tw-players{display:flex;flex-wrap:wrap;justify-content:center;gap:10px 14px;width:100%;position:relative;z-index:3}
.tw-pl{--c:#888;position:relative;display:flex;align-items:center;gap:10px;padding:6px 14px 6px 6px;background:var(--tw-el);border:1px solid var(--tw-bd);border-radius:999px;min-width:150px;transition:box-shadow .3s,border-color .3s,transform .3s}
.tw-pl.turn{border-color:var(--c);box-shadow:0 0 0 2px var(--c),0 8px 22px -8px var(--c);transform:translateY(-2px)}
.tw-pl .info{display:flex;flex-direction:column;gap:4px;min-width:0}
.tw-pl .nm{font-weight:700;font-size:13.5px;display:flex;align-items:center;gap:6px;white-space:nowrap}
.tw-pl .tag{font-size:10.5px;font-weight:700;padding:1px 7px;border-radius:999px;background:var(--c);color:#fff;letter-spacing:.02em}
.tw-pl .me{font-size:11px;color:var(--tw-mu);font-weight:500}
.tw-pcs{display:flex;gap:4px;align-items:center}
.tw-pc{width:10px;height:10px;border-radius:50%;border:2px solid var(--c);opacity:.8}
.tw-pc.on{background:var(--c);opacity:1}
.tw-pc.done{background:var(--c);opacity:.3;border-color:transparent}
.tw-av{--c:#888;--s:40px;flex:0 0 auto;position:relative;width:var(--s);height:var(--s);border-radius:50%;overflow:hidden;display:grid;place-items:center;background:var(--c);color:#fff;font-weight:800;font-size:calc(var(--s) * .42);line-height:1;box-shadow:0 0 0 2px var(--tw-el),0 0 0 3.5px var(--c)}
.tw-av img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block}
.tw-callout{position:absolute;left:50%;top:calc(100% + 10px);transform:translateX(-50%);width:max-content;max-width:250px;background:var(--tw-el);color:var(--tw-tx);border:1px solid var(--tw-bd);border-radius:14px;padding:7px 12px;font-size:13px;line-height:1.45;box-shadow:0 10px 28px -10px rgba(0,0,0,.55);pointer-events:none;animation:twcall 9s linear forwards}
.tw-callout::before{content:'';position:absolute;left:50%;top:-6px;width:10px;height:10px;background:inherit;border-left:1px solid var(--tw-bd);border-top:1px solid var(--tw-bd);transform:translateX(-50%) rotate(45deg)}
.tw-callout .tx{display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;white-space:pre-wrap;word-break:break-word}
.tw-callout.wait{animation:none;padding:9px 14px}
@keyframes twcall{0%{opacity:0;transform:translate(-50%,4px)}3%{opacity:1;transform:translate(-50%,0)}85%{opacity:1}100%{opacity:0;transform:translate(-50%,0)}}
.tw-boardbox{position:relative;flex:0 0 auto}
.tw-board{display:block;background:#ead8b1;border-radius:20px;box-shadow:inset 0 0 0 3px #b8925a,0 24px 50px -24px rgba(0,0,0,.65)}
.tw-evline{display:flex;flex-wrap:wrap;gap:4px 8px;align-items:center;justify-content:center;min-height:30px;padding:5px 14px;border-radius:999px;background:var(--tw-el);border:1px solid var(--tw-bd);font-size:13px;max-width:min(560px,100%);text-align:center}
.tw-evline:empty,.tw-evline.none{visibility:hidden}
.tw-dice{width:100%;max-width:520px;margin-block:auto;padding:24px 10px;text-align:center;border:1px solid #947244;border-radius:20px;background:radial-gradient(ellipse at top,#264f49,#112d2d 85%);color:#ffefce;box-shadow:inset 0 0 0 5px #102626,inset 0 0 0 6px #c3a16455}
.tw-dice>small{font-size:11px;letter-spacing:2px;color:#e8c681}
.tw-dice>strong{display:block;margin:4px auto 20px;font-size:18px}
.tw-dice-row{display:flex;justify-content:center;gap:clamp(5px,1vw,14px)}
.tw-dice .tw-die{display:flex;align-items:center;flex-direction:column;gap:8px;flex:1;min-width:0;max-width:108px;padding:0;border:0;background:none;color:inherit;font:inherit;opacity:1}
.tw-die:not(:disabled){cursor:pointer}
.tw-die:not(:disabled):hover .tw-face,.tw-die.win .tw-face{box-shadow:0 0 0 3px #ffce75,0 0 22px #ffce7555}
.tw-die>span:last-child{max-width:100%;overflow-wrap:anywhere;font-size:12px}
.tw-face{position:relative;display:grid;place-items:center;width:min(90%,70px);aspect-ratio:1;border-radius:21%;background:linear-gradient(145deg,#fffbea,#f6dfb8);color:#372719;font:bold clamp(20px,4vw,30px)/1 system-ui;font-variant-numeric:tabular-nums;box-shadow:0 4px 0 #bd9664,0 9px 12px #0006,inset 0 2px 2px #fff;margin:6px 0}
.tw-face:before,.tw-face:after{content:'';position:absolute;inset:10%;background:radial-gradient(circle,#966838 0 1.5px,transparent 2px) 0 0/6px 6px no-repeat,radial-gradient(circle,#966838 0 1.5px,transparent 2px) 100% 100%/6px 6px no-repeat}
.tw-face:after{transform:rotate(90deg)}
.tw-die.rolling .tw-face{animation:tw-tumble .42s linear infinite alternate}
.tw-die.rolling .tw-face:after{animation:tw-pips .15s steps(1) infinite}
@keyframes tw-pips{50%{opacity:0}}
.tw-die.landed .tw-face{animation:tw-land .25s ease-out}
@keyframes tw-tumble{0%{transform:translate(-3px,0) rotate(-15deg)}45%{transform:translate(2px,-11px) rotate(170deg) scale(.88)}100%{transform:translate(3px,1px) rotate(370deg)}}
@keyframes tw-land{0%{transform:scale(1.16) rotate(9deg)}55%{transform:scale(.92) rotate(-4deg)}100%{transform:none}}
@media(prefers-reduced-motion:reduce){.tw-die.rolling .tw-face:after,.tw-die.rolling .tw-face,.tw-die.rolling .tw-face:after{animation:tw-pips .15s steps(1) infinite}
@keyframes tw-pips{50%{opacity:0}}
.tw-die.landed .tw-face{animation:none}}
.tw-stage .tw-act{width:100%;max-width:520px;display:flex;flex-direction:column;align-items:stretch;gap:8px}
.tw-next{font-size:15px;font-weight:700;padding:11px 18px;border-radius:999px}
.tw-opts{display:flex;flex-direction:column;gap:5px;max-height:170px;overflow:auto}.tw-opts button{text-align:left}
.tw-rpick{display:flex;gap:6px;align-items:center;justify-content:center;flex-wrap:wrap}
.tw-wait{display:flex;gap:8px;align-items:center;justify-content:center;color:var(--tw-mu);font-size:13px;padding:8px}
.tw-banner{position:absolute;left:10%;right:10%;top:41%;text-align:center;background:rgba(20,21,26,.9);color:#fff;font-size:22px;font-weight:800;padding:12px;border-radius:16px;border:2px solid #f2b233;box-shadow:0 14px 40px -12px rgba(0,0,0,.7);animation:twbn .4s cubic-bezier(.2,1.4,.4,1)}
.tw-banner.win{top:35%;font-size:28px;color:#f2b233}
@keyframes twbn{from{opacity:0;transform:scale(.85)}to{opacity:1;transform:none}}
.tw-sticks{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);background:rgba(20,21,26,.88);border-radius:18px;padding:14px 18px;text-align:center;box-shadow:0 14px 40px -12px rgba(0,0,0,.7)}
.tw-sticks .row{display:flex;gap:9px;justify-content:center}
.tw-sticks .st{width:14px;height:70px;border-radius:7px;background:#d9b77c;border:2px solid #8a6a3a;display:inline-block}
.tw-sticks.roll .st{animation:twroll .32s linear infinite}
.tw-sticks .st.mark{background-image:radial-gradient(circle at 50% 22%,#e8554e 0 3px,transparent 3.5px)}.tw-sticks .st.flat{background-color:#f6ead0}.tw-sticks .st.round{background-color:#9b6b32}.tw-sticks .st.back{background-color:#f6ead0;box-shadow:inset 0 0 0 3px #e8554e}
.tw-sticks .res{margin-top:8px;color:#fff}.tw-sticks .res b{font-size:30px;display:block}.tw-sticks .res small{color:#f2b233;font-size:13px}
@keyframes twroll{0%{transform:rotateX(0) translateY(0)}50%{transform:rotateX(180deg) translateY(-10px)}100%{transform:rotateX(360deg) translateY(0)}}
.tw-big{font-size:30px;font-weight:800;fill:#7a2e14}
.tw-hop{animation:twhop .19s ease}@keyframes twhop{from{transform-box:fill-box;transform-origin:center;transform:scale(1.35)}to{transform-box:fill-box;transform-origin:center;transform:scale(1)}}
.tw-ring{animation:twring 1s ease}@keyframes twring{from{opacity:1}to{opacity:.2}}
.tw-target{cursor:pointer}.tw-target:hover circle{fill:rgba(59,130,246,.38)}
/* 오른쪽: 대화창 */
.tw-side{flex:0 0 400px;display:flex;flex-direction:column;min-height:0;background:var(--tw-el);border-left:1px solid var(--tw-bd)}
.tw-tabs{display:flex;gap:4px;padding:10px 12px;border-bottom:1px solid var(--tw-bd)}
.tw-tabs button{flex:1;border:0;background:transparent;color:var(--tw-mu);padding:6px 4px;border-radius:9px;cursor:pointer;font:inherit;font-size:13px;font-weight:600}
.tw-tabs button:hover{color:var(--tw-tx)}.tw-tabs button.on{background:var(--tw-sub);color:var(--tw-tx)}
.tw-log{flex:1;min-height:0;overflow:auto;padding:12px 14px;font-size:13px}
.tw-rec>div{padding:3px 0}.tw-rec .say b{color:var(--tw-gold)}.tw-rec .say i{color:var(--tw-mu)}.tw-rec .game{color:var(--tw-mu)}.tw-rec .sys{color:var(--tw-mu);font-style:italic;opacity:.8}.tw-rec .win{color:var(--tw-gold);font-weight:700}.tw-rec .chat b{color:var(--tw-pri)}
.tw-rec .eng{font-size:10px;font-weight:700;color:var(--tw-mu);border:1px solid var(--tw-bd);border-radius:5px;padding:0 4px;margin-right:6px;vertical-align:1px}.tw-rec .stk{margin-left:6px;letter-spacing:1px;color:var(--tw-mu);font-size:11px}
.tw-guide .tw-card ul{margin:6px 0 0;padding-left:18px}.tw-guide .tw-card li{margin:2px 0;font-size:13px}
.tw-talk{display:flex;flex-direction:column}
.tw-empty{margin:auto;text-align:center;color:var(--tw-mu);font-size:13px;padding:30px 10px}
.tw-m{display:flex;gap:9px;align-items:flex-start;margin-top:12px}
.tw-m.cont{margin-top:3px}
.tw-m .gap{flex:0 0 34px}
.tw-m .col{display:flex;flex-direction:column;align-items:flex-start;min-width:0;max-width:calc(100% - 46px)}
.tw-m .who{font-size:12px;font-weight:700;margin:0 0 4px 3px}
.tw-m .bub{background:var(--tw-sub);padding:8px 12px;border-radius:4px 16px 16px 16px;white-space:pre-wrap;word-break:break-word;font-size:13.5px;line-height:1.5}
.tw-m.cont .bub{border-radius:16px}
.tw-m .bub .act{display:block;font-size:12px;color:var(--tw-mu);font-style:italic;margin-bottom:2px}
.tw-m .bub.only{background:transparent;border:1px dashed var(--tw-bd);color:var(--tw-mu);font-style:italic;font-size:12.5px}
.tw-m.me{justify-content:flex-end}
.tw-m.me .col{align-items:flex-end;max-width:82%}
.tw-m.me .bub{background:var(--tw-pri);color:#fff;border-radius:16px 4px 16px 16px}
.tw-m.me.cont .bub{border-radius:16px}
.tw-m.new .bub{animation:twpop .28s cubic-bezier(.2,1.3,.4,1)}
@keyframes twpop{from{opacity:0;transform:scale(.92) translateY(4px)}to{opacity:1;transform:none}}
.tw-sysline{align-self:center;margin:14px 0 4px;font-size:12px;font-weight:700;color:var(--tw-gold);background:color-mix(in srgb,var(--tw-gold) 14%,transparent);padding:3px 12px;border-radius:999px}
.tw-compose{display:flex;gap:8px;padding:10px 12px;border-top:1px solid var(--tw-bd);align-items:center}
.tw-compose input{flex:1;min-width:0;background:var(--tw-bg);border:1px solid var(--tw-bd);color:var(--tw-tx);border-radius:999px;padding:9px 15px;font:inherit;outline:none}
.tw-compose input:focus{border-color:var(--tw-pri)}
.tw-send{flex:0 0 auto;width:38px;height:38px;border-radius:50%;border:0;background:var(--tw-pri);color:#fff;cursor:pointer;font-size:15px;display:grid;place-items:center}
.tw-send:disabled{opacity:.45;cursor:default}
.tw-dots{display:inline-flex;gap:3px;vertical-align:middle;align-items:center}.tw-dots i{width:6px;height:6px;border-radius:50%;background:currentColor;opacity:.25;animation:twdot 1s infinite}.tw-dots i:nth-child(2){animation-delay:.15s}.tw-dots i:nth-child(3){animation-delay:.3s}
@keyframes twdot{0%,100%{opacity:.25}50%{opacity:1}}
.tw-in2{animation:twin .4s ease}@keyframes twin{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:none}}
@media (max-width:760px){.tw-game{flex-direction:column;overflow:auto}.tw-stage{flex:0 0 auto;overflow:visible;padding:12px 8px}.tw-side{flex:0 0 auto;height:72vh;border-left:0;border-top:1px solid var(--tw-bd)}.tw-pl{min-width:0;padding-right:10px}.tw-callout{max-width:180px}}
`;

export function setup(ctx) {
  // ── 백엔드 요청 ──
  const waits = new Map();
  let seq = 0;
  const offBack = ctx.onBackendMessage((msg) => {
    if (!msg) return;
    if (!msg.requestId) {
      if (msg.type === 'changed' && msg.roomId === S.roomId) refreshRoomSoon();
      if (msg.type === 'error' && msg.roomId === S.roomId) { S.error = String(msg.error || '실패'); render(); }
      return;
    }
    const w = waits.get(msg.requestId);
    if (!w) return;
    waits.delete(msg.requestId);
    if (msg.ok) w.resolve(msg); else w.reject(new Error(msg.error || '실패'));
  });
  const ask = (type, extra = {}, timeout = 60000) => new Promise((resolve, reject) => {
    const requestId = `tw${Date.now()}_${seq++}`;
    waits.set(requestId, { resolve, reject });
    ctx.sendToBackend({ requestId, type, ...extra });
    setTimeout(() => { if (waits.delete(requestId)) reject(new Error('응답 없음')); }, timeout);
  });

  // ── 상태 ──
  const S = { closing: null, chatId: '', st: null, roomId: '', room: null, view: 'lobby', tab: 'talk', error: '', busy: false, all: false, peek: false, form: { game: 'yut', seats: [], pieces: 4, title: '' }, draft: '', shown: new Set(), queue: [], fresh: '', shownRoom: '', trDraft: null, books: null, entries: null, bookId: '', conns: null, preview: '', saidAt: {} };
  const activeChatId = () => { try { return ctx.getActiveChat?.()?.chatId || ''; } catch { return ''; } };
  const fail = (e) => { S.error = e?.message || String(e); S.busy = false; render(); drawer.render(); };
  async function refresh() {
    S.chatId = activeChatId();
    try { S.st = await ask('state', { chatId: S.chatId }); } catch (e) { fail(e); return; }
    if (S.roomId) await refreshRoom();
    render(); drawer.render();
  }
  async function refreshRoom() {
    if (!S.roomId) return;
    try { const r = await ask('room', { roomId: S.roomId }); setRoom(r.room); } catch (e) { S.roomId = ''; S.room = null; S.view = 'lobby'; S.error = e.message; }
  }
  // ── 연출: 새 기록을 사건별 시간표로 재생한다 ──
  // 던짐 = (차례가 바뀌면 배너) → 윷가락 굴림 → 결과 / 이동 = 말이 칸을 따라 걸음 / 잡기·승리 = 효과 / 대사 = 타자.
  // 처음 들어온 방은 지난 기록을 다 보인 채로 시작. 판·말풍선은 「보인 기록」까지의 상태로 그린다.
  function setRoom(room) {
    // 시작 응답보다 먼저 도착한 갱신도 연출이 끝날 때까지 공개하지 않는다.
    if(room?.game==='estate'&&room.id===S.room?.id&&room.state.revision<S.room.state.revision)return;
    if (S.dice && room?.id === S.dice.id) { S.dice.latest = room; return; }
    if (!room) { S.room = null; return; }
    if (S.shownRoom !== room.id) { S.shownRoom = room.id; S.shown = new Set(room.log.map((l) => l.id)); S.queue = []; stopPlay(); S.turnSeat = room.state ? actorId(room.state) : ''; }
    for (const l of room.log) if (!S.shown.has(l.id) && !S.queue.includes(l.id) && !S.taken?.has(l.id)) S.queue.push(l.id);
    if(room.game==='estate' && (!room.state.last || S.firstEstate?.id!==room.id)){
      S.firstEstate={id:room.id,state:room.state};
    }
    S.room = room;
    play();
  }
  // 땅따먹기 기본 재생 시간(ms). 한 칸마다 착지 후 시선이 따라올 시간을 둔다.
  const ESTATE_MS = { roll:2000, read:2600, hop:380, step:600, crossing:1000, arrival:2000,
    settle:2800, card:4200, win:5000, event:1700 };
  const PACE = { slow: 1.6, normal: 1, fast: 0.5 };
  const STEP = { 빽도: -1, 도: 1, 개: 2, 걸: 3, 윷: 4, 모: 5 };
  let playing = false, token = 0, typeT = null;
  const pace = () => PACE[S.st?.settings?.pace] ?? 1;
  const wait = (ms, my) => new Promise((res) => setTimeout(() => res(my === token), ms * pace()));
  const reveal = (id) => { S.shown.add(id); S.fresh = id; };
  function stopPlay() { token++; S.fx?.advance?.(); playing = false; S.curGame = false; S.fx = null; S.typing = null; clearInterval(typeT); }
  async function play() {
    if (playing || !S.queue.length || !S.room) { render(); return; }
    playing = true;
    const my = token;
    while (my === token && S.queue.length && S.room) {
      const id = S.queue[0];
      const l = S.room.log.find((x) => x.id === id);
      S.queue.shift(); (S.taken ||= new Set()).add(id);
      if (!l) continue;
      if (!(await playOne(l, my))) return;
    }
    if (my === token) { playing = false; S.curGame = false; S.fx = null; render(); }
  }
  // 확정된 기록을 재생한다. 주사위 보류와 실제 이동은 별개의 사건일 수 있다.
  async function playEstate(l,my){
    const {motion,estate,decision}=l.ev;
    const r=S.room;
    const before=viewState(r);
    if(decision){
      const tarot=decision.phase==='tarot';
      const fx=S.fx={kind:'decision',...decision};
      render();
      if(!await wait(tarot?1900:2400,my))return false;
      fx.index=decision.selected;
      render();
      if(!await wait(1550,my))return false;
      if(tarot&&estate.card!=null){
        fx.face=estate.card;
        render();
        if(!await wait(1850,my))return false;
      }
      S.fx=null;
    }
    const cash={};
    const scenes=l.ev.scenes||[];
    async function playScenes(stage){
      for(const scene of scenes){
        if(scene.stage!==stage)continue;
        const fx=S.fx={kind:'scene',scene,cash,money:{},lots:scene.lot==null?[]:[scene.lot],
          mover:stage==='land'?motion?.seat:null,pos:motion?.to};
        render();
        if(scene.amount!=null){
          if(!await wait(1900,my))return false;
          for(const [q,sign] of [[scene.from,-1],[scene.to,1]]){
            if(!q)continue;
            fx.money[q.seat]=sign*scene.amount;
            cash[q.seat]=q.cash+fx.money[q.seat];
          }
          fx.done=true;
          render();
          if(!await wait(3200,my))return false;
        }else if(!await wait(3000,my))return false;
        S.fx=null;
      }
      return true;
    }
    if(!await playScenes('start'))return false;
    if(motion && estate){
      const reduced=!!window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
      const path=estatePath(motion.from,motion.to);
      const fx=S.fx={kind:'estate',cash,seat:motion.seat,from:motion.from,path,step:0,
        dice:estate.dice,sum:estate.sum,rolling:motion.roll&&!reduced,reduced,started:Date.now()};
      if(fx.rolling){
        render();
        if(!await wait(ESTATE_MS.roll,my))return false;
        fx.rolling=false;
      }
      if(motion.roll){
        // 확인 버튼은 화면 재생만 이어간다. 이동과 재굴림 요청은 새로 보내지 않는다.
        if(path.length){
          const continued=await new Promise(resolve=>{
            let timer;
            fx.advance=()=>{
              clearTimeout(timer);
              fx.advance=null;
              resolve(my===token);
            };
            if(S.st?.settings?.estateDice!=='manual')timer=setTimeout(fx.advance,ESTATE_MS.read*pace());
            render();
          });
          if(!continued)return false;
        }else{
          render();
          if(!await wait(ESTATE_MS.read,my))return false;
        }
      }
      if(!await playScenes('rolled'))return false;
      S.fx=fx;
      if(path.length){
        fx.walking=true;
        render();
        for(const pos of path){
          fx.step++;
          paintEstateStep(root,fx,before.tiles);
          if(!await wait(pos===0?ESTATE_MS.crossing:ESTATE_MS.step,my))return false;
        }
        fx.arrived=true;
        render();
        if(!await wait(ESTATE_MS.arrival,my))return false;
      }
      S.fx=null;
    }
    if(!motion && !await playScenes('rolled'))return false;
    if(!await playScenes('land'))return false;
    const changes={kind:'settle',money:{},lots:[]};
    if(estate && before.revision===estate.revision-1){
      for(const p of estate.players){
        const delta=p.cash-sideOf(before,p.seat).cash;
        if(delta&&!scenes.length)changes.money[p.seat]=delta;
      }
      for(const t of before.tiles){
        if(!t.base)continue;
        const [owner,level]=estate.plots[t.i]??[null,0];
        if(owner!==t.owner||level!==t.level)changes.lots.push(t.i);
      }
    }
    const changed=changes.lots.length||Object.keys(changes.money).length;
    S.fx=changed||estate?.phase==='roll'?changes:null;
    reveal(l.id);
    render();
    const duration=l.kind==='win'?ESTATE_MS.win:scenes.length?1400:l.text.includes('점술소 「')?ESTATE_MS.card:
      changed?ESTATE_MS.settle:motion&&estate?.phase!=='roll'?400:ESTATE_MS.event;
    if(!await wait(duration,my))return false;
    S.fx=null;
    return true;
  }
  async function playOne(l, my) {
    const r = S.room;
    const ev = l.ev || {};
    const mine = r.seats.find((s) => s.id === l.seat)?.me;
    S.curGame = l.kind === 'game' || l.kind === 'win';
    if(ev.type==='estate')return playEstate(l,my);
    if (l.kind === 'game' && ev.type === 'throw') {
      if (l.seat && l.seat !== S.turnSeat) {
        S.turnSeat = l.seat;
        S.fx = { kind: 'banner', seat: l.seat }; render();
        if (!(await wait(mine ? 450 : 900, my))) return false;
      }
      S.fx = { kind: 'sticks', phase: 'roll', r: ev.r, seat: l.seat, sticks: ev.sticks }; render();
      if (!(await wait(mine ? 650 : 950, my))) return false;
      reveal(l.id); S.fx = { kind: 'sticks', phase: 'show', r: ev.r, seat: l.seat, again: ev.again, sticks: ev.sticks }; render();
      return wait(ev.again ? 1100 : 800, my);
    }
    if (l.kind === 'game' && ev.type === 'move') {
      const path = yutPath(ev.from, STEP[ev.r] ?? 1);
      for (let i = 0; i < path.length; i++) {
        S.fx = { kind: 'move', seat: l.seat, from: ev.from, count: ev.count || 1, at: path[i] }; render();
        if (!(await wait(190, my))) return false;
      }
      reveal(l.id); S.fx = null; render();
      return wait(350, my);
    }
    if (l.kind === 'game' && ev.type === 'capture') {
      reveal(l.id); S.fx = { kind: "pop", at: ev.to, text: "잡았다!" }; render();
      return wait(1000, my);
    }
    if (l.kind === 'win') { reveal(l.id); S.fx = { kind: 'win', seat: l.seat }; render(); return wait(2000, my); }
    if (l.kind === 'say') {
      reveal(l.id); S.fx = null; S.saidAt[l.id] = Date.now();
      const full = l.text || '';
      S.typing = { id: l.id, n: 0 }; render();
      await new Promise((res) => {
        clearInterval(typeT);
        typeT = setInterval(() => {
          if (my !== token || !S.typing) { clearInterval(typeT); res(); return; }
          S.typing.n += 1;
          for (const n of root.querySelectorAll(`[data-typing="${l.id}"]`)) n.textContent = full.slice(0, S.typing.n);
          if (S.typing.n >= full.length) { clearInterval(typeT); res(); }
        }, (r.game==='estate'?48:32) * pace());
      });
      if (my !== token) return false;
      S.typing = null; render();
      return wait(r.game==='estate'?1300+Math.min(3700,full.length*48):500+Math.min(1400,full.length*18),my);
    }
    reveal(l.id); if (l.kind === 'chat') S.saidAt[l.id] = Date.now(); render();
    return l.kind === 'chat' ? true : wait(mine ? 200 : 600, my);
  }
  const skipAll = () => { stopPlay(); for (const id of [...S.queue, ...(S.taken || [])]) S.shown.add(id); S.queue = []; S.taken = new Set(); render(); };
  const visLog = (r) => r.log.filter((l) => S.shown.has(l.id));
  const revealing = () => S.queue.length > 0 || playing;
  const isGameLog = (id) => { const l = S.room?.log.find((x) => x.id === id); return !!l && (l.kind === 'game' || l.kind === 'win'); };
  // 판 사건이 아직 재생 중(대사·잡담만 남았으면 false)
  const gameAhead = () => (playing && S.curGame) || S.queue.some(isGameLog);
  // 보인 기록까지의 판 상태(마지막으로 보인 snap). 다 보였으면 지금 상태.
  const viewState = (r) => {
    const st = r.state;
    if(st?.kind==='estate'&&gameAhead()){
      const shown=visLog(r).findLast(l=>l.ev?.estate);
      if(!shown && S.firstEstate?.id===r.id && S.firstEstate.state.revision<st.revision)return S.firstEstate.state;
      if(shown?.ev.estate && shown.ev.estate.revision<st.revision){
        const frame=shown.ev.estate;
        return {...st,...frame,deal:frame.deal??null,last:{text:shown.text},tiles:st.tiles.map(t=>t.base?{...t,owner:frame.plots[t.i]?.[0]??null,level:frame.plots[t.i]?.[1]??0}:t)};
      }
    }
    if (!st || st.kind==='estate' || st.phase === 'ready' || !revealing()) return st;
    const v = visLog(r);
    for (let i = v.length - 1; i >= 0; i--) if (v[i].snap) return { ...st, phase: 'play', players: st.players.map((p, k) => ({ ...p, pos: v[i].snap.pos[k] || p.pos })), last: v[i].snap.last, results: (v[i].snap.results || []).map((n) => ({ n })), round: v[i].snap.round ?? st.round, turn: v[i].snap.turn ?? st.turn };
    return { ...st, phase: 'play', round: 1, turn: 0, results: [], players: st.players.map((p) => ({ ...p, pos: p.pos.map(() => 'home') })) };
  };
  const sayText = (l) => (S.typing?.id === l.id ? (l.text || '').slice(0, S.typing.n) : l.text || '');
  let rt = null;
  const refreshRoomSoon = () => { clearTimeout(rt); rt = setTimeout(async () => { await refreshRoom(); render(); }, 150); };
  const act = async (type, extra = {}, after) => {
    if (S.busy) return;
    S.busy = true; S.error = ''; render();
    try { const r = await ask(type, extra, 180000); if ((type === 'move' || type === 'throw') && revealing() && !gameAhead()) skipAll(); if (r.room && (type !== 'retryAI' || S.roomId === r.room.id)) setRoom(r.room); after?.(r); } catch (e) { S.error = e.message; }
    S.busy = false; render();
  };
  const enter = async (id) => { skipAll(); S.shownRoom = ''; S.roomId = id; S.view = 'room'; S.tab = 'talk'; S.pickTo = null; S.trDraft = null; S.room = null; await refreshRoom(); render(); };

  // ══════════ 창 ══════════
  // 이세계 편지처럼 앱 화면 전체(mountApp app-overlay). 못 쓰면 떠 있는 창 → 오른쪽 붙이기.
  const root = el('div', { class: 'tw-root' });
  const removeStyle = typeof ctx.dom?.addStyle === 'function' ? ctx.dom.addStyle(CSS) : null;
  let win = null;
  const narrow = () => window.innerWidth < 760;
  const mkPage = () => {
    if (typeof ctx.ui.mountApp !== 'function') throw new Error('mountApp 없음');
    const m = ctx.ui.mountApp({ className: 'tw-mount', position: 'app-overlay' });
    m.root.append(el('div', { class: 'tw-page' }, [root]));
    if (!removeStyle) m.root.append(el('style', { text: CSS }));
    m.setVisible(false);
    let vis = false;
    const onKey = (e) => { if (e.key === 'Escape' && vis && !e.isComposing) { e.preventDefault(); toggle(false); } };
    document.addEventListener('keydown', onKey);
    return { show: () => { vis = true; m.setVisible(true); }, hide: () => { vis = false; m.setVisible(false); }, visible: () => vis, destroy: () => { document.removeEventListener('keydown', onKey); m.destroy(); } };
  };
  const mkFloat = () => {
    const w = Math.min(1040, window.innerWidth - 40), h = Math.min(720, window.innerHeight - 40);
    const fw = ctx.ui.createFloatWidget({ width: w, height: h, initialPosition: { x: Math.max(8, Math.round((window.innerWidth - w) / 2)), y: Math.max(8, Math.round((window.innerHeight - h) / 2)) }, snapToEdge: false, tooltip: '투게더', chromeless: true, touchScrollMode: 'native' });
    root.classList.add('tw-float');
    fw.root.append(el('div', { style: `width:${w}px;height:${h}px` }, [root]));
    if (!removeStyle) fw.root.append(el('style', { text: CSS }));
    fw.setVisible(false);
    for (const ev of ['pointerdown', 'mousedown', 'touchstart']) root.addEventListener(ev, (e) => { if (!e.target.closest?.('.tw-bar') || e.target.closest?.('button')) e.stopPropagation(); }, { passive: true });
    return { show: () => fw.setVisible(true), hide: () => fw.setVisible(false), visible: () => fw.isVisible(), destroy: () => fw.destroy() };
  };
  const mkDock = () => {
    const p = ctx.ui.requestDockPanel({ edge: 'right', title: '투게더', size: 520, minSize: 360, maxSize: 900, resizable: true, startCollapsed: true });
    p.root.append(root);
    if (!removeStyle) p.root.append(el('style', { text: CSS }));
    return { show: () => p.expand(), hide: () => p.collapse(), visible: () => !p.isCollapsed(), destroy: () => p.destroy?.() };
  };
  for (const mk of [mkPage, mkFloat, mkDock]) { try { win = mk(); break; } catch {} }
  const toggle = (force) => {
    if (!win) return;
    const open = force ?? !win.visible();
    if (open) { win.show(); refresh(); } else win.hide();
  };
  // 창 크기가 바뀌면 판 크기를 다시 잰다
  let rzT = null;
  const onResize = () => { clearTimeout(rzT); rzT = setTimeout(() => { if (win?.visible()) render(); }, 120); };
  window.addEventListener('resize', onResize);

  // ── 그리기 ──
  function render() {
    const a = document.activeElement;
    const key = root.contains(a) ? a?.dataset?.k : '';
    const caret = key ? [a.selectionStart, a.selectionEnd] : null;
    const inRoom = S.view === 'room';
    const err = S.error ? el('div', { class: 'tw-err', style: inRoom ? 'margin:8px 12px' : '', text: S.error }) : null;
    root.replaceChildren(bar(), inRoom
      ? el('div', { class: 'tw-body', style: 'padding:0;overflow:hidden;display:flex;flex-direction:column' }, [err, el('div', { style: 'flex:1;min-height:0' }, [roomView()])])
      : el('div', { class: 'tw-body' }, [el('div', { class: 'tw-wrap' }, [err, S.view === 'new' ? newView() : lobbyView()])]));
    if (key) { const n = root.querySelector(`[data-k="${key}"]`); if (n) { n.focus(); try { n.setSelectionRange(caret[0], caret[1]); } catch {} } }
  }
  function beginFinish(room) { S.closing = String(Math.max(10, (room.state?.turns || 0) * (S.st?.settings?.minutesPerTurn ?? 1))); render(); }
  function finishRoom(r) { const m = Number(S.closing); S.closing = null; act('close', { roomId: r.id, minutes: Number.isFinite(m) ? m : null }, () => { S.tab = 'memory'; refresh(); }); }
  function bar() {
    const room = S.view === 'room' ? S.room : null;
    const sub = room ? [room.story?.place, room.story?.startAt != null ? fmtLabel(room.story.startAt) : '', room.status === 'closed' ? '닫힌 방' : ''].filter(Boolean).join(' · ') : S.view === 'new' ? '새 방' : S.st?.chatName ? `${S.st.chatName}` : '캐릭터들과 같이 노는 방';
    return el('div', { class: 'tw-bar' }, [
      S.view !== 'lobby'
        ? el('button', { class: 'tw-btn ghost', text: '← 방 목록', disabled: !!S.dice, onclick: () => { skipAll(); S.view = 'lobby'; S.roomId = ''; S.room = null; S.error = ''; S.closing = null; refresh(); } })
        : el('span', { class: 'tw-logo', html: ICON }),
      el('div', { class: 'ttl' }, [el('b', { text: room ? room.title : '투게더' }), sub ? el('small', { text: sub }) : null]),
      el('span', { class: 'sp' }),
      room ? el('button', { class: `tw-btn ${S.tab === 'rules' ? 'on' : ''}`, text: '📖 규칙', title: '이 게임의 규칙 안내', onclick: () => { S.tab = 'rules'; render(); } }) : null,
      room && room.status === 'open' && !(room.game==='estate'&&viewState(room).phase==='over') ? el('button', { class: 'tw-btn', text: '마무리', disabled: !!S.dice, title: '방을 닫고 기억을 남겨요', onclick: () => beginFinish(room) }) : null,
      el('button', { class: 'tw-x', text: '✕', title: '닫기 (Esc) — 방은 그대로', 'aria-label': '닫기', onclick: () => toggle(false) }),
    ]);
  }

  // ── 방 목록 ──
  async function removeOpenRoom(r) {
    if (S.deleting) return;
    const label = [r.title, r.seatNames.join('·'), r.originChatName, r.status_line].filter(Boolean).join(' — ');
    if (!(await confirmBox(`「${label}」 방을 삭제할까요?\n방 안의 대화와 게임 기록은 복구할 수 없어요. 본편에는 기억이나 종료 메시지가 남지 않아요.`))) return;
    S.deleting = r.id;
    S.error = '';
    render();
    try {
      await ask('deleteRoom', { roomId: r.id, expectedStatus: 'open' }, 180000);
      S.st.rooms = S.st.rooms.filter(x => x.id !== r.id);
      await refresh();
    } catch (e) { fail(e); }
    finally { S.deleting = ''; render(); }
  }
  function lobbyView() {
    const st = S.st;
    if (!st) return el('div', { text: '불러오는 중…' });
    const mine = st.rooms.filter((r) => S.all || r.originChatId === S.chatId);
    const open = mine.filter((r) => r.status === 'open');
    const closed = mine.filter((r) => r.status === 'closed');
    return el('div', {}, [
      el('div', { class: 'tw-row' }, [
        el('button', { class: 'tw-btn pri', text: '＋ 새 방 열기', disabled: !st.chatId, onclick: () => { S.view = 'new'; S.form = { game: 'yut', seats: [], pieces: 4, title: '' }; render(); } }),
        !st.chatId ? el('span', { class: 'm', text: '채팅을 열면 그 채팅의 사람들과 방을 열 수 있어요.' }) : null,
        el('span', { class: 'sp', style: 'flex:1' }),
        el('label', { class: 'm' }, [el('input', { type: 'checkbox', checked: S.all, onchange: (e) => { S.all = e.target.checked; render(); } }), ' 다른 채팅의 방도 보기']),
      ]),
      el('div', { class: 'tw-h', text: `열린 방 ${open.length}` }),
      ...open.map((r) => el('div', { class: 'tw-card' }, [
        el('div', { class: 't', text: `${r.title} — ${r.seatNames.join('·')}` }),
        el('div', { class: 'm', text: [r.status_line, S.all ? r.originChatName : ''].filter(Boolean).join(' · ') }),
        el('div', { class: 'tw-row', style: 'margin-top:6px' }, [
          el('button', { class: 'tw-btn pri', text: '들어가기', disabled: S.deleting === r.id, onclick: () => enter(r.id) }),
          el('button', { class: 'tw-btn', text: S.deleting === r.id ? '삭제 중…' : '방 삭제', disabled: !!S.deleting, onclick: () => removeOpenRoom(r) }),
        ]),
      ])),
      el('div', { class: 'tw-h', text: `지난 방 ${closed.length} — 본편에 넣을 기억: 요약 / 한 줄 / 끄기` }),
      ...closed.map((r) => memoryCard(r)),
    ]);
  }
  function memoryCard(r) {
    const m = r.memory || {};
    return el('div', { class: 'tw-card' }, [
      el('div', { class: 't', text: `${r.title} — ${r.seatNames.join('·')}` }),
      el('div', { class: 'm', text: [r.story?.startAt != null ? `${fmtLabel(r.story.startAt)}${r.story.endAt != null ? `~${fmtHM(r.story.endAt)}` : ''}` : '', r.story?.minutes ? fmtSpan(r.story.minutes) : '', S.all ? r.originChatName : ''].filter(Boolean).join(' · ') }),
      el('div', { style: 'margin:6px 0' }, [m.line || '']),
      r.memoryMode === 'summary' ? el('div', { class: 'm' }, [
        m.result ? el('div', { text: `결과: ${m.result}` }) : null,
        ...(m.scenes || []).map((x) => el('div', { text: `장면: ${x}` })),
        ...(m.feelings || []).map((f) => el('div', { text: `${f.name}: ${f.text}` })),
        ...(m.hooks || []).map((x) => el('div', { text: `남은 말거리: ${x}` })),
      ]) : null,
      el('div', { class: 'tw-row', style: 'margin-top:6px' }, [
        modeSeg(r),
        el('button', { class: 'tw-btn', text: '기록 보기', onclick: () => enter(r.id) }),
        el('button', { class: 'tw-btn', text: '지우기', onclick: async () => { if (!(await confirmBox(`「${r.title}」 방과 기억을 지울까요?`))) return; try { await ask('deleteRoom', { roomId: r.id }); await refresh(); } catch (e) { fail(e); } } }),
      ]),
    ]);
  }
  function modeSeg(r) {
    return el('span', { class: 'tw-seg' }, ['summary', 'line', 'off'].map((k) => el('button', { class: r.memoryMode === k ? 'on' : '', text: MODE_LABEL[k], onclick: async () => { try { await ask('setMemory', { roomId: r.id, mode: k }); await refresh(); } catch (e) { fail(e); } } })));
  }

  // ── 새 방 ──
  function formation(f, st, error) {
    const names = [st.personaName || '나', ...f.seats.map(id => st.candidates.find(c => c.characterId === id)?.name || id)];
    const count = names.length;
    const mode = f.mode || 'solo';
    const buttons = [['solo', '개인전'], ['team', '팀전 · 2 대 2'], ['mixed', '혼합전 · 팀 + 개인']];
    const choose = value => {
      f.mode = value;
      f.groups = names.map((_, i) => i < 2 ? 'A' : value === 'team' ? 'B' : 'solo');
      render();
    };
    const groupNames = mode === 'mixed' ? [['A', 'A팀'], ['solo', '혼자 참가']] : [['A', 'A팀'], ['B', 'B팀']];
    const ready = mode === 'team' ? count === 4 : count >= 3;
    return el('div', {}, [
      el('div', { class: 'tw-h', text: '경기 방식' }),
      el('div', { class: 'tw-seg', style: 'max-width:100%;flex-wrap:wrap' }, buttons.map(([k, label]) => el('button', {
        class: mode === k ? 'on' : '', text: label, onclick: () => choose(k),
      }))),
      mode === 'solo' ? null : el('div', { class: 'tw-card', style: 'margin-top:10px' }, [
        el('div', { class: 'm', text: '한 팀은 말을 공유하고 아래 순서로 번갈아 던져요. 혼자 참가하면 각자 한 진영이에요.' }),
        ...(ready ? names.map((name, i) => el('div', { class: 'tw-row', style: 'justify-content:space-between;margin-top:8px' }, [
          el('span', { text: name + (i ? '' : ' · 나') }),
          el('span', { class: 'tw-seg' }, groupNames.map(([k, label]) => el('button', {
            text: label, class: f.groups[i] === k ? 'on' : '', onclick: () => { f.groups[i] = k; render(); },
          }))),
        ])) : []),
        el('div', { class: 'm', style: 'margin-top:8px', text: error || names.map((n,i) => f.groups[i] === 'A' ? n : '').filter(Boolean).join('·') +
          '  vs  ' + names.filter((_,i) => f.groups[i] !== 'A').join(mode === 'team' ? '·' : '  vs  ') }),
      ]),
    ]);
  }
  function wagerForm(f) {
    const stake = f.stake;
    const preset = (label, kind, text) => el('button', { class: 'tw-btn', text: label, onclick: () => { f.stake = { kind, text }; render(); } });
    return el('div', {}, [
      el('div', { class: 'tw-h', text: '내기 · 선택' }),
      el('div', { class: 'tw-seg' }, [
        el('button', { class: !stake ? 'on' : '', text: '없음', onclick: () => { f.stake = null; render(); } }),
        el('button', { class: stake ? 'on' : '', text: '내기 걸기', onclick: () => { f.stake ||= { kind: 'together', text: '' }; render(); } }),
      ]),
      stake ? el('div', { class: 'tw-card', style: 'margin-top:10px' }, [
        el('div', { class: 'tw-row' }, [
          preset('야식', 'together', '야식 사 주기'),
          preset('소원', 'each', '소원 하나 들어주기'),
          preset('데이트', 'right', '다음 데이트 코스 정하기'),
        ]),
        el('div', { class: 'tw-f' }, [
          el('label', { text: '우승한 사람 또는 팀 전원에게' }),
          el('select', { onchange: e => { stake.kind = e.target.value; } },
            Object.entries(STAKES).map(([k,v]) => el('option', { value: k, selected: k === stake.kind, text: v }))),
          el('input', { value: stake.text, maxLength: 120, placeholder: '직접 적거나 위 예시를 골라 수정하세요', oninput: e => { stake.text = e.target.value; } }),
        ]),
        el('div', { class: 'm', text: '승부가 나면 본편에 약속으로 남아요. 도중에 끝내면 무효예요.' }),
      ]) : null,
    ]);
  }
  function newView() {
    const st = S.st, f = S.form;
    const g = GAMES[f.game];
    let groupError = '';
    if (f.mode && f.mode !== 'solo') {
      try { formSides(['me', ...f.seats].map((_, i) => ({ id: String(i) })), f.mode, f.groups); }
      catch (e) { groupError = e.message; }
    }
    return el('div', {}, [
      el('div', { class: 'tw-h', text: '게임' }),
      el('div', { class: 'tw-row' }, Object.entries(GAMES).map(([k, x]) => el('button', { class: `tw-btn ${f.game === k ? 'on' : ''}`, disabled: !x.ready, text: `${x.name}${x.ready ? '' : ' (준비 중)'}`, onclick: () => { f.game = k; if(k==='estate'){f.mode='solo';f.groups=[];} render(); } }))),
      el('div', { class: 'tw-h', text: `같이 앉을 사람 (나 = ${st.personaName}, ${g.min - 1}~${g.max - 1}명 고르기)` }),
      st.candidates.length ? el('div', { class: 'tw-row' }, st.candidates.map((c) => el('label', { class: 'tw-card', style: 'margin:0;padding:6px 10px;cursor:pointer' }, [
        el('input', { type: 'checkbox', checked: f.seats.includes(c.characterId), onchange: (e) => { if (e.target.checked && f.seats.length >= g.max - 1) { e.target.checked = false; return; }
          if (f.mode && f.mode !== 'solo') {
            if (e.target.checked) f.groups.push(f.groups.filter(g => g === 'A').length < 2 ? 'A' : f.mode === 'team' ? 'B' : 'solo');
            else f.groups.splice(1 + f.seats.indexOf(c.characterId), 1);
          }
          f.seats = e.target.checked ? [...f.seats, c.characterId] : f.seats.filter((x) => x !== c.characterId); render(); } }),
        ` ${c.name}`, c.from === 'story' ? el('span', { class: 'm', text: ' (스토리그룹)' }) : null,
      ]))) : el('div', { class: 'm', text: '이 채팅에 캐릭터가 없어요.' }),
      f.game==='estate'?estateForm(f):formation(f, st, groupError),
      el('div', { class: 'tw-h', text: '선공 결정' }),
      el('div', { class: 'tw-seg', style: 'max-width:100%;flex-wrap:wrap' }, Object.entries(ORDER_METHODS).map(([method, label]) =>
        el('button', { class: (f.orderMethod || 'd20') === method ? 'on' : '', text: label,
          onclick: () => { f.orderMethod = method; render(); } }))),
      el('div', { class: 'm', text: f.orderMethod === 'manual' ? '방에 들어간 뒤 원하는 순서대로 선택해요.' :
        f.orderMethod === 'random' ? '시작할 때 순서를 무작위로 섞어요.' : '높은 숫자부터 시작해요. 동점인 쪽만 다시 굴려요.' }),
      f.game === 'yut' ? el('div', { class: 'tw-f', style: 'max-width:240px;margin-top:10px' }, [el('label', { text: f.mode && f.mode !== 'solo' ? '진영당 말 수' : '말 수' }), el('select', { onchange: (e) => { f.pieces = Number(e.target.value); } }, [1, 2, 3, 4].map((n) => el('option', { value: n, selected: f.pieces === n, text: `${n}개씩` })))]) : null,
      wagerForm(f),
      el('div', { class: 'tw-f', style: 'max-width:360px' }, [el('label', { text: '방 이름(비우면 게임 이름)' }), el('input', { value: f.title, oninput: (e) => { f.title = e.target.value; } })]),
      el('div', { class: 'tw-row' }, [
        el('button', { class: 'tw-btn pri', text: S.busy ? '여는 중…' : '방 열기', disabled: S.busy || !!groupError || f.seats.length < g.min - 1, onclick: () => act('open', { chatId: S.chatId, game: f.game, estate:f.estate, orderMethod: f.orderMethod || 'd20', seats: f.seats, mode: f.mode || 'solo', groups: f.groups || [], stake: f.stake || null, pieces: f.pieces, title: f.title }, (r) => { S.roomId = r.room.id; S.view = 'room'; refresh(); }) }),
        el('button', { class: 'tw-btn', text: '취소', onclick: () => { S.view = 'lobby'; render(); } }),
      ]),
    ]);
  }

  // ── 방 ──
  // 가운데 = 자리 띠(얼굴·말 개수·차례·잠깐 뜨는 말풍선) + 판(시스템 연출) + 사건 한 줄 + 조작. 오른쪽 = 대화창(메신저처럼, 대사만).
  const avUrl = (s) => {
    if (s.characterId) return `/api/v1/characters/${encodeURIComponent(s.characterId)}/avatar?size=sm`;
    const pid = s.me ? s.personaId || S.st?.personaId : '';
    return pid ? `/api/v1/personas/${encodeURIComponent(pid)}/avatar` : '';
  };
  const noAv = new Set();
  function avatar(s, size = 40) {
    const box = el('span', { class: 'tw-av', style: `--c:${s?.color || '#888'};--s:${size}px`, title: s?.name || '' }, [(s?.name || '?').slice(0, 1)]);
    const url = s ? avUrl(s) : '';
    if (url && !noAv.has(url)) {
      const img = el('img', { src: url, alt: '', draggable: false });
      img.addEventListener('error', () => { noAv.add(url); img.remove(); });
      box.append(img);
    }
    return box;
  }
  const dots = () => el('span', { class: 'tw-dots' }, [el('i'), el('i'), el('i')]);
  function diceStage(r) {
    const st = r.state;
    return r.status === 'open' && (st?.orderMethod ?? 'd20') === 'd20' &&
      (st?.phase === 'ready' || (st?.orderMethod === 'd20' && st.orderRolls && !st.last));
  }
  const diceLocked = r => S.busy || S.talking || r.running || r.thinking || revealing() || S.closing != null;
  function diceTray(r) {
    const st = r.state, fx = S.dice, ready = st.phase === 'ready';
    return el('div', { class: 'tw-dice' }, [
      el('small', { text: 'D20 · 선공 결정' }),
      el('strong', { 'aria-live': 'polite', text: fx?.label || (ready ? '내 주사위를 눌러 굴려요' : seatName(r, st.players[0].seat) + ' 선공') }),
      el('div', { class: 'tw-dice-row' }, st.players.map((p,i) => {
        const mine = sideMembers(p).includes('me'), name = seatName(r, p.seat);
        const roll = fx?.faces[i];
        const value = ready ? roll?.value ?? '?' : st.orderRolls[i].at(-1);
        return el('button', { class: 'tw-die ' + (roll?.motion || (!ready && !i ? 'win' : '')),
          disabled: !ready || !mine || diceLocked(r), 'data-die': String(i),
          'aria-label': name + (ready && mine ? ' 주사위 굴리기' : ' 주사위 ' + value),
          onclick: () => rollDice(r) }, [
          el('span', { class: 'tw-face', text: String(value) }),
          el('span', { text: (ready ? (mine ? '나 · ' : '') : (i + 1) + '위 · ') + name }),
        ]);
      })),
    ]);
  }
  async function rollDice(r) {
    if (diceLocked(r) || S.dice || S.room !== r || r.state.phase !== 'ready') return;
    const fx = { id: r.id, label: '주사위를 굴리는 중…', faces: r.state.players.map(() => ({ motion: 'rolling', value: '?' })) };
    S.dice = fx; S.busy = true; S.error = ''; render();
    // 숫자 순환은 화면 효과뿐이다. 실제 값과 동점 재굴림은 엔진의 기록을 사용한다.
    let tick = 0;
    const timer = setInterval(() => {
      tick++;
      fx.faces.forEach((face, i) => {
        if (face.motion !== 'rolling') return;
        face.value = 1 + (tick * 7 + i * 9) % 20;
        const node = root.querySelector(`[data-die="${i}"] .tw-face`);
        if (node) node.textContent = String(face.value);
      });
    }, window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ? 250 : r.game==='estate'?145:75);
    const active = () => S.dice === fx && S.view === 'room' && S.roomId === r.id;
    const pause = ms => new Promise(resolve => setTimeout(resolve, ms * pace()));
    let result;
    try {
      const response = await ask('start', { roomId:r.id, revision:r.state.revision });
      result = response.room;
      const st = result.state;
      const rolls = r.state.players.map(p => st.orderRolls[st.players.findIndex(x => x.seat === p.seat)]);
      for (let round = 0; active() && round < Math.max(...rolls.map(a => a.length)); round++) {
        const indices = rolls.map((a,i) => a.length > round ? i : -1).filter(i => i >= 0);
        if (round) {
          fx.label = '동점! ' + indices.map(i => seatName(r, r.state.players[i].seat)).join(' · ') + ' 다시 굴리기';
          fx.faces.forEach((f,i) => { f.motion = indices.includes(i) ? 'rolling' : ''; });
          render();
        }
        await pause(r.game==='estate'?1800:880);
        for (const i of indices) {
          if (!active()) break;
          const face = fx.faces[i];
          face.motion = 'landed'; face.value = rolls[i][round];
          const node = root.querySelector(`[data-die="${i}"]`);
          if (node) { node.className = 'tw-die landed'; node.querySelector('.tw-face').textContent = String(face.value); }
          await pause(r.game==='estate'?650:190);
        }
        if (active()) await pause(r.game==='estate'?2000:480);
      }
    } catch (e) { if (active()) S.error = e.message; }
    finally {
      clearInterval(timer);
      const here = active();
      S.dice = null; S.busy = false;
      if (here) {
        const latest = fx.latest;
        if (result || latest) setRoom((latest?.state?.revision ?? -1) > (result?.state?.revision ?? -1) ? latest : result);
        render();
      }
    }
  }
  function estateForm(f){
    const cfg=f.estate??={districts:[...DISTRICTS]};
    return el('div',{class:'tw-card'},[
      el('strong',{text:'개인전 · 32칸 · 20라운드'}),
      el('div',{class:'tw-row'},[['market','시세 변동'],['disaster','재난 이벤트']].map(([key,label])=>
        el('label',{},[el('input',{type:'checkbox',checked:cfg[key],onchange:e=>{cfg[key]=e.target.checked;}}),' '+label]))),
      el('details',{},[el('summary',{text:'세계관에 맞게 지역 이름 바꾸기'}),
        el('div',{class:'tw-row'},cfg.districts.map((value,i)=>el('input',{value,maxLength:10,style:'width:108px',placeholder:DISTRICTS[i],
          'aria-label':DISTRICTS[i],oninput:e=>{cfg.districts[i]=e.target.value;}})))])
    ]);
  }
  const estatePic=(index,alt,style='')=>el('img',{src:ESTATE_ART[index],alt,draggable:false,style:'object-fit:contain;max-width:100%;border-radius:10%;'+style});
  const plotPic=(t,step=t.level)=>estatePic(t.group*3+step,['빈터','가게','랜드마크'][step],'height:100%');
  function estateDice(dice,fx){
    const rolling=!!fx?.rolling;
    return el('div',{class:'tw-pair'+(rolling?' rolling':''),role:'img',
      'aria-label':rolling?'주사위 굴리는 중':dice.join(' + ')+' = '+(dice[0]+dice[1]),
      style:'--roll-time:'+ESTATE_MS.roll*pace()+'ms;--elapsed:'+(rolling?Date.now()-fx.started:0)+'ms'},dice.map((value,k)=>{
      // 마주 보는 두 면의 합은 7. 회전이 끝나면 기록된 눈이 정면에 온다.
      const faces=[[0,0],[0,90],[90,0],[-90,0],[0,-90],[0,180]];
      const [x,y]=faces[value-1];
      return el('div',{class:'tw-d6'},[el('div',{class:'tw-cube',style:'--rx:'+(-x)+'deg;--ry:'+(-y)+'deg;--spin:'+(k?-1:1)},faces.map(([a,b],i)=>
        el('div',{class:'tw-pips',style:'transform:rotateX('+a+'deg) rotateY('+b+'deg) translateZ(calc(var(--edge) / 2))'},
          [[5],[1,9],[1,5,9],[1,3,7,9],[1,3,5,7,9],[1,3,4,6,7,9]][i].map(n=>
            el('i',{style:'grid-area:'+Math.ceil(n/3)+'/'+((n-1)%3+1)})))))]);
    }));
  }
  function paintEstateStep(grid,fx,tiles){
    const pawn=grid.querySelector('.tw-jumper');
    if(!pawn)return;
    const pos=fx.path[fx.step-1]??fx.from;
    const [y,x]=estateCell(pos);
    const [py,px]=estateCell(fx.path[fx.step-2]??fx.from);
    pawn.style.gridArea=y+'/'+x;
    pawn.classList.toggle('owned',!!tiles[pos].owner);
    grid.querySelectorAll('.tw-lot').forEach((lot,i)=>{
      lot.classList.toggle('trail',fx.step>0&&fx.path.slice(0,fx.step).includes(i));
      lot.classList.toggle('active',i===pos);
    });
    grid.querySelectorAll('.tw-meter i').forEach((dot,i)=>dot.classList.toggle('lit',i<fx.step));
    const label=grid.querySelector('.tw-distance');
    label.textContent=fx.arrived?tiles[pos].name+' 도착':fx.step+' / '+fx.sum+'칸 · '+tiles[pos].name;
    if(!fx.step||fx.arrived||fx.reduced)return;
    const offset=(a,b)=>'translate(calc('+a+' * (100% + 2px)),calc('+b+' * (100% + 2px)))';
    pawn.animate?.([{transform:offset(px-x,py-y)},{transform:offset((px-x)/2,(py-y)/2)+' translateY(-18%) scale(1.08)'},{transform:'translate(0,0)'}],{duration:ESTATE_MS.hop*pace(),easing:'ease-in-out'});
  }
  // 뒤에 도착한 선택 기록은 결과 공개 전까지 화면에 반영하지 않는다.
  function sceneBody(r,fx){
    const {title,detail,art,amount,due,from,to}=fx.scene;
    const row=[el('strong',{text:title})];
    if(amount==null){
      if(art!=null)row.push(estatePic(art,title,'height:22cqw'));
      row.push(el('div',{text:detail}));
    }else{
      const party=(q,sign)=>{
        const i=q?r.seats.findIndex(s=>s.id===q.seat):-1;
        const person=r.seats[i];
        const balance=q&&fx.done?q.cash+sign*amount:q?.cash;
        return el('div',{class:'tw-party'+(sign>0?' plus':'')},[
          person?estatePic(40+i,person.name,'height:10cqw;--rim:'+person.color):el('span',{style:'font-size:7cqw',text:'🏦'}),
          el('b',{text:person?.name??'은행'}),
          el('small',{text:q?(fx.done?q.cash+' → ':'')+balance+'만':sign>0?'받는 곳':'주는 곳'}),
          el('b',{text:fx.done?(sign>0?'+':'−')+amount+'만':sign>0?'받는 쪽':'내는 쪽'})
        ]);
      };
      row.push(el('div',{class:'tw-transfer'},[party(from,-1),
        el('div',{class:'tw-wire',style:'--send:'+1700*pace()+'ms'},[
          el('span',{text:amount+'만'}),el('i',{text:fx.done?'✓':'🪙',style:fx.done?'animation:none;color:#157044':''}),el('span',{text:'⟶'})
        ]),party(to,1)]),
        el('div',{text:due>amount?'청구 '+due+'만 · 부족 '+(due-amount)+'만':fx.done?'정산 완료':'지급 중…'}));
    }
    return el('div',{class:'tw-scene',role:'status'},row);
  }
  function decisionBody(r,choice){
    const {phase,seat,labels,index,face}=choice;
    const who=seatName(r,seat);
    const p=r.state.players[r.state.turn], t=r.state.tiles[p.pos];
    const contents=[];
    const selected=index!=null;
    const heading=text=>el('strong',{text});
    if(phase==='tarot'){
      contents.push(heading(face!=null?'「'+TAROT[face][0]+'」':selected?who+' · '+labels[index]+' 선택':'🔮 '+who+'의 점술소'),
        el('div',{class:'tw-fan'},labels.map((label,i)=>{
          const open=i===index&&face!=null;
          return el('div',{class:'tw-card-back'+(selected?(i===index?' chosen':' muted'):'')+(open?' face-up':'')},
            [estatePic(open?24+face:44,open?TAROT[face][0]:label)]);
        })),
        el('div',{text:face!=null?TAROT[face][1]:selected?'카드를 펼쳐 볼까요?':who+' 앞에 새 카드가 펼쳐졌어요.'}));
    }else{
      const purchase=phase==='buy'||phase==='build';
      const info={pass:'통행료와 패스권',defend:'방어권',reroll:'운명 변경권',take:'인수 기회',festival:'건축제',sell:'부동산 처분',discard:'카드 정리',roll:'낮잠 섬'};
      contents.push(heading(purchase?t.name+' · '+(phase==='buy'?'토지 매입':'건설'):info[phase]||'선택'));
      if(purchase)contents.push(el('div',{class:'tw-land-row',style:'height:14cqw'},[plotPic(t),phase==='build'?' → ':null,phase==='build'?plotPic(t,t.level+1):null]),
        el('div',{text:'현재 현금 '+p.cash+'만'+(phase==='build'?' · 현재 통행료 '+estateRent(r.state,t)+'만':'')}));
      contents.push(el('div',{class:'tw-land-row'},labels.map((label,i)=>el('span',{
        class:'tw-offer'+(i===index?' picked':''),text:(i===index?'✓ ':'')+label}))));
      contents.push(el('div',{text:who+(selected?' · 선택 완료':' · 고민 중…')}));
    }
    return el('div',{class:'tw-observe'},contents);
  }
  function centralNext(r){
    return r.game==='estate' && r===S.room && r.status==='open' && !r.myTurn &&
      !['ready','over'].includes(r.state.phase) && !diceStage(r) && !r.aiIssue &&
      !r.running && !r.thinking && !revealing() && S.closing==null;
  }
  function estateFinal(r){
    const s=r.state;
    const rows=s.players.map(p=>({...p,total:estateTotal(s,p)})).sort((a,b)=>Number(a.out)-Number(b.out)||b.total-a.total);
    const row=(labels,cls='')=>el('div',{class:'tw-score '+cls},labels.map((text,i)=>el(i===4?'b':'span',{text})));
    const hero=r.seats.findIndex(q=>q.id===s.winners[0]);
    const closing=S.closing!=null&&r.status==='open';
    const main=[
      el('strong',{text:'🏆 '+s.round+'라운드 · 최종 결과',style:'color:#94501a'}),
      el('div',{class:'tw-podium'},[s.winners.length===1&&hero>=0?estatePic(40+hero,seatName(r,s.winners[0])):null,outcomeLabel(r)])
    ];
    if(closing)return [...main,
      el('div',{text:'방을 닫고 본편에 남길 기억을 정리해요.'}),
      el('label',{class:'tw-end-time'},['이야기 시간 ',el('input',{'data-k':'mins',type:'number',min:0,max:10000,value:S.closing,oninput:e=>{S.closing=e.target.value;}}),' 분']),
      el('button',{class:'tw-finish',text:'마무리하고 기억 남기기',disabled:S.busy,onclick:()=>finishRoom(r)}),
      el('button',{text:'취소',onclick:()=>{S.closing=null;render();}})];
    main.push(el('div',{},[
      row(['순위','이름','현금','부동산','총자산'],'head'),
      ...rows.map(p=>{
        const rank=1+rows.filter(q=>!q.out&&q.total>p.total).length;
        const tied=rows.some(q=>!q.out&&q.seat!==p.seat&&q.total===p.total);
        return row([p.out?'파산':(tied?'공동 ':'')+rank+'위',seatName(r,p.seat),p.cash+'만',(p.total-p.cash)+'만',p.total+'만'],s.winners.includes(p.seat)?'gold':'');
      })
    ]));
    main.push(r.status==='open'?el('button',{class:'tw-finish',text:S.busy?'정리 중…':'마무리',disabled:S.busy||S.talking,onclick:()=>beginFinish(r)}):
      el('button',{class:'tw-finish',text:'기억 보기',onclick:()=>{S.tab='memory';render();}}));
    return main;
  }
  function estateView(r,size){
    const fx=S.fx?.kind==='estate'?S.fx:null;
    const s=r.state, p=s.players[s.turn], here=s.tiles[p.pos], me=s.players.find(q=>q.seat==='me');
    const symbol={'출발 광장':'🏁','낮잠 섬':'🏝️','야시장':'🏮','건축제':'🔨','점술소':'🔮','선물 상자':'🎁'};
    const colors=['#ff99b6','#71bcff','#aa89ff','#78d48a','#efb548','#ff866a','#33c7bc','#9eaaff'];
    const tileInfo=t=>[t.name,t.base?(t.owner?seatName(r,t.owner)+' 소유 · '+['빈터','가게','랜드마크'][t.level]+' · 통행료 '+estateRent(s,t)+'만':'매입 '+estatePrice(s,t)+'만'):'',
      ...s.players.filter(q=>!q.out&&q.pos===t.i).map(q=>seatName(r,q.seat)+' 위치')].filter(Boolean).join(' · ');
    const focus=el('div',{class:'tw-land-info',text:!me.out&&s.tiles[me.pos].owner?tileInfo(s.tiles[me.pos]):'칸을 눌러 가격과 소유자를 확인해요.'});
    const track=s.tiles.map(t=>{
      const i=t.i,[row,col]=estateCell(i);
      const owner=r.seats.find(a=>a.id===t.owner);
      return el('button',{class:'tw-lot'+(owner?' owned':'')+(p.pos===i?' active':'')+(S.fx?.lots?.includes(i)?' changed':''),title:tileInfo(t),'aria-label':tileInfo(t),
        style:'grid-area:'+row+'/'+col+';border-bottom:4px solid '+(colors[t.group]||'#cfad77')+';'+(owner?'--owner:'+owner.color+';box-shadow:inset 0 0 0 2px var(--owner)':''),
        onclick:()=>{focus.textContent=tileInfo(t);}},[
        owner?el('span',{class:'tw-owner',text:owner.name}):null,
        t.base?plotPic(t):symbol[t.name],
        el('span',{class:'tw-pawns'},r.seats.map((q,k)=>!(fx?.walking&&fx.seat===q.id)&&s.players.some(v=>v.seat===q.id&&!v.out&&v.pos===i)?
          el('span',{title:q.name,style:'background:'+q.color},[estatePic(40+k,q.name)]):null))
      ]);
    });
    const txt=(text,style='')=>el('div',{text,style});
    const decision=S.fx?.kind==='decision'?S.fx:null;
    const name=seatName(r,fx?.seat??decision?.seat??actorId(s));
    const title=S.fx?.kind==='settle' && s.phase==='roll'?'이번 차례 결과':fx?s.round+' / 20라운드 · '+name:s.phase==='over'?outcomeLabel(r):s.phase==='ready'?'땅따먹기':s.round+' / 20라운드 · '+name+(s.phase==='defend'?' 방어 선택':' 차례');
    const body=[txt(title,'font-size:1.15em;font-weight:900')];
    const final=s.phase==='over'&&!fx&&!decision&&S.fx?.kind!=='scene';
    if(final){
      body.splice(0,1,...estateFinal(r));
    }else if(S.fx?.kind==='scene'){
      body.splice(0,1,sceneBody(r,S.fx));
    }else if(decision){
      body.push(decisionBody(r,decision));
    }else if(fx){
      body.push(estateDice(fx.dice,fx),
        txt(fx.rolling?'주사위를 굴리는 중…':fx.dice.join(' + ')+' = '+fx.sum+(fx.path.length?'칸':''),'font-size:1.25em;font-weight:900'));
      // 결과 확인 버튼이 나올 때 주사위가 위로 튀지 않도록 미리 높이를 확보한다.
      if(fx.path.length&&!fx.walking)body.push(el('div',{style:'display:grid;align-items:center;min-height:max(44px,8cqw)'},[
        fx.advance?el('button',{class:'tw-decision tw-go',text:fx.sum+'칸 이동 ▶',onclick:()=>fx.advance?.()}):null
      ]));
      if(fx.walking){
        const q=r.seats.find(a=>a.id===fx.seat);
        track.push(el('div',{class:'tw-jumper',style:'--seat:'+q.color},[estatePic(40+r.seats.indexOf(q),q.name)]));
        body.push(el('div',{style:'display:grid;align-content:center;min-height:max(44px,8cqw)'},[
          el('div',{class:'tw-meter'},fx.path.map(()=>el('i'))),el('div',{class:'tw-distance'})
        ]));
      }
    }else{
    if(s.dice && s.phase==='reroll')body.push(estateDice(s.dice),txt('주사위 합 '+s.sum+' · 이동 전'));
    if(centralNext(r)){
      body.push(el('button',{class:'tw-next-seat',disabled:S.busy||S.talking,text:'▶ '+name+' 차례 진행',
        onclick:()=>act('nudge',{roomId:r.id,revision:s.revision})}));
    }else if(s.phase==='roll' && !r.myTurn && r.running && !S.curGame){
      body.push(txt(name+' 차례를 준비하고 있어요.'));
    }
    const watching=!r.myTurn && r.status==='open' && actorId(s)!=='me' && ['tarot','buy','build'].includes(s.phase);
    if(watching){
      const labels=s.phase==='tarot'?['왼쪽','가운데','오른쪽'].map(x=>x+' 카드'):
        s.price!=null?estateOptions(s).map(o=>o.label):[];
      body.push(labels.length?decisionBody(r,{phase:s.phase,seat:actorId(s),labels}):txt(name+' · 선택 대기'));
    }else if(s.phase==='tarot'){
      body.push(txt('🔮 점술소 · '+(r.myTurn?'이번에 펼친 카드 중 하나를 골라주세요':name+'의 새 카드')));
    }else if(s.card!=null && (s.phase!=='roll'||S.fx?.kind==='settle')){
      const a=TAROT[s.card];
      body.push(el('div',{class:'tw-land-row'},[estatePic(24+s.card,a[0],'height:clamp(64px,20cqw,135px)'),
        el('div',{},[txt('「'+a[0]+'」','font-weight:900'),txt(a[1]),txt(a[2])])]));
    }else if(['buy','build'].includes(s.phase)){
      body.push(txt(here.name+' · '+(s.phase==='buy'?'땅을 살까요?':'한 단계 더 지을까요?')),
        s.phase==='build'?txt('통행료 '+estateRent(s,here)+'만 → '+estateRent(s,here,here.level+1)+'만'):null,
        el('div',{class:'tw-land-row',style:'height:17cqw'},[plotPic(here),s.phase==='build'?' ➜ ':null,s.phase==='build'?plotPic(here,here.level+1):null]));
    }else if(!s.last){
      body.push(txt('🌳 🏡 🌷','font-size:2em'),txt('타로와 함께하는 마을 여행'));
    }
    if(s.phase==='pass')body.push(txt(here.name+' · '+seatName(r,here.owner)+' 소유','font-weight:900'),
      txt(['빈터','가게','랜드마크'][here.level]+' · 통행료 '+s.price+'만'));
    if(s.phase==='take'||s.phase==='defend'&&s.deal?.card===4){
      const plot=s.tiles[s.deal.tile];
      body.push(txt(seatName(r,plot.owner)+' 소유 '+plot.name+' · '+s.deal.amount+'만에 '+seatName(r,p.seat)+' 인수 제안'));
    }
    const recent=s.phase==='roll'&&visLog(r).findLast(l=>l.ev?.estate);
    const payments=recent?.ev?.estate?.revision===s.revision?recent.ev.scenes?.filter(x=>x.amount!=null):null;
    if(payments?.length&&!s.last?.text?.includes('파산')){
      for(const payment of payments)body.push(receipt(r,payment,false));
    }else if(s.last&&s.phase!=='pass')body.push(txt((s.phase==='roll'?'직전 기록 · ':'')+s.last.text,'overflow-wrap:anywhere;'+(s.phase==='roll'?'font-size:.86em;color:#785743':'')));
    if(s.phase==='reroll'){
      const next=s.tiles[(p.pos+s.sum)%32];body.push(txt('예상 도착 · '+tileInfo(next)));
    }
    if(s.phase==='sell')body.push(txt('부족한 금액 '+(s.debt.amount-p.cash)+'만 · 처분할 땅 선택'));
    if(s.phase==='discard')body.push(txt('보관 한도 초과 · 버릴 카드 선택'));
    if(s.phase==='festival')body.push(txt('무료 건설할 땅 선택'));
    if(r.myTurn&&r.options.length&&!(s.phase==='roll'&&S.fx?.kind==='settle')){
      body.push(el('div',{class:'tw-land-row'},r.options.map(o=>el('button',{
        class:s.phase==='tarot'?'tw-fate':'tw-decision',text:s.phase==='tarot'?'':o.label,'aria-label':o.label,
        disabled:S.busy||gameAhead()||S.closing!=null,onclick:()=>act('estate',{roomId:r.id,optId:o.id,revision:s.revision})},s.phase==='tarot'?[estatePic(44,o.label,'display:block;width:100%;height:100%')]:[]))));
    }
    }
    const hand=el('div',{class:'tw-land-row'},[txt('내 카드'),...me.hand.map(i=>el('span',{class:'tw-item'},[
      estatePic(36+i,ITEMS[i],'height:34px'),ITEMS[i]])),me.hand.length?null:'없음']);
    const board=el('div',{class:'tw-estate',style:'width:'+size+'px'},[
      el('div',{class:'tw-grid'},[...track,el('div',{class:'tw-center'+(final?' final':'')+(s.phase==='tarot'||decision?.phase==='tarot'?' night':'')},[el('div',{class:!fx&&S.curGame?'tw-fresh':''},body)])]),
      focus,final?null:hand,...s.players.filter(q=>!final&&q.omen!=null&&!q.out).map(q=>txt('🔮 '+seatName(r,q.seat)+' · '+TAROT[q.omen][0]+' — '+TAROT[q.omen][2])),
      !final&&s.up!=null?txt('시세 · '+s.labels[s.up]+' +20% / '+s.labels[s.down]+' −20%'):null
    ]);
    if(fx?.walking)paintEstateStep(board,fx,s.tiles);
    return board;
  }
  const outcomeLabel=r=>r.state.winners.map(id=>seatName(r,id)).join(' · ')+(r.state.winners.length>1?' 공동 승리!':' 승리!');
  function roomView() {
    const r = S.room;
    if (!r) return el('div', { style: 'padding:16px', class: 'm', text: '불러오는 중…' });
    const W = root.clientWidth || window.innerWidth, H = root.clientHeight || window.innerHeight;
    const rows = W - 432 > 0 ? Math.ceil(r.seats.length / Math.max(1, Math.floor((W - 432) / 190))) : 1;
    const size = narrow() ? Math.max(240, Math.min(460, W - 24)) : Math.max(260, Math.min(640, W - 400 - 40, H - 60 - rows * 62 - 200));
    let vs = viewState(r);
    const fx=S.fx;
    if(fx?.cash){
      vs={...vs,players:vs.players.map(p=>({...p,cash:fx.cash[p.seat]??p.cash,
        pos:p.seat===fx.mover?fx.pos:p.pos,omen:p.seat===fx.mover?null:p.omen}))};
    }
    return el('div', { class: r.game==='estate'?'tw-game tw-village':'tw-game' }, [
      el('div', { class: 'tw-stage' }, [
        el('div', { class: 'tw-players' }, r.seats.map((s) => playerPill(r, s, vs))),
        diceStage(r) && !S.fx ? diceTray(r) : r.game==='estate'?estateView(vs===r.state?r:{...r,state:vs,myTurn:false,options:[]},narrow()?Math.min(520,W-20):Math.max(340,Math.min(740,W-430,H-265))):boardBox(r, size, vs),
        r.game==='estate'||diceStage(r) || (r.status === 'open' && r.state?.orderRolls && !r.state.last) ? null : eventLine(r, vs),
        r.stake ? el('div', { class: 'm', style: 'max-width:100%;overflow-wrap:anywhere;text-align:center', text: stakeText(revealing() && r.status === 'open' ? { stake: r.stake } : r, r.status === 'closed') }) : null,
        actions(r),
      ]),
      el('div', { class: 'tw-side' }, [
        el('div', { class: 'tw-tabs' }, [['talk', '대화'], ['log', '기록'], ['rules', `규칙${r.rules?.length ? ` +${r.rules.length}` : ''}`], ['tracker', `트래커${r.trackers.length ? ` ${r.trackers.length}` : ''}`], ...(r.status === 'closed' ? [['memory', '기억']] : [])].map(([k, t]) => el('button', { class: S.tab === k ? 'on' : '', text: t, onclick: () => { S.tab = k; render(); } }))),
        S.tab === 'rules' ? rulesView(r) : S.tab === 'tracker' ? trackerView(r) : S.tab === 'memory' ? el('div', { class: 'tw-log' }, [memoryCard(S.st?.rooms.find((x) => x.id === r.id) || r)]) : S.tab === 'log' ? logView(r) : talkView(r),
        aiStatus(r),
        talkInput(r),
      ]),
    ]);
  }
  // 이 자리의 최근 말(자기 다음 던지기 전까지). 방금 나온 말만 말풍선으로 잠깐 띄운다.
  function lastSay(r, s) {
    const v = visLog(r);
    for (let i = v.length - 1; i >= Math.max(0, v.length - 10); i--) {
      if ((v[i].kind === 'say' || v[i].kind === 'chat') && v[i].seat === s.id) return v[i];
      if (v[i].kind === 'game' && v[i].ev?.type === 'throw' && v[i].seat === s.id) return null;
    }
    return null;
  }
  function playerPill(r, s, st) {
    const pl = sideOf(st, s.id);
    const delta=S.fx?.money?.[s.id];
    const turn = st && r.status === 'open' && st.phase !== 'over' && actorId(st) === s.id;
    const nextL = S.queue.length ? r.log.find((l) => l.id === S.queue[0]) : null;
    const thinking = !revealing() && (r.thinking === s.id || (r.thinking === 'table' && !s.me));
    let call = null;
    if (thinking || (nextL?.kind === 'say' && nextL.seat === s.id)) call = el('div', { class: 'tw-callout wait' }, [dots()]);
    else {
      const say = lastSay(r, s);
      const age = say && S.saidAt[say.id] ? Date.now() - S.saidAt[say.id] : Infinity;
      if (say?.text && age < 9000) call = el('div', { class: 'tw-callout', style: `animation-delay:-${Math.max(0, age)}ms` }, [el('div', { class: 'tx', 'data-typing': say.id, text: sayText(say) })]);
    }
    return el('div', { class: `tw-pl ${turn ? 'turn' : ''}`, style: `--c:${s.color}` }, [
      delta?el('span',{class:'tw-cash-delta'+(delta<0?' loss':''),text:(delta>0?'+':'')+delta+'만'}):null,
      st?.kind==='estate'?estatePic(40+r.seats.indexOf(s),s.name,'width:36px;height:36px;border-radius:50%'):avatar(s, 40),
      el('div', { class: 'info' }, [
        el('div', { class: 'nm' }, [pl?.members ? `${pl.members.length > 1 ? pl.seat.slice(-1) + '팀' : '개인'} · ${s.name}` : s.name, s.me ? el('span', { class: 'me', text: '나' }) : null, turn ? el('span', { class: 'tag', text: '차례' }) : null]),
        pl && st.kind==='estate'?el('div',{class:'m',text:st.phase==='ready'?'준비 중':pl.out?'파산':pl.cash+'만 · 자산 '+estateTotal(st,pl)+'만'}):pl ? el('div', { class: 'tw-pcs', title: `대기 ${pl.pos.filter((x) => x === 'home').length} · 판 위 ${pl.pos.filter((x) => x !== 'home' && x !== 'done').length} · 남 ${pl.pos.filter((x) => x === 'done').length}` },
          pl.pos.map((x) => el('span', { class: `tw-pc ${x === 'done' ? 'done' : x === 'home' ? '' : 'on'}` }))) : null,
      ]),
      call,
    ]);
  }
  function receipt(r,scene,full){
    const {from,to,amount,title}=scene;
    const label=(q,delta)=>q?seatName(r,q.seat)+(full?' '+q.cash+' → '+(q.cash+delta)+'만':''):'은행';
    return el('div',{class:'tw-sysline',style:'background:#fff4d9;border:1px solid #dcc493;color:#613c20;border-radius:12px;padding:6px 10px;margin:6px auto;line-height:1.5'},[
      el('b',{text:'🪙 '+title+' '+amount+'만'}),el('div',{},[
        el('span',{style:'color:#942e38',text:label(from,-amount)}),full?' / ':' → ',
        el('span',{style:'color:#126144',text:label(to,amount)})
      ])
    ]);
  }
  // 대화창: 대사와 내 말, 사람 간 지급 내역. 같은 사람이 이어 말하면 얼굴·이름은 한 번만. 지문은 말풍선 안 작은 글씨.
  function talkView(r) {
    const lines = visLog(r).filter((l) => l.kind === 'say' || l.kind === 'chat' || l.kind === 'win' || l.ev?.scenes?.some(x=>x.from&&x.to));
    const out = [];
    let prev = '';
    for (const l of lines.slice(-120)) {
      for(const scene of l.ev?.scenes||[]){
        if(scene.from&&scene.to){out.push(receipt(r,scene,false));prev='';}
      }
      if(l.kind==='game')continue;
      if (l.kind === 'win') { out.push(el('div', { class: 'tw-sysline', text: `🏆 ${l.text || '승리'}` })); prev = ''; continue; }
      const who = r.seats.find((s) => s.id === l.seat);
      const me = !!who?.me;
      const cont = prev === l.seat;
      prev = l.seat;
      const bub = el('div', { class: `bub ${l.text ? '' : 'only'}` }, [
        l.act && l.text ? el('span', { class: 'act', text: l.act }) : null,
        l.text ? el('span', { 'data-typing': l.id, text: sayText(l) }) : l.act || '',
      ]);
      out.push(el('div', { class: `tw-m ${me ? 'me' : ''} ${cont ? 'cont' : ''} ${l.id === S.fresh ? 'new' : ''}` }, [
        me ? null : cont ? el('span', { class: 'gap' }) : avatar(who, 34),
        el('div', { class: 'col' }, [me || cont ? null : el('div', { class: 'who', style: `color:${who?.color || 'inherit'}`, text: who?.name || '' }), bub]),
      ]));
    }
    // 다음 대사를 준비 중이면 그 사람 자리에 「…」
    const nextL = S.queue.length ? r.log.find((l) => l.id === S.queue[0]) : null;
    const waitSeat = nextL?.kind === 'say' ? nextL.seat : !revealing() && r.thinking && r.thinking !== 'table' ? r.thinking : '';
    const waitWho = r.seats.find((s) => s.id === waitSeat && !s.me);
    if (waitWho || (!revealing() && r.thinking === 'table')) out.push(el('div', { class: `tw-m ${waitWho && prev === waitWho.id ? 'cont' : ''}` }, [waitWho ? (prev === waitWho.id ? el('span', { class: 'gap' }) : avatar(waitWho, 34)) : el('span', { class: 'gap' }), el('div', { class: 'col' }, [el('div', { class: 'bub', style: 'color:var(--tw-mu)' }, [dots()])])]));
    const box = el('div', { class: 'tw-log tw-talk' }, out.length ? out : [el('div', { class: 'tw-empty', text: '아직 대화가 없어요.\n아래에 한마디 해 보세요.' , style: 'white-space:pre-line' })]);
    setTimeout(() => { box.scrollTop = box.scrollHeight; }, 0);
    return box;
  }
  function logView(r) {
    const box = el('div', { class: 'tw-log tw-rec' }, [
      r.flow.length ? el('div', { class: 'sys', text: `앞부분 흐름: ${r.flow.join(' ')}` }) : null,
      ...visLog(r).map((l) => {
        const who = r.seats.find((s) => s.id === l.seat);
        if (l.kind === 'say' || l.kind === 'chat') return el('div', { class: l.kind }, [el('b', { text: `${who?.name || ''} ` }), l.act ? el('i', { text: `${l.act} ` }) : null, l.text ? `“${l.text}”` : null]);
        if (l.kind === 'game' || l.kind === 'win') return el('div', { class: l.kind }, [el('span', { class: 'eng', text: '엔진' }), l.text, ...(l.ev?.scenes||[]).filter(x=>x.amount!=null).map(x=>receipt(r,x,true)), l.ev?.sticks ? el('span', { class: 'stk', title: '실제 나온 윷가락 면(■ 배 / □ 등, 첫 가락이 빽도 표시)', text: [...l.ev.sticks].map((x) => (x === '1' ? '■' : '□')).join('') }) : null, l.why ? el('span', { style: 'opacity:.65;font-size:.9em', title: 'AI가 이 수를 고른 까닭', text: ` · 고른 까닭: ${l.why}` }) : null]);
        return el('div', { class: l.kind, text: l.text });
      }),
    ]);
    setTimeout(() => { box.scrollTop = box.scrollHeight; }, 0);
    return box;
  }
  // 규칙 안내(사람이 읽는 것) + 이 방 설정 + 로어북에서 가져온 규칙(등급)
  function rulesView(r) {
    const st = r.state;
    const order = st && st.phase !== 'ready' ? st.players.map(p => seatName(r, p.seat)).join(' → ') : '';
    return el('div', { class: 'tw-log tw-guide' }, [
      el('div', { class: 'tw-card' }, [
        el('div', { class: 't', text: `${GAMES[r.game]?.name || r.game} — 이 방` }),
        el('div', { class: 'm', text: [st?.kind==='estate'?['20라운드',st.market?'시세 변동':'',st.disaster?'재난':''].filter(Boolean).join(' · '):st ? `말 ${st.pieces}개씩` : '', modeName(st), order ? `순서 ${order}` : ''].filter(Boolean).join(' · ') }),
      ]),
      r.stake ? el('div', { class: 'tw-card', text: stakeText(r, r.status === 'closed') }) : null,
      st?.mode ? el('div', { class: 'tw-card', text: '같은 색의 말은 팀 공용이에요. 팀원은 한 바퀴마다 교대하고 추가 던지기는 같은 사람이 해요. 먼저 말을 다 낸 진영이 함께 이겨요.' }) : null,
      ...(r.game === 'yut' ? YUT_GUIDE : ESTATE_GUIDE).map((g) => el('div', { class: 'tw-card' }, [el('div', { class: 't', text: g.t }), el('ul', {}, g.lines.map((x) => el('li', { text: x })))])),
      el('div', { class: 'tw-h', text: '이 방에 더한 규칙 — 고정(절대 안 바뀜) / 판정(엔진 결과 안에서 해석) / 자유(말로 흥정 가능)' }),
      (r.rules || []).length ? null : el('div', { class: 'm', text: '없음. 로어북 항목 「## 이름 [고정|판정|자유]」을 아래에서 「규칙으로」 불러오면 캐릭터들도 그 규칙을 따라요.' }),
      ...(r.rules || []).map((u) => el('div', { class: 'tw-tr' }, [
        el('div', { class: 'tw-row' }, [el('span', { class: 'tw-chip', text: GRADE_LABEL[u.grade] }), el('b', { style: 'flex:1', text: u.name }), el('button', { class: 'tw-btn', text: '빼기', onclick: () => act('saveRules', { roomId: r.id, rules: r.rules.filter((x) => x.id !== u.id) }) })]),
        el('div', { class: 'm', style: 'white-space:pre-wrap', text: u.text.length > 240 ? `${u.text.slice(0, 240)}…` : u.text }),
      ])),
      el('div', { class: 'tw-h', text: '로어북에서 가져오기' }),
      lorebookLink(r),
    ]);
  }
  // 판 아래 사건 한 줄 + 남은 결과
  function eventLine(r, st) {
    const v = visLog(r);
    let last = null;
    for (let i = v.length - 1; i >= 0; i--) if (v[i].kind === 'game' || v[i].kind === 'win' || v[i].kind === 'sys') { last = v[i]; break; }
    const txt = r.status === 'closed' ? r.result : last?.text || '';
    return el('div', { class: `tw-evline ${txt || st?.results?.length ? '' : 'none'}` }, [
      el('span', { class: 'tx', text: txt }),
      st?.results?.length && r.status === 'open' ? el('span', { class: 'm' }, ['남은 결과 ', ...st.results.map((x) => el('span', { class: 'tw-chip', text: x.n }))]) : null,
    ]);
  }
  // 판: SVG + 연출 겹(배너·윷가락·효과)
  const STICK_FLATS = { 도: 1, 개: 2, 걸: 3, 윷: 4, 모: 0, 빽도: 1 };
  function boardBox(r, size, st) {
    const fx = S.fx;
    const seatOf = (id) => r.seats.find((s) => s.id === id);
    const over = [];
    if (fx?.kind === 'banner') over.push(el('div', { class: 'tw-banner', style: `border-color:${seatOf(fx.seat)?.color || '#f2b233'}`, text: `${seatOf(fx.seat)?.name || ''}의 차례` }));
    if (fx?.kind === 'sticks') {
      const flats = STICK_FLATS[fx.r] ?? 0;
      over.push(el('div', { class: `tw-sticks ${fx.phase}` }, [
        el('div', { class: 'row' }, [0, 1, 2, 3].map((i) => { const flat = fx.sticks ? fx.sticks[i] === '1' : i < flats; return el('span', { class: `st ${fx.phase === 'show' ? (flat ? 'flat' : 'round') : ''} ${fx.phase === 'show' && i === 0 ? 'mark' : ''} ${fx.phase === 'show' && fx.r === '빽도' && i === 0 ? 'back' : ''}`, style: `animation-delay:${i * 60}ms` }); })),
        fx.phase === 'show' ? el('div', { class: 'res' }, [el('b', { text: fx.r }), fx.again ? el('small', { text: '한 번 더!' }) : null]) : el('div', { class: 'res' }, [el('small', { text: `${seatOf(fx.seat)?.name || ''} 던지는 중…` })]),
      ]));
    }
    if (fx?.kind === 'win') over.push(el('div', { class: 'tw-banner win', text: `🏆 ${seatName(r, sideOf(st, fx.seat)?.seat || fx.seat)} 승리!` }));
    const pick = r.myTurn && r.state?.phase === 'move' && !gameAhead() && !S.busy ? pickOpts(r) : [];
    return el('div', { class: 'tw-boardbox', style: `width:${size}px;height:${size}px` }, [board(r, size, st, pick), ...over]);
  }
  const STEP_TXT = { 빽도: '1칸 뒤로', 도: '1칸', 개: '2칸', 걸: '3칸', 윷: '4칸', 모: '5칸' };
  const pickResults = (r) => [...new Set((r.options || []).map((o) => o.r))];
  const pickR = (r) => { const rs = pickResults(r); return rs.includes(S.pickR) ? S.pickR : rs[0]; };
  const pickOpts = (r) => (r.options || []).filter((o) => o.r === pickR(r));
  function board(r, size, st = r.state, pick = []) {
    const fx = S.fx;
    const svg = sv('svg', { viewBox: '0 0 100 100', width: size, height: size, class: 'tw-board' });
    const ln = (a, b) => sv('line', { x1: YUT_POS[a][0], y1: YUT_POS[a][1], x2: YUT_POS[b][0], y2: YUT_POS[b][1], stroke: '#8a6a3a', 'stroke-width': 0.6 });
    svg.append(sv('rect', { x: 10, y: 10, width: 80, height: 80, fill: 'none', stroke: '#8a6a3a', 'stroke-width': 0.6 }), ln('o5', 'o15'), ln('o10', 'o0'));
    for (const [n, [x, y]] of Object.entries(YUT_POS)) {
      const big = ['o0', 'o5', 'o10', 'o15', 'c'].includes(n);
      svg.append(sv('circle', { cx: x, cy: y, r: big ? 3.6 : 2.3, fill: big ? '#f6ead0' : '#fbf3df', stroke: '#8a6a3a', 'stroke-width': 0.5 }, [sv('title', { text: nodeName(n) })]));
      const num = /^o(\d+)$/.exec(n)?.[1];
      if (num && num !== '0') svg.append(sv('text', { x, y: y + 0.9, 'text-anchor': 'middle', 'font-size': big ? 2.8 : 2.4, fill: '#a3845a', 'pointer-events': 'none', text: num }));
    }
    svg.append(sv('text', { x: 90, y: 97.5, 'text-anchor': 'middle', 'font-size': 3, fill: '#7a5a2a', text: '출발·참먹이' }));
    if (!st) return svg;
    // 말: 이동 연출 중이면 움직이는 말은 출발 칸에서 빼고 지금 칸에 그린다
    for (const p of st.players) {
      const seat = r.seats.find(s => s.id === sideMembers(p)[0]);
      const g = new Map();
      let skip = fx?.kind === 'move' && sideMembers(p).includes(fx.seat) ? fx.count : 0;
      p.pos.forEach((x) => { if (x === 'home' || x === 'done') return; if (skip && x === fx.from) { skip--; return; } g.set(x, (g.get(x) || 0) + 1); });
      for (const [n, k] of g) {
        const [x, y] = YUT_POS[n];
        svg.append(sv('circle', { cx: x, cy: y, r: 3.3, fill: seat?.color || '#555', stroke: '#fff', 'stroke-width': 0.7 }, [sv('title', { text: `${seatName(r, p.seat)} ${k}개 — ${nodeName(n)}` })]));
        if (k > 1) svg.append(sv('text', { x, y: y + 1.3, 'text-anchor': 'middle', 'font-size': 3.6, 'font-weight': 700, fill: '#fff', text: String(k) }));
      }
    }
    if (fx?.kind === 'move') {
      const seat = r.seats.find((s) => s.id === fx.seat);
      const [x, y] = YUT_POS[fx.at === 'END' ? 'o0' : fx.at] || YUT_POS.o0;
      svg.append(sv('circle', { cx: x, cy: y, r: 4.2, fill: seat?.color || '#555', stroke: '#fff', 'stroke-width': 1, class: 'tw-hop' }));
      if (fx.count > 1) svg.append(sv('text', { x, y: y + 1.4, 'text-anchor': 'middle', 'font-size': 3.8, 'font-weight': 700, fill: '#fff', text: String(fx.count) }));
    }
    if (fx?.kind === 'pop' && YUT_POS[fx.at]) {
      const [x, y] = YUT_POS[fx.at];
      svg.append(sv('circle', { cx: x, cy: y, r: 7, fill: 'none', stroke: '#e8554e', 'stroke-width': 1.2, class: 'tw-ring' }), sv('text', { x, y: y - 8, 'text-anchor': 'middle', 'font-size': 4.2, 'font-weight': 800, fill: '#b3261e', text: fx.text }));
    }
    // 내 차례: 고른 결과로 갈 길(점선)과 움직일 말(고리)
    for (const o of pick) {
      const steps = STEP[o.r] ?? 1;
      const pts = [o.from === 'home' ? YUT_POS.o0 : YUT_POS[o.from], ...yutPath(o.from, steps).map((n) => YUT_POS[n === 'END' ? 'o0' : n])].filter(Boolean);
      svg.append(sv('polyline', { points: pts.map((q) => q.join(',')).join(' '), fill: 'none', stroke: '#3b82f6', 'stroke-width': 0.8, 'stroke-dasharray': '1.6 1.2', 'stroke-linecap': 'round', opacity: 0.85, 'pointer-events': 'none' }));
      if (o.from !== 'home' && YUT_POS[o.from]) svg.append(sv('circle', { cx: YUT_POS[o.from][0], cy: YUT_POS[o.from][1], r: 4.6, fill: 'none', stroke: '#3b82f6', 'stroke-width': 0.7, 'pointer-events': 'none' }));
    }
    // 갈 수 있는 칸을 눌러 고르기
    const byTo = new Map();
    for (const o of pick) { const k = o.to === 'END' ? 'END' : o.to; if (!byTo.has(k)) byTo.set(k, []); byTo.get(k).push(o); }
    for (const [to, os] of byTo) {
      const [x, y] = to === 'END' ? [90, 90] : YUT_POS[to];
      const hit = sv('g', { class: 'tw-target' }, [
        sv('circle', { cx: x, cy: y, r: 5.2, fill: 'rgba(59,130,246,.18)', stroke: '#3b82f6', 'stroke-width': 0.9 }),
        sv('text', { x, y: y - 6.3, 'text-anchor': 'middle', 'font-size': 3.4, 'font-weight': 800, fill: '#1d4ed8', 'pointer-events': 'none', text: `${to === 'END' ? '남!' : os[0].from === 'home' ? `새 말 ${STEP_TXT[os[0].r]}` : STEP_TXT[os[0].r]}${os.some((o) => o.capture?.length) ? ' · 잡기!' : ''}` }),
        sv('title', { text: os.map((o) => o.label).join('\n') }),
      ]);
      hit.addEventListener('click', () => { if (os.length === 1) { S.pickR = null; act('move', { roomId: r.id, revision: st.revision ?? 0, optId: os[0].id }); } else { S.pickTo = to; render(); } });
      svg.append(hit);
    }
    return svg;
  }
  function readyActions(r, box, disabled) {
    const st = r.state, method = st.orderMethod || 'd20';
    if (method === 'd20') {
      box.append(el('div', { class: 'm', style: 'text-align:center', text: '높은 숫자부터 시작해요. 동점인 쪽만 다시 굴려요.' }),
        el('button', { class: 'tw-btn pri tw-next', text: S.dice ? '굴리는 중…' : '게임 시작 · D20 굴리기', disabled: diceLocked(r), onclick: () => rollDice(r) }));
      return;
    }
    const manual = method === 'manual';
    if (S.orderDraft?.id !== r.id) S.orderDraft = { id: r.id, picks: [] };
    const picks = S.orderDraft.picks;
    const hint = manual ? '먼저 할 순서대로 눌러 줘요. 다시 누르면 선택이 풀려요.' :
      '게임을 시작하면 순서를 무작위로 섞어요.';
    box.append(el('div', { class: 'm', style: 'text-align:center', text: '시작 전에는 자유롭게 대화해요. ' + hint }));
    if (manual) box.append(el('div', { class: 'tw-row', style: 'justify-content:center;flex-wrap:wrap' },
      st.players.map(({seat}) => {
        const i = picks.indexOf(seat);
        return el('button', { class: 'tw-btn' + (i >= 0 ? ' on' : ''), disabled: S.busy,
          text: (i >= 0 ? `${i + 1}번 · ` : '') + seatName(r, seat),
          onclick: () => { if (i < 0) picks.push(seat); else picks.splice(i, 1); render(); } });
      })));
    box.append(el('button', { class: 'tw-btn pri tw-next',
      text: '게임 시작 · ' + (manual ? '순서 확정' : '무작위 배정'),
      disabled: disabled || (manual && picks.length !== st.players.length),
      onclick: () => act('start', { roomId: r.id, revision: st.revision, ...(manual ? { picks: [...picks] } : {}) }) }));
  }
  function actions(r) {
    const st = r.state;
    const box = el('div', { class: 'tw-act' });
    if (r.status === 'open' && st) {
      const cur = r.seats.find((s) => s.id === actorId(st));
      const busyAI = r.running || !!r.thinking;
      const mineNow = r.myTurn && (st.phase === 'throw' || st.phase === 'move');
      if (st.orderRolls && !st.last && !diceStage(r)) {
        const order = st.players.map((p, i) => seatName(r, p.seat) + (st.orderRolls[i].length ? ` (${st.orderRolls[i].join('·')})` : '')).join(' → ');
        box.append(el('div', { class: 'tw-res', text: (st.orderMethod ? ORDER_METHODS[st.orderMethod] + ' · ' : '') + cur.name + ' 선공' }),
          el('div', { class: 'm', style: 'text-align:center;overflow-wrap:anywhere', text: order }));
      }
      if (st.phase === 'ready') readyActions(r, box, S.busy || busyAI || revealing());
      else if (revealing() && (gameAhead() || !mineNow)) box.append(el('button', { class: 'tw-btn', text: '⏩ 빨리 보기', onclick: skipAll }));
      else if (r.game==='estate' && st.phase==='over'){ /* 최종 순위와 마무리는 판 중앙에 표시 */ }
      else if (r.game==='estate' && r.myTurn){
        if(diceStage(r))box.append(el('button',{class:'tw-btn pri',text:'🎲 첫 주사위 굴리기',disabled:S.busy,onclick:()=>act('estate',{roomId:r.id,revision:st.revision,optId:'roll'})}));
      }
      else if (st.phase === 'over') box.append(el('div', { class: 'tw-res', text: `${seatName(r, st.players[st.winner].seat)} 승리! 「마무리」로 기억을 남겨요.` }));
      else if (r.myTurn && st.phase === 'throw') box.append(el('button', { class: 'tw-btn pri tw-next', text: S.busy ? '…' : '🎲 윷 던지기', disabled: S.busy, onclick: () => act('throw', { roomId: r.id, revision: st.revision ?? 0 }) }));
      else if (r.myTurn && st.phase === 'move') {
        const cur = pickR(r);
        const list = pickOpts(r).filter((o) => !S.pickTo || o.to === S.pickTo);
        const rs = pickResults(r);
        box.append(
          el('div', { class: 'tw-rpick' }, [el('span', { class: 'm', text: rs.length > 1 ? '어느 결과부터 쓸까요?' : '쓸 결과' }), ...rs.map((x) => el('button', { class: `tw-btn ${x === cur ? 'on' : ''}`, text: `${x} · ${STEP_TXT[x] || ''}`, disabled: S.busy, onclick: () => { S.pickR = x; S.pickTo = null; render(); } }))]),
          el('div', { class: 'm', style: 'text-align:center', text: `「${cur}」은 정확히 ${STEP_TXT[cur]}. 파란 점선 = 말이 가는 길, 파란 칸을 누르거나 아래에서 어느 말을 옮길지 고르세요.` }),
          el('div', { class: 'tw-opts' }, list.map((o) => el('button', { class: 'tw-btn', text: o.label, disabled: S.busy, onclick: () => { S.pickTo = null; S.pickR = null; act('move', { roomId: r.id, revision: st.revision ?? 0, optId: o.id }); } }))));
      } else if (centralNext(r)) { /* 판 중앙에 진행 버튼 표시 */ }
      else if (busyAI) box.append(el('div', { class: 'tw-wait' }, [dots(), r.thinking === 'table' ? ' 다들 반응하는 중' : r.thinking ? ` ${r.seats.find((s) => s.id === r.thinking)?.name || ''}이(가) 고민 중` : ` ${cur?.name || ''} 차례`]));
      else box.append(el('button', { class: 'tw-btn pri tw-next', text: r.aiIssue?.kind === 'choice' && S.st?.settings?.talk!=='off' ? '↻ 선택 재시도' : r.aiIssue ? '응답 건너뛰고 다음 차례' : `다음 ▶ ${cur?.name || ''} 차례`, disabled: S.busy, onclick: () => r.aiIssue?.kind === 'choice' && S.st?.settings?.talk!=='off' ? act('retryAI', {roomId:r.id,issueId:r.aiIssue.id}) : act('nudge', { roomId: r.id }) }));
      if (S.closing != null && !(r.game==='estate' && viewState(r).phase==='over')) box.append(el('div', { class: 'tw-card', style: 'margin:0' }, [
        el('div', { class: 'm', text: '방을 닫으면 기억 묶음을 만들어 본편에 넘겨요(말 양 끔이면 모델 호출 없음). 이 놀이에 흐른 이야기 시간:' }),
        el('div', { class: 'tw-in', style: 'margin-top:6px' }, [
          el('input', { 'data-k': 'mins', type: 'number', min: 0, value: S.closing, oninput: (e) => { S.closing = e.target.value; } }), el('span', { class: 'tw-res', text: '분' }),
          el('button', { class: 'tw-btn pri', text: S.busy ? '정리 중…' : '마무리', disabled: S.busy, onclick: () => finishRoom(r) }),
          el('button', { class: 'tw-btn', text: '취소', onclick: () => { S.closing = null; render(); } }),
        ]),
      ]));
    } else if (r.status === 'closed') {
      box.append(el('div', { class: 'tw-row' }, [el('span', { class: 'tw-res', text: '본편에 넣을 기억:' }), modeSeg(r)]));
    }
    return box;
  }
  function aiStatus(r) {
    if (r.status !== 'open') return null;
    const pending = r.aiPending, issue = r.aiIssue;
    const label = {chat:'대화', reaction:'판 반응', choice:'이동 선택'};
    if (pending) return el('div', { role:'status', class: pending.slow ? 'tw-err' : 'm',
      style:'padding:8px 12px;flex:none', text: pending.slow
        ? 'AI 응답 지연 · ' + label[pending.kind] + ' 생성 중 (10초 경과)'
        : 'AI · ' + label[pending.kind] + ' 생성 중…' });
    if (!issue || S.st?.settings?.talk === 'off') return null;
    const reasons = {
      limit:'요청 한도에 걸렸어요. 잠시 후 다시 시도해 주세요.',
      auth:'인증 또는 권한 오류예요. AI 연결 설정을 확인해 주세요.',
      network:'AI 서버에 연결하지 못했어요.', timeout:'응답 시간이 초과됐어요. 이전 요청에도 비용이 발생할 수 있어요.',
      empty:'AI가 빈 답변을 보냈어요.', format:'답변 형식을 읽지 못했어요.',
      speaker:'누가 한 말인지 확인할 수 없어요.', filtered:'판이나 상황과 맞는 답변이 없어요.',
      silent:'AI가 대사를 보내지 않았어요.', legacy:'답이 없는 마지막 대화가 있어요. 이전 버전이라 원인은 알 수 없어요.',
      failed:'AI 요청을 완료하지 못했어요.',
    };
    return el('div', { class:'tw-err', role:'status', style:'margin:6px 10px;flex:none' }, [
      el('div', {text:label[issue.kind] + ' · ' + (reasons[issue.code] || reasons.failed)}),
      el('button', {class:'tw-btn', style:'margin-top:6px', disabled:S.busy || S.talking || r.running || !!r.thinking,
        text:issue.kind === 'choice' ? '↻ 같은 수로 다시 선택' : '↻ 응답 다시 받기',
        title:'현재 판에서 AI를 다시 호출해요. API 비용이 발생할 수 있어요.',
        onclick:() => act('retryAI',{roomId:r.id,issueId:issue.id})}),
    ]);
  }
  function talkInput(r) {
    if (r.status !== 'open') return null;
    return el('div', { class: 'tw-compose' }, [
      el('input', { 'data-k': 'chat', placeholder: '테이블에 한마디 (「다음」이라고 하면 진행)', value: S.draft, oninput: (e) => { S.draft = e.target.value; }, onkeydown: (e) => { if (e.key === 'Enter' && !e.isComposing) sendChat(r); } }),
      el('button', { class: 'tw-send', title: '말하기', 'aria-label': '말하기', text: S.talking ? '…' : '➤', disabled: !!S.talking || !!S.dice, onclick: () => sendChat(r) }),
    ]);
  }
  const sendChat = async (r) => {
    const t = S.draft.trim();
    if (!t || S.talking || S.dice) return;
    S.draft = ''; S.tab = 'talk'; S.talking = true; S.error = ''; render();
    try { const x = await ask('chat', { roomId: r.id, text: t }, 180000); if (x.room) setRoom(x.room); } catch (e) { S.error = e.message; }
    S.talking = false; render();
  };
  // ── 트래커 ──
  function trackerView(r) {
    if (!S.trDraft) S.trDraft = r.trackers.map((t) => ({ ...t }));
    const list = S.trDraft;
    const seatOpts = r.seats.map((s) => [s.id, s.name]);
    const box = el('div', { class: 'tw-log' }, [
      el('div', { class: 'm', style: 'margin-bottom:6px', text: '판 밖에서 들고 다닐 값(소지금·카드·시트·진행 표시 …). 모두 = 모든 자리가 봄 / 한 자리 = 그 자리만 / 숨김 = 진행 AI만.' }),
      el('label', { class: 'm' }, [el('input', { type: 'checkbox', checked: S.peek, onchange: (e) => { S.peek = e.target.checked; render(); } }), ' 숨김 내용 보기']),
      ...list.map((t, i) => el('div', { class: 'tw-tr' }, [
        el('div', { class: 'tw-row' }, [
          el('input', { 'data-k': `tn${i}`, value: t.name, style: 'flex:1', oninput: (e) => { t.name = e.target.value; } }),
          el('select', { onchange: (e) => { const v = e.target.value; if (v.startsWith('seat:')) { t.scope = 'seat'; t.seat = v.slice(5); } else { t.scope = v; t.seat = ''; } } }, [
            el('option', { value: 'all', selected: t.scope === 'all', text: '모두' }),
            ...seatOpts.map(([id, n]) => el('option', { value: `seat:${id}`, selected: t.scope === 'seat' && t.seat === id, text: `자리: ${n}` })),
            el('option', { value: 'hidden', selected: t.scope === 'hidden', text: '숨김' }),
          ]),
          el('button', { class: 'tw-btn', text: '삭제', onclick: () => { list.splice(i, 1); render(); } }),
        ]),
        t.scope === 'hidden' && !S.peek ? el('div', { class: 'm', text: '(숨김 — 위에서 「숨김 내용 보기」)' }) : el('textarea', { 'data-k': `tv${i}`, value: t.value, oninput: (e) => { t.value = e.target.value; } }),
      ])),
      el('div', { class: 'tw-row' }, [
        el('button', { class: 'tw-btn', text: '＋ 트래커', onclick: () => { list.push({ id: `t${Date.now().toString(36)}`, name: '새 트래커', scope: 'all', seat: '', value: '' }); render(); } }),
        el('button', { class: 'tw-btn pri', text: '저장', disabled: S.busy, onclick: () => act('saveTrackers', { roomId: r.id, trackers: list }, () => { S.trDraft = null; }) }),
        el('button', { class: 'tw-btn', text: '되돌리기', onclick: () => { S.trDraft = null; render(); } }),
      ]),
      el('div', { class: 'tw-h', text: '로어북과 잇기 — 트래커 「## 이름 [모두|자리:이름|숨김]」 / 규칙 「## 이름 [고정|판정|자유]」, 다음 줄부터 본문' }),
      lorebookLink(r),
    ]);
    return box;
  }
  function lorebookLink(r) {
    if (!S.books) return el('button', { class: 'tw-btn', text: '로어북 목록 불러오기', onclick: async () => { try { S.books = (await ask('books')).books; render(); } catch (e) { fail(e); } } });
    return el('div', {}, [
      el('div', { class: 'tw-row' }, [
        el('select', { onchange: async (e) => { S.bookId = e.target.value; S.entries = null; if (S.bookId) { try { S.entries = (await ask('entries', { bookId: S.bookId })).entries; } catch (er) { fail(er); return; } } render(); } }, [el('option', { value: '', text: '로어북 고르기' }), ...S.books.map((b) => el('option', { value: b.id, selected: b.id === S.bookId, text: b.name }))]),
        S.bookId ? el('button', { class: 'tw-btn', text: '이 책에 새 항목으로 저장', onclick: () => act('exportTrackers', { roomId: r.id, bookId: S.bookId }, async () => { S.entries = (await ask('entries', { bookId: S.bookId })).entries; render(); }) }) : null,
      ]),
      ...(S.entries || []).map((e) => el('div', { class: 'tw-row', style: 'margin-top:4px' }, [
        el('span', { style: 'flex:1', text: `${e.comment || '(이름 없음)'} — ${e.preview}` }),
        el('button', { class: 'tw-btn', text: '트래커로', onclick: () => act('importTrackers', { roomId: r.id, entryId: e.id }, () => { S.trDraft = null; }) }),
        el('button', { class: 'tw-btn', text: '규칙으로', onclick: () => act('importRules', { roomId: r.id, entryId: e.id }) }),
        el('button', { class: 'tw-btn', text: '덮어쓰기', onclick: async () => { if (await confirmBox(`「${e.comment || e.id}」 항목을 지금 트래커로 덮어쓸까요?`)) act('exportTrackers', { roomId: r.id, bookId: S.bookId, entryId: e.id }); } }),
      ])),
    ]);
  }

  async function confirmBox(message) {
    try { if (typeof ctx.ui?.showConfirm === 'function') return !!(await ctx.ui.showConfirm({ title: '투게더', message, variant: 'danger', confirmLabel: '확인', cancelLabel: '취소' }))?.confirmed; } catch {}
    return window.confirm(message);
  }

  // ══════════ 서랍 탭 ══════════
  const tab = ctx.ui.registerDrawerTab({ id: 'together-with', title: '투게더', shortName: '투게더', description: '캐릭터들과 같이 노는 방', keywords: ['together', 'game', 'yut', 'trpg', '투게더', '윷놀이', '게임'], headerTitle: '투게더', iconSvg: ICON });
  const drawerBox = el('div', { class: 'tw-root', style: 'border-radius:0;min-height:100%' });
  tab.root.append(drawerBox);
  if (!removeStyle) tab.root.append(el('style', { text: CSS }));
  const drawer = {
    render() {
      const st = S.st;
      const s = st?.settings;
      const conns = S.conns || [];
      const sel = (key, label) => el('div', { class: 'tw-f' }, [el('label', { text: label }), el('select', { onchange: (e) => saveSetting({ [key]: e.target.value }) }, [el('option', { value: '', text: '본편과 같음(기본 연결)' }), ...conns.map((c) => el('option', { value: c.id, selected: s?.[key] === c.id, text: c.name }))])]);
      const num = (key, label, min, max) => el('div', { class: 'tw-f' }, [el('label', { text: label }), el('input', { type: 'number', min, max, value: s?.[key] ?? '', onchange: (e) => saveSetting({ [key]: Number(e.target.value) }) })]);
      const pick = (key, label, opts) => el('div', { class: 'tw-f' }, [el('label', { text: label }), el('select', { onchange: (e) => saveSetting({ [key]: e.target.value }) }, opts.map(([v, t]) => el('option', { value: v, selected: s?.[key] === v, text: t })))]);
      drawerBox.replaceChildren(el('div', { class: 'tw-body' }, [
        el('button', { class: 'tw-btn pri', style: 'width:100%', text: '투게더 열기', onclick: () => toggle(true) }),
        S.error ? el('div', { class: 'tw-err', style: 'margin-top:8px', text: S.error }) : null,
        el('div', { class: 'tw-h', text: '이 채팅의 지난 방 (본편에 넣을 기억)' }),
        ...(st?.rooms || []).filter((r) => r.originChatId === S.chatId && r.status === 'closed').map((r) => memoryCard(r)),
        el('div', { class: 'tw-h', text: '설정(모든 방 공통)' }),
        s ? el('div', {}, [
          !S.conns ? el('button', { class: 'tw-btn', text: '연결 목록 불러오기', onclick: async () => { try { S.conns = (await ask('connections')).connections; drawer.render(); } catch (e) { fail(e); } } }) : null,
          S.conns ? sel('connectionId', '캐릭터 AI 연결(짧은 응답 — 싸고 빠른 것 추천)') : el('div', { class: 'm', text: `캐릭터 AI 연결: ${s.connectionId || '본편과 같음'}` }),
          S.conns ? sel('summaryConnectionId', '정리용 연결(흐름 묶기·마무리 — 비우면 위와 같음)') : null,
          pick('talk', '말 양', [['less', '적게 — 고를 때 짧게, 승리 때'], ['normal', '보통 — 고를 때 + 가끔 반응'], ['more', '많이 — 차례마다 반응'], ['off', '끔 — 모델 안 부름(엔진이 둠)']]),
          pick('autoRun', 'AI 차례', [['step', '한 사람씩 — 「다음」 버튼으로 넘김'], ['toMe', '내 차례까지 이어서']]),
          pick('pace', '연출 속도', [['slow', '느리게'], ['normal', '보통'], ['fast', '빠르게']]),
          pick('estateDice','땅따먹기 · 주사위 결과 확인',[['auto','자동으로 이동'],['manual','내가 눌러서 이동 (모든 참가자)']]),
          num('minutesPerTurn', '한 차례에 흐르는 이야기 시간(분)', 0, 10),
          num('flowAt', '흐름으로 묶는 기준(정리 안 된 기록 수)', 30, 400),
          num('recent', 'AI가 보는 최근 기록 수', 8, 80),
          num('pastLimit', '같은 사람의 지난 놀이 기억을 몇 개까지 보여 줄지', 0, 8),
          num('maxTokens', '캐릭터 응답 최대 토큰', 200, 4000),
          num('cardBudget', '자리마다 캐릭터 카드 분량(글자) — 넘으면 말투·예시 대사·카드 지침은 두고 나머지만 줄임', 1500, 12000),
          pick('koGuide', '한국어 자연화 지침(核心规则)', [['auto', '자동 — 캐릭터 AI 연결이 중국 쪽 모델(DeepSeek·Qwen·GLM·Kimi 등)이면 켬'], ['on', '늘 켬'], ['off', '끔']]),
          el('div', { class: 'tw-f' }, [el('label', { text: '방을 닫으면 본편 채팅에 흔적 남기기(게임·승자·기억 주입·시간 — AI에게는 숨김)' }), el('select', { onchange: (e) => saveSetting({ trace: e.target.value === 'on' }) }, [el('option', { value: 'on', selected: s?.trace !== false, text: '남김' }), el('option', { value: 'off', selected: s?.trace === false, text: '안 남김' })])]),
          presetPanel(s),
        ]) : el('div', { class: 'm', text: '불러오는 중…' }),
        el('div', { class: 'tw-h', text: '본편에 들어가는 글(지금 채팅)' }),
        el('button', { class: 'tw-btn', text: '보기', onclick: async () => { try { S.preview = (await ask('preview', { chatId: S.chatId })).text || '(넣을 것 없음)'; drawer.render(); } catch (e) { fail(e); } } }),
        S.preview ? el('pre', { style: 'white-space:pre-wrap;font-size:12px;background:var(--tw-bg);border:1px solid var(--tw-bd);padding:8px;border-radius:8px', text: S.preview }) : null,
      ]));
    },
  };
  // 본편 프리셋 블록 고르기(0.8.1): 프리셋 → 블록마다 「대화」「정리」 체크. 고른 것은 프리셋 내용을 그때그때 읽어 넣는다.
  const presetPanel = (s) => {
    const picks = s?.presetPicks || [];
    const savePicks = (list) => saveSetting({ presetPicks: list.filter((p) => p.talk || p.memory) });
    const toggle = (pr, b, use, on) => {
      const list = picks.map((p) => ({ ...p }));
      let p = list.find((x) => x.presetId === pr.id && x.blockId === b.id);
      if (!p) { p = { presetId: pr.id, blockId: b.id, name: b.name, presetName: pr.name, talk: false, memory: false }; list.push(p); }
      p[use] = on;
      savePicks(list);
    };
    const pb = S.presetBlocks;
    return el('div', { class: 'tw-f' }, [
      el('label', { text: '본편 프리셋에서 넣을 블록 — 대화 = 테이블 장면, 정리 = 흐름 정리·마무리 기억' }),
      picks.length ? el('div', { class: 'm', style: 'white-space:pre-line;margin-bottom:6px' }, picks.map((p) => el('div', {}, [
        `· ${p.presetName} / ${p.name} (${[p.talk ? '대화' : '', p.memory ? '정리' : ''].filter(Boolean).join('·')}) `,
        el('button', { class: 'tw-btn', style: 'padding:0 6px', text: '빼기', onclick: () => savePicks(picks.filter((x) => x !== p)) }),
      ]))) : el('div', { class: 'm', text: '고른 블록 없음 — 투게더 전용 지침만 들어가요.' }),
      !S.presets
        ? el('button', { class: 'tw-btn', text: '프리셋 목록 불러오기', onclick: async () => { try { S.presets = (await ask('presets')).presets; drawer.render(); } catch (e) { fail(e); } } })
        : el('select', { onchange: async (e) => { S.presetBlocks = null; if (e.target.value) { try { S.presetBlocks = await ask('presetBlocks', { presetId: e.target.value }); } catch (er) { fail(er); } } drawer.render(); } }, [
          el('option', { value: '', text: '프리셋 고르기…' }), ...S.presets.map((p) => el('option', { value: p.id, selected: pb?.preset?.id === p.id, text: p.name })),
        ]),
      pb ? el('div', { style: 'max-height:320px;overflow:auto;border:1px solid var(--tw-bd);border-radius:8px;padding:6px;margin-top:6px' }, pb.blocks.length ? pb.blocks.map((b) => {
        const p = picks.find((x) => x.presetId === pb.preset.id && x.blockId === b.id);
        const box = (use, t) => el('label', { style: 'margin-right:8px;white-space:nowrap' }, [el('input', { type: 'checkbox', checked: !!p?.[use], onchange: (e) => toggle(pb.preset, b, use, e.target.checked) }), ` ${t}`]);
        return el('div', { style: 'padding:4px 0;border-bottom:1px solid var(--tw-bd)', title: b.preview }, [
          el('div', {}, [box('talk', '대화'), box('memory', '정리'), el('b', { text: b.name }), el('span', { class: 'm', text: ` · ${b.size}자${b.enabled ? '' : ' · 본편에선 꺼짐'}` })]),
          el('div', { class: 'm', style: 'font-size:11px;opacity:.75', text: b.preview.slice(0, 120) }),
        ]);
      }) : [el('div', { class: 'm', text: '넣을 수 있는 글 블록이 없어요.' })]) : null,
    ]);
  };
  const saveSetting = async (patch) => { try { const r = await ask('saveSettings', { settings: patch }); if (S.st) S.st.settings = r.settings; drawer.render(); } catch (e) { fail(e); } };
  try { tab.onActivate?.(() => { refresh(); }); } catch {}

  // ── 입력창 버튼 ──
  const action = typeof ctx.ui.registerInputBarAction === 'function' ? ctx.ui.registerInputBarAction({ id: 'together-with', label: '투게더', iconSvg: ICON }) : null;
  const offAction = action?.onClick?.(() => toggle());

  const offs = [];
  try { offs.push(ctx.events.on('CHAT_SWITCHED', () => { if (S.view !== 'room') { S.view = 'lobby'; } refresh(); })); } catch {}

  render();
  drawer.render();
  refresh();

  return () => {
    clearTimeout(rt); clearTimeout(rzT); stopPlay();
    window.removeEventListener('resize', onResize);
    offBack?.(); offAction?.(); for (const o of offs) { try { o?.(); } catch {} }
    try { action?.destroy?.(); } catch {}
    try { tab.destroy?.(); } catch {}
    try { win?.destroy(); } catch {}
    try { removeStyle?.(); } catch {}
  };
}
