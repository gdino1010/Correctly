'use strict';
const {detect}=globalThis.SpellWiseEngine;
const editor=document.getElementById('editor'),preview=document.getElementById('preview'),status=document.getElementById('status'),overlay=document.getElementById('overlay');
const attempt=document.getElementById('attempt'),feedback=document.getElementById('feedback');
let findings=[],current=null;
const modal=overlay.querySelector('.modal'),modeSelect=document.getElementById('popup-mode');
let anchor=null,anchorPart=0;
try{if(localStorage.getItem('spellwise-popup-mode')==='anchored')modeSelect.value='anchored'}catch{}
modeSelect.addEventListener('change',()=>{if(current)closePractice(false);try{localStorage.setItem('spellwise-popup-mode',modeSelect.value)}catch{}});
function positionPopup(){
 if(!current||!overlay.classList.contains('anchored')||!anchor)return;
 if(!anchor.isConnected){closePractice(false);return}
 const r=anchor.getClientRects()[anchorPart]||anchor.getBoundingClientRect();
 const bounds=anchor.closest('.editor-mirror')?.getBoundingClientRect();
 if(r.bottom<0||r.top>innerHeight||(bounds&&(r.bottom<bounds.top||r.top>bounds.bottom))){closePractice(false);return}
 const w=modal.offsetWidth,h=modal.offsetHeight,gap=10;
 const left=Math.max(12,Math.min(innerWidth-w-12,r.left+(r.width-w)/2));
 const above=r.top-h-gap,below=r.bottom+gap;
 const top=above>=12?above:below+h<=innerHeight-12?below:Math.max(12,Math.min(innerHeight-h-12,above));
 modal.style.left=left+'px';modal.style.top=top+'px';
}
window.addEventListener('resize',positionPopup);window.addEventListener('scroll',positionPopup,true);
new ResizeObserver(positionPopup).observe(modal);
document.addEventListener('pointerdown',e=>{if(current&&overlay.classList.contains('anchored')&&!modal.contains(e.target))closePractice(false)},true);
document.addEventListener('keydown',e=>{if(current&&e.key==='Escape'){e.preventDefault();closePractice()}});

const mirror=document.getElementById('editor-mirror'),mirrorInner=document.getElementById('editor-mirror-inner');
function syncMirror(){mirror.style.width=(editor.clientWidth)+'px';mirror.style.height=(editor.clientHeight)+'px';mirror.scrollTop=editor.scrollTop;mirror.scrollLeft=editor.scrollLeft;}
function renderMirror(text){mirrorInner.replaceChildren();let i=0;for(const f of findings){mirrorInner.append(document.createTextNode(text.slice(i,f.start)));const mark=document.createElement('mark');mark.textContent=f.word;mirrorInner.append(mark);i=f.end}mirrorInner.append(document.createTextNode(text.slice(i)+'\n'));syncMirror()}
editor.addEventListener('scroll',()=>{syncMirror();positionPopup()});new ResizeObserver(syncMirror).observe(editor);
editor.addEventListener('click',e=>{if(editor.selectionStart!==editor.selectionEnd)return;const pos=editor.selectionStart;const f=findings.find(f=>pos>=f.start&&pos<=f.end);if(!f)return;const marks=mirrorInner.querySelectorAll('mark');const mark=marks[findings.indexOf(f)];if(mark&&Array.from(mark.getClientRects()).some(r=>e.clientX>=r.left-2&&e.clientX<=r.right+2&&e.clientY>=r.top-3&&e.clientY<=r.bottom+5))openPractice(f,mark,e)});
editor.addEventListener('keydown',e=>{if(e.altKey&&e.key==='Enter'){const f=findings.find(f=>editor.selectionStart>=f.start&&editor.selectionStart<=f.end);if(f){e.preventDefault();openPractice(f)}}});
const statsKey='spellwise-stats-v1';
let stats={attempts:0,firstTries:0,fixed:0};
try{stats={...stats,...JSON.parse(localStorage.getItem(statsKey)||'{}')}}catch{}
function save(){try{localStorage.setItem(statsKey,JSON.stringify(stats))}catch{} renderStats()}
function renderStats(){document.getElementById('practiced').textContent=stats.attempts;document.getElementById('fixed').textContent=stats.fixed;document.getElementById('accuracy').textContent=stats.attempts?Math.round(stats.firstTries/stats.attempts*100)+'%':'—'}
function update(){const text=editor.value;findings=detect(text);renderMirror(text);const count=text.trim()?text.trim().split(/\s+/).length:0;document.getElementById('word-count').textContent=count+' word'+(count===1?'':'s');status.textContent=findings.length?findings.length+' possible '+(findings.length===1?'error':'errors'):'No errors found';status.classList.toggle('all-good',!findings.length);preview.replaceChildren();if(!text){const s=document.createElement('span');s.className='empty';s.textContent='Your text will appear here with spelling suggestions.';preview.append(s);return}
  let index=0;for(const [i,f] of findings.entries()){preview.append(document.createTextNode(text.slice(index,f.start)));const b=document.createElement('button');b.type='button';b.className='misspelled';b.textContent=f.word;b.title='Practice spelling '+f.replacement;b.addEventListener('click',()=>openPractice(f,b));preview.append(b);index=f.end}preview.append(document.createTextNode(text.slice(index)))
}
function openPractice(f,element,event){current={...f,errors:0,recorded:false};anchor=element||mirrorInner.querySelectorAll('mark')[findings.indexOf(f)];anchorPart=0;if(event&&anchor){const i=Array.from(anchor.getClientRects()).findIndex(r=>event.clientY>=r.top-3&&event.clientY<=r.bottom+5&&event.clientX>=r.left-2&&event.clientX<=r.right+2);if(i>=0)anchorPart=i}const inline=modeSelect.value==='anchored'&&!!anchor;overlay.classList.toggle('anchored',inline);modal.setAttribute('aria-modal',String(!inline));modal.style.left='';modal.style.top='';document.getElementById('answer').textContent=f.replacement;attempt.value='';feedback.textContent='';overlay.hidden=false;positionPopup();if(current)attempt.focus({preventScroll:true})}
function closePractice(refocus=true){overlay.hidden=true;current=null;anchor=null;if(refocus!==false)editor.focus({preventScroll:true})}
function checkAttempt(){if(!current)return;let value=attempt.value.trim(),target=current.replacement;if(!value){feedback.textContent='Type the word before checking.';return}
  if(!current.recorded){stats.attempts++;current.recorded=true;if(value.toLowerCase()===target.toLowerCase())stats.firstTries++;save()}
  if(value.toLowerCase()!==target.toLowerCase()){current.errors++;feedback.textContent='Not quite. Look at the spelling above and try again.';attempt.select();return}
  // Locate the original instance safely even after edits.
  let text=editor.value,pos=current.start;
  if(text.slice(pos,pos+current.word.length)!==current.word){closePractice();update();return}
  editor.value=text.slice(0,pos)+target+text.slice(pos+current.word.length);stats.fixed++;save();closePractice();update();editor.setSelectionRange(pos+target.length,pos+target.length)
}
editor.addEventListener('input',()=>{if(current)closePractice(false);update()});document.getElementById('submit').addEventListener('click',checkAttempt);attempt.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();checkAttempt()}if(e.key==='Escape')closePractice()});document.getElementById('dismiss').addEventListener('click',closePractice);document.getElementById('cancel').addEventListener('click',closePractice);overlay.addEventListener('click',e=>{if(e.target===overlay)closePractice()});document.getElementById('sample').addEventListener('click',()=>{editor.value='I went to the restaraunt and recieved my order. Definately, the food was beutiful!';update()});document.getElementById('clear').addEventListener('click',()=>{editor.value='';update();editor.focus()});document.querySelectorAll('[data-text]').forEach(b=>b.addEventListener('click',()=>{editor.value=b.dataset.text;update();window.scrollTo({top:document.querySelector('.panel').offsetTop-24,behavior:'smooth'})}));
let dark=false;try{dark=localStorage.getItem('spellwise-theme')==='dark'}catch{};document.body.classList.toggle('dark',dark);function themeLabel(){document.getElementById('theme').textContent=dark?'☀ Light mode':'☾ Dark mode'}themeLabel();document.getElementById('theme').addEventListener('click',()=>{dark=!dark;document.body.classList.toggle('dark',dark);themeLabel();try{localStorage.setItem('spellwise-theme',dark?'dark':'light')}catch{}});
renderStats();update();
