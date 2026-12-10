(function(){
"use strict";
const $=s=>document.querySelector(s);
const resultEl=$("#result"),statusEl=$("#status"),input=$("#q"),micBtn=$("#micBtn"),form=$("#searchForm"),groupsEl=$("#groups");
const GROUPS=[["reality","Reality"],["self","The self"],["krishna","Krishna, Arjuna and the text"],["nature","Nature and the gunas"],["path","Paths and practice"],["mind","Mind and senses"],["virtue","Virtues"],["obstacle","Obstacles"],["goal","The goal"],["epithet","Names of Krishna and Arjuna"],["people","People of the story"],["beings","Gods, sages and beings"],["places","Places, texts and things"]];
const NAME_GROUPS=new Set(["epithet","people","beings","places"]);
const FILLER=new Set(["gita","geeta","define","definition","meaning","meanings","mean","means","of","the","what","whats","is","in","a","an","please","word","tell","me","about","explain","look","up","search","for","to","and","hey","siri","bhagavad","bhagavat","show","open","find"]);
const CMD=new Set([...FILLER].filter(w=>!["gita","geeta","bhagavad","bhagavat"].includes(w)));
const byKey=new Map(LEXICON.map(e=>[e.k,e]));

function norm(s){return s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g,"").replace(/[^a-z0-9\s-]/g," ").replace(/\s+/g," ").trim();}
function phon(s){
  s=norm(s).replace(/[\s-]+/g,"");
  s=s.replace(/^gy|^gn/,"jn").replace(/chh|ch/g,"c").replace(/sh/g,"s").replace(/([bdgkptjc])h/g,"$1")
     .replace(/w/g,"v").replace(/aa/g,"a").replace(/ee|ii/g,"i").replace(/oo|uu/g,"u").replace(/ri/g,"r")
     .replace(/(.)\1+/g,"$1").replace(/a[mnh]$/,"a").replace(/h$/,"");
  return s;
}
function lev(a,b){
  if(a===b)return 0;const m=a.length,n=b.length;if(!m)return n;if(!n)return m;
  let prev=new Array(n+1),cur=new Array(n+1);for(let j=0;j<=n;j++)prev[j]=j;
  for(let i=1;i<=m;i++){cur[0]=i;for(let j=1;j<=n;j++){cur[j]=Math.min(prev[j]+1,cur[j-1]+1,prev[j-1]+(a[i-1]===b[j-1]?0:1));}[prev,cur]=[cur,prev];}
  return prev[n];
}
// Aliases lose the same filler words the query loses ("son of kunti" -> "sonkunti"), and keep their full form too.
function formOf(f){return {n:norm(f).replace(/[\s-]+/g,""),p:phon(f)};}
function stripFiller(f){const w=norm(f).split(" ").filter(x=>x&&!FILLER.has(x));return w.length?w.join(" "):f;}
const INDEX=LEXICON.map(e=>{const seen=new Set(),forms=[];for(const f of [e.k,e.iast,...e.al]){for(const g of [f,stripFiller(f)]){const o=formOf(g);if(!seen.has(o.n)){seen.add(o.n);forms.push(o);}}}return {e,forms};});
function scoreEntry(ix,qn,qp){
  let best=99;
  for(const f of ix.forms){
    if(f.n===qn)return 0;
    if(f.p===qp)best=Math.min(best,1);
    else if(qn.length>=4&&f.n.startsWith(qn))best=Math.min(best,1.5);
    else{const d=lev(f.p,qp);const allow=Math.max(1,Math.floor(Math.max(f.p.length,qp.length)/4));if(d<=allow)best=Math.min(best,1+d);}
  }
  return best;
}
function hasDevanagari(s){return /[ऀ-ॿ]/.test(s);}
function match(raw){
  raw=(raw||"").trim();if(!raw)return {hits:[]};
  if(hasDevanagari(raw)){const d=raw.replace(/[^ऀ-ॿ]/g,"");const hits=LEXICON.filter(e=>e.dev.replace(/[^ऀ-ॿ]/g,"").includes(d)).map(e=>({e,s:0}));return {hits};}
  let words=norm(raw).split(" ").filter(w=>w&&!FILLER.has(w));
  if(!words.length)words=norm(raw).split(" ").filter(w=>w&&!CMD.has(w));
  if(!words.length)words=norm(raw).split(" ").filter(Boolean);
  // Longer spans win ties: the whole phrase first, then adjacent pairs, then single words.
  const queries=new Map();
  queries.set(words.join(""),0);
  if(words.length>1){for(let i=0;i<words.length-1;i++)queries.set(words[i]+words[i+1],0.25);words.forEach(w=>{if(!queries.has(w))queries.set(w,0.5);});}
  const scores=new Map();
  for(const [q,pen] of queries){const qp=phon(q);for(const ix of INDEX){let s=scoreEntry(ix,q,qp);if(s<99){s+=pen;const cur=scores.get(ix.e.k);if(cur===undefined||s<cur)scores.set(ix.e.k,s);}}}
  const hits=[...scores.entries()].map(([k,s])=>({e:byKey.get(k),s})).sort((a,b)=>a.s-b.s||LEXICON.indexOf(a.e)-LEXICON.indexOf(b.e));
  return {hits};
}

function esc(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function verseUrl(ref){const [c,v]=ref.split(".");return `https://www.holy-bhagavad-gita.org/chapter/${c}/verse/${v}`;}
function dictUrls(e){const w=e.k.split("-")[0];return [["Wisdom Library",`https://www.wisdomlib.org/definition/${encodeURIComponent(w)}`],["learnsanskrit.cc",`https://www.learnsanskrit.cc/translate?search=${encodeURIComponent(w)}&dir=se`]];}

// Pathways: named routes of 3-5 one-line steps. Step kinds: v = verse, k = lexicon entry, p = practice.
function stepHtml([kind,ref,text]){
  if(kind==="v")return `<li><a class="ref" href="${verseUrl(ref)}" target="_blank" rel="noopener" title="Open verse ${ref}">${ref}</a><span>${esc(text)}</span></li>`;
  if(kind==="k"){const r=byKey.get(ref);if(r)return `<li><button type="button" class="ref key" data-k="${r.k}">${esc(r.iast)}</button><span>${esc(text)}</span></li>`;}
  return `<li><span class="ref practice" aria-hidden="true">·</span><span>${esc(text)}</span></li>`;
}
function pathsHtml(e){
  if(e.paths&&e.paths.length)return `<section><h3>Pathways to dive deeper</h3>${e.paths.map(p=>`<div class="path"><h4>${esc(p.t)}</h4><ol class="teach steps">${p.s.map(stepHtml).join("")}</ol></div>`).join("")}</section>`;
  if(!(e.more&&e.more.length)&&!(e.rel&&e.rel.length))return "";
  return `<section><h3>Go deeper: more shlokas</h3><div class="chips">${(e.more||[]).map(([r,t])=>`<a class="chip" href="${verseUrl(r)}" target="_blank" rel="noopener"><span class="ref">${r}</span>${esc(t)}</a>`).join("")}</div></section>
  <section><h3>Related concepts</h3><div class="chips">${(e.rel||[]).map(k=>byKey.get(k)).filter(Boolean).map(r=>`<button type="button" class="chipbtn" data-k="${r.k}">${esc(r.iast)}</button>`).join("")}</div></section>`;
}
function render(e,alts){
  const altHtml=alts&&alts.length?`<div class="alts"><span>Did you mean</span>${alts.map(a=>`<button type="button" class="chipbtn" data-k="${a.k}">${esc(a.iast)}</button>`).join("")}</div>`:"";
  resultEl.innerHTML=`${altHtml}<article class="entry" id="entry">
  <div class="dev" lang="sa">${esc(e.dev)}</div>
  <h2>${esc(e.iast)}</h2>
  <p class="en">${esc(e.en)}</p>
  <div class="tools">
    ${dictUrls(e).map(([n,u])=>`<a class="chip" href="${u}" target="_blank" rel="noopener">${n} ↗</a>`).join("")}
  </div>
  <section><h3>At its root</h3><p>${esc(e.root)}</p></section>
  <section><h3>${NAME_GROUPS.has(e.g)?"Where it appears":"What the Gita teaches"}</h3><ol class="teach">${(e.teach||[]).map(([r,t])=>`<li><a class="ref" href="${verseUrl(r)}" target="_blank" rel="noopener" title="Open verse ${r}">${r}</a><span>${esc(t)}</span></li>`).join("")}</ol></section>
  ${e.apply?`<section><h3>In practice</h3><p>${esc(e.apply)}</p></section>`:""}
  ${pathsHtml(e)}
  </article>`;
  document.title=`${e.iast} · Gita Lexicon`;
}
function renderUnknown(raw,hits){
  const sugg=hits.slice(0,6).map(h=>`<button type="button" class="chipbtn" data-k="${h.e.k}">${esc(h.e.iast)}</button>`).join("");
  const w=encodeURIComponent(norm(raw).replace(/\s+/g,""));
  resultEl.innerHTML=`<div class="unknown"><h2>"${esc(raw)}" is not in the Gita lexicon yet</h2>
  <p>${sugg?"Close matches:":"Nothing close. Try another spelling, or browse below."}</p>
  ${sugg?`<div class="chips" style="margin-bottom:14px">${sugg}</div>`:""}
  <div class="chips"><a class="chip" href="https://www.wisdomlib.org/definition/${w}" target="_blank" rel="noopener">Wisdom Library ↗</a><a class="chip" href="https://www.learnsanskrit.cc/translate?search=${w}&dir=se" target="_blank" rel="noopener">learnsanskrit.cc ↗</a></div></div>`;
}

let currentKey=null;
function show(key,opts){
  const e=byKey.get(key);if(!e)return;
  currentKey=key;
  const alts=(opts&&opts.alts)||[];
  render(e,alts);
  setStatus("");
  if(location.hash.slice(1)!==key){try{history.replaceState(null,"","#"+key);}catch(_){}}
  if(opts&&opts.scroll!==false){resultEl.scrollIntoView({block:"start",behavior:"smooth"});}
}
function lookup(raw,opts){
  opts=opts||{};
  const {hits}=match(raw);
  if(!hits.length){renderUnknown(raw,[]);setStatus("");return;}
  const best=hits[0];
  if(best.s>3){renderUnknown(raw,hits);setStatus("");return;}
  const alts=hits.slice(1).filter(h=>h.s<=best.s+1&&h.e.k!==best.e.k).slice(0,4).map(h=>h.e);
  input.value=best.e.iast;
  show(best.e.k,{alts,scroll:opts.scroll});
}
function setStatus(msg,err){statusEl.textContent=msg||"";statusEl.classList.toggle("err",!!err);}

// Speech input
const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
// On iPhone and iPad the Web Speech API cannot currently both hear repeatedly and release the microphone
// (WebKit bug 321436, iOS 27: a session cut with stop() or abort() leaves the next one deaf, and a session
// left alone keeps recording). So on Apple touch devices the microphone button hands over to the system
// keyboard's dictation key, which uses Apple's own recogniser and stops itself. Other browsers use the
// Web Speech API with a bounded session.
const APPLE_TOUCH=/iP(hone|ad|od)/.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);
const USE_DICTATION=APPLE_TOUCH;
let session=null,micLog=[];
function logMic(ev){micLog.push(ev);if(micLog.length>12)micLog.shift();const d=$("#diag");if(d&&d.dataset.base!==undefined)d.textContent=d.dataset.base+" Microphone events: "+micLog.join(" > ")+".";}
function setMic(on){micBtn.classList.toggle("listening",on);micBtn.setAttribute("aria-pressed",on?"true":"false");}

// Apple devices: open the keyboard on the search field and look the word up once dictation pauses.
let dictTimer=null;
function startDictation(){
  input.value="";input.focus();logMic("keyboard");
  setStatus("Tap the microphone key on the keyboard, say the word, and the entry opens by itself.");
}
input.addEventListener("input",()=>{
  if(!USE_DICTATION)return;
  clearTimeout(dictTimer);
  const v=input.value.trim();if(v.length<3)return;
  dictTimer=setTimeout(()=>{const m=match(v);if(m.hits.length&&m.hits[0].s<=1){logMic("dictated");input.blur();lookup(v,{});}},1100);
});
input.addEventListener("blur",()=>{if(USE_DICTATION&&statusEl.textContent.startsWith("Tap the microphone key"))setStatus("");});

// Other browsers: Web Speech API, one bounded session per tap.
function closeSession(s,reason){
  if(s.closed)return;s.closed=true;if(session===s)session=null;
  clearTimeout(s.hard);clearTimeout(s.quiet);setMic(false);logMic(reason);
  if(s.rec&&reason!=="end"){try{s.rec.stop();}catch(_){}}
  if(s.alts.length&&!s.lookedUp){s.lookedUp=true;pick(s);}
  else if(s.lookedUp){}
  else if(reason==="no-speech"||reason==="end"||reason==="timeout"||reason==="quiet")setStatus("Did not catch that. Tap the microphone and try again.",true);
  else if(reason==="tap"){if(statusEl.textContent.startsWith("Listening")||statusEl.textContent.startsWith("Heard"))setStatus("");}
  else if(reason==="not-allowed"||reason==="service-not-allowed")setStatus("Microphone access was refused here. Allow it in the browser, or use the Siri shortcut.",true);
  else setStatus("Speech input failed ("+reason+").",true);
}
function pick(s){
  let chosen=s.alts[0];
  for(const a of s.alts){const m=match(a);if(m.hits.length&&m.hits[0].s<=1){chosen=a;break;}}
  input.value=chosen;lookup(chosen,{});
}
function startListening(){
  if(USE_DICTATION){startDictation();return;}
  if(!SR){setStatus("Speech input is not available in this browser. Type the word, or use the Siri shortcut.",true);return;}
  if(session){closeSession(session,"tap");return;}
  const s={alts:[],closed:false,lookedUp:false,hard:null,quiet:null,rec:null};session=s;
  let rec;
  try{rec=new SR();}catch(err){closeSession(s,"no recogniser");return;}
  s.rec=rec;rec.lang="en-IN";rec.interimResults=true;rec.maxAlternatives=3;rec.continuous=false;
  rec.onstart=()=>{if(s.closed)return;logMic("start");setMic(true);setStatus("Listening… say the word");};
  rec.onresult=ev=>{
    if(s.closed)return;
    const res=ev.results[ev.results.length-1];
    const got=[...res].map(r=>r.transcript.trim()).filter(Boolean);
    if(got.length){s.alts=got;setStatus("Heard: "+got[0]);}
    clearTimeout(s.quiet);
    if(res.isFinal)closeSession(s,"final");else s.quiet=setTimeout(()=>closeSession(s,"quiet"),1500);
  };
  rec.onerror=ev=>closeSession(s,ev.error||"error");
  rec.onend=()=>closeSession(s,"end");
  s.hard=setTimeout(()=>closeSession(s,"timeout"),8000);
  try{rec.start();logMic("start()");}catch(err){closeSession(s,"start refused");}
}
document.addEventListener("visibilitychange",()=>{if(document.hidden&&session)closeSession(session,"hidden");});

// Browse
function buildGroups(){
  groupsEl.innerHTML=GROUPS.map(([g,label])=>{
    const items=LEXICON.filter(e=>e.g===g).sort((a,b)=>a.iast.localeCompare(b.iast));
    if(!items.length)return "";
    return `<div class="group"><h3>${label}</h3><div class="chips">${items.map(e=>`<button type="button" class="chipbtn" data-k="${e.k}">${esc(e.iast)}</button>`).join("")}</div></div>`;
  }).join("");
}

// Events
form.addEventListener("submit",ev=>{ev.preventDefault();const v=input.value.trim();if(v)lookup(v,{});});
micBtn.addEventListener("click",startListening);
document.addEventListener("click",ev=>{const b=ev.target.closest("[data-k]");if(b){show(b.dataset.k,{});}});
window.addEventListener("hashchange",()=>{const h=decodeURIComponent(location.hash.slice(1));if(h&&h!==currentKey){input.value=h;lookup(h,{});}});
if(USE_DICTATION){micBtn.title="Open the keyboard and use its dictation key";micBtn.setAttribute("aria-label","Dictate a word");}else if(!SR){micBtn.title="Speech input is not available in this browser";}

buildGroups();
const params=new URLSearchParams(location.search);
const initial=decodeURIComponent(location.hash.slice(1))||params.get("q")||params.get("define")||"";
if(initial){input.value=initial;lookup(initial,{scroll:false});}
else{show("dharma",{scroll:false});input.value="";document.title="Gita Lexicon";}
// The hosting frame may set the hash a moment after load (Siri handoff); check again.
(function(){const d=$("#diag");if(!d)return;const how=navigator.standalone?"home-screen app":"browser tab";d.dataset.base=`This page opened as a ${how}. Address received: ${location.href}. Word read from it: ${initial?JSON.stringify(initial):"none"}.`;d.textContent=d.dataset.base;})();
let lastHashTried=initial;function recheckHash(){const h=decodeURIComponent(location.hash.slice(1)).trim();if(h&&h!==currentKey&&h!==lastHashTried){lastHashTried=h;input.value=h;lookup(h,{scroll:false});}}
window.addEventListener("pageshow",recheckHash);setTimeout(recheckHash,600);setTimeout(recheckHash,2000);
})();
