/* Hero Lab Replay Coach: private guided VOD review, no fabricated visual analysis. */
(() => {
  'use strict';
  if (document.getElementById('replay-coach-dialog')) return;
  const roster = (window.OW_DB?.heroes || []).filter(h => h && h.name && h.guide);
  const byName = new Map(roster.map(h => [h.name, h]));
  const categories = [
    {id:'positioning',label:'Positioning',prompt:'Were you near usable cover, with a safe retreat and sightlines to your team?', key:'positioning',tip:'Spend 2 minutes pausing at each fight start: identify cover, one safe retreat, and your next angle.'},
    {id:'survival',label:'Death / survival',prompt:'What threat could you have anticipated before this death or close call?',key:'engagement',tip:'Replay 3 deaths and name the warning sign that appeared before each one.'},
    {id:'cooldowns',label:'Cooldown use',prompt:'Did this ability change the fight, or was it spent before the threat arrived?',key:'ability_usage',tip:'In one match, track the one cooldown you most often use too early.'},
    {id:'aim',label:'Aim / pressure',prompt:'Were you holding the right angle and range for your weapon?',key:'aim',tip:'Warm up for 5 minutes using the hero-specific aiming drill.'},
    {id:'ultimate',label:'Ultimate timing',prompt:'Could your team realistically follow up on this ultimate?',key:'ultimate_usage',tip:'Before each ultimate, identify teammates who can follow up and what enemy response matters.'},
    {id:'teamwork',label:'Team coordination',prompt:'Were you engaging, peeling, or regrouping together?',key:'gameplan',tip:'For 3 fights, call out when your tank engages and where you will support them.'}
  ];
  const category = key => categories.find(x => x.id === key) || categories[0];
  const time = sec => { const n = Math.max(0, Math.floor(Number(sec) || 0)); return `${Math.floor(n / 3600) ? `${Math.floor(n / 3600)}:` : ''}${String(Math.floor(n / 60) % 60).padStart(2,'0')}:${String(n % 60).padStart(2,'0')}`; };
  const make = (name,cls,text) => { const e=document.createElement(name); if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e; };
  const state={file:null,url:null,moments:[],selectedHero:'',lastReport:null,source:'none'};
  const dlg=make('section','replay-coach-dialog');dlg.id='replay-coach-dialog';dlg.hidden=true;
  dlg.setAttribute('role','dialog');dlg.setAttribute('aria-modal','true');dlg.setAttribute('aria-labelledby','replay-coach-title');
  dlg.innerHTML=`<div class="replay-coach-shell">
    <div class="replay-coach-top"><div><p class="replay-coach-kicker">HERO LAB · REVIEW STUDIO</p><h2 id="replay-coach-title">Replay Coach</h2><p>Review a match, tag important moments, and turn them into a practice plan.</p></div><button id="replay-coach-close" class="replay-coach-close" type="button" aria-label="Close Replay Coach">✕</button></div>
    <div class="replay-coach-notice" role="note"><strong>Guided review, not automated AI vision.</strong> The coaching report is based on the moments <em>you</em> mark and Hero Lab's existing hero guides. It does not claim to detect mistakes by watching your video. Video files stay on your device.</div>
    <div class="replay-coach-grid">
      <div class="replay-coach-primary">
        <section class="replay-coach-card"><div class="replay-coach-sectionhead"><span class="replay-coach-step">1</span><h3>Load your match</h3></div>
          <label class="replay-coach-file" for="replay-coach-file"><span class="replay-coach-fileicon">▣</span><strong>Choose gameplay video</strong><small>MP4 or WebM recommended. The file stays in this browser tab.</small><input id="replay-coach-file" type="file" accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov"/></label>
          <div id="replay-coach-file-status" class="replay-coach-file-status" role="status">No video selected. You can also review using a code and timestamps.</div>
          <div class="replay-coach-fields"><label>Hero you played<select id="replay-coach-hero"><option value="">Select a hero (optional)</option></select></label><label>My main focus<select id="replay-coach-focus"><option value="positioning">Positioning</option><option value="survival">Staying alive</option><option value="cooldowns">Cooldowns</option><option value="aim">Aim and pressure</option><option value="ultimate">Ultimate usage</option><option value="teamwork">Teamwork</option></select></label></div>
          <label class="replay-coach-code-label">Overwatch replay code (optional)<input id="replay-coach-code" maxlength="6" autocomplete="off" spellcheck="false" placeholder="ABC123"/><small>Reference only. Replay codes cannot be streamed from Blizzard into this website.</small></label>
          <div class="replay-coach-player" id="replay-coach-player" hidden><video id="replay-coach-video" controls playsinline preload="metadata"></video><div class="replay-coach-playback-help">Pause at an important moment, then mark what happened.</div></div>
        </section>
        <section class="replay-coach-card"><div class="replay-coach-sectionhead"><span class="replay-coach-step">2</span><h3>Mark the moments that matter</h3></div>
          <p class="replay-coach-subtle">Watch your replay and tag a decision you want to review. The timestamp will be taken from the video. If you only have a replay code, enter a timestamp manually.</p>
          <div class="replay-coach-fields"><label>What happened?<select id="replay-coach-category"></select></label><label>At timestamp <input id="replay-coach-timestamp" type="text" inputmode="numeric" placeholder="00:00" maxlength="9" aria-label="Replay timestamp (MM:SS or HH:MM:SS)"/></label></div>
          <label class="replay-coach-description">What did you notice?<textarea id="replay-coach-note" rows="2" maxlength="600" placeholder="Example: I peeked the Widow again without a way back to cover."></textarea></label>
          <p id="replay-coach-prompt" class="replay-coach-prompt"></p>
          <div class="replay-coach-actions"><button id="replay-coach-mark" type="button" class="replay-coach-primary-button">+ Add moment</button><button id="replay-coach-use-time" type="button" class="replay-coach-secondary-button">Use video time</button></div>
          <p id="replay-coach-validation" class="replay-coach-error" role="alert"></p>
        </section>
      </div>
      <aside class="replay-coach-aside">
        <section class="replay-coach-card replay-coach-log-card"><div class="replay-coach-sectionhead"><span class="replay-coach-step">3</span><h3>Your review timeline</h3></div>
          <p class="replay-coach-subtle" id="replay-coach-count">0 moments marked</p><div id="replay-coach-moments" class="replay-coach-moments" aria-live="polite"><div class="replay-coach-empty">Mark a moment to build a time-stamped review.</div></div>
          <button id="replay-coach-generate" class="replay-coach-primary-button replay-coach-full" type="button" disabled>Generate coaching plan</button>
          <button id="replay-coach-clear" class="replay-coach-text-button" type="button">Clear this review</button>
        </section>
      </aside>
    </div>
    <section id="replay-coach-report" class="replay-coach-card replay-coach-report" hidden aria-live="polite"></section>
    <div class="replay-coach-foot">Your replay video and captured frames are not uploaded or stored by Hero Lab. This browser session keeps your current review notes until you clear them or close the page. The report can be saved as a text file.</div>
  </div>`;
  document.body.append(dlg);
  const $=id=>dlg.querySelector('#'+id);
  const video=$('replay-coach-video'),file=$('replay-coach-file'),status=$('replay-coach-file-status'), heroSelect=$('replay-coach-hero'), focus=$('replay-coach-focus'),tag=$('replay-coach-category'),timestamp=$('replay-coach-timestamp'),note=$('replay-coach-note');
  const preview=$('replay-coach-player'),validation=$('replay-coach-validation'),moments=$('replay-coach-moments'),report=$('replay-coach-report');
  for(const h of [...roster].sort((a,b)=>a.name.localeCompare(b.name))) {const opt=document.createElement('option');opt.value=h.name;opt.textContent=`${h.name} · ${h.role}`;heroSelect.append(opt);}
  for(const x of categories) {const opt=document.createElement('option');opt.value=x.id;opt.textContent=x.label;tag.append(opt);}
  const explain = () => { $('replay-coach-prompt').textContent=category(tag.value).prompt; };
  tag.addEventListener('change',explain);explain();
  focus.addEventListener('change',()=>{tag.value=focus.value;explain();});
  function activeHero() { const t=document.querySelector('#hero-detail-view.active #hero-detail .hero-calm-name h2')?.textContent?.trim(); return byName.has(t)?t:''; }
  function open() { const chosen=activeHero();if(chosen && !heroSelect.value)heroSelect.value=chosen;dlg.hidden=false;document.body.classList.add('replay-coach-open');$('replay-coach-close').focus();}
  function close() {dlg.hidden=true;document.body.classList.remove('replay-coach-open');video.pause();document.querySelector('#replay-coach-launch-trigger')?.focus();}
  $('replay-coach-close').addEventListener('click',close);
  dlg.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();close();}});
  dlg.addEventListener('click',e=>{if(e.target===dlg)close();});
  dlg.addEventListener('keydown',e=>{if(e.key!=='Tab')return;const all=[...dlg.querySelectorAll('button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled])')].filter(x=>x.getClientRects().length);const first=all[0],last=all[all.length-1];if(!first||!last)return;if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}});
  function entryButton(id,label,classes){const b=make('button',classes||'replay-coach-entry',label);b.type='button';b.id=id;b.addEventListener('click',open);return b;}
  const nav=document.querySelector('.main > .topbar .topbar-actions');
  if(nav){const b=entryButton('replay-coach-launch-trigger','▣ Replay Coach','replay-coach-top-entry');nav.insertBefore(b,nav.querySelector('.icon-btn')||null);}
  function mountFlow(){const role=document.getElementById('launch-role-step');if(role && !document.getElementById('replay-coach-role-entry')){const b=entryButton('replay-coach-role-entry','Review a game replay','replay-coach-flow-entry');role.append(b);}const hero=document.getElementById('hero-detail');if(hero && hero.querySelector('#goal-picker') && !hero.querySelector('#replay-coach-hero-entry')){const b=entryButton('replay-coach-hero-entry','▣ Review my gameplay','replay-coach-flow-entry');hero.querySelector('#goal-picker').insertAdjacentElement('afterend',b);}}
  const heroRoot=document.getElementById('hero-detail');if(heroRoot)new MutationObserver(mountFlow).observe(heroRoot,{childList:true,subtree:true});mountFlow();
  file.addEventListener('change',()=>{ validation.textContent=''; const next=file.files?.[0];if(state.url)URL.revokeObjectURL(state.url);state.url=null;video.removeAttribute('src');video.load();state.file=null;preview.hidden=true;
    if(!next){status.textContent='No video selected. You can also review using a code and timestamps.';return;}
    const extension=next.name.split('.').pop()?.toLowerCase();if(!['mp4','webm','mov'].includes(extension||'') || !(next.type.startsWith('video/')||next.type==='')){status.textContent='Unsupported file. Choose an MP4, WebM, or MOV video.';file.value='';return;}
    state.moments=[];state.lastReport=null;report.hidden=true;renderMoments();state.file=next;state.url=URL.createObjectURL(next);video.src=state.url;preview.hidden=false;state.source='video';status.textContent=`${next.name} · ${(next.size/1024/1024).toFixed(1)} MB · local to this device`;
  });
  video.addEventListener('loadedmetadata',()=>{timestamp.value=time(video.currentTime);});
  video.addEventListener('error',()=>{if(state.file)status.textContent='This browser cannot play the selected video. Try converting it to MP4 (H.264) or WebM.';});
  video.addEventListener('seeked',()=>{if(document.activeElement!==timestamp)timestamp.value=time(video.currentTime);});
  $('replay-coach-use-time').addEventListener('click',()=>{if(!state.file){validation.textContent='Load a video first, or type a timestamp yourself.';return;}timestamp.value=time(video.currentTime);validation.textContent='';});
  function parseTime(s){const trimmed=s.trim();if(!/^\d{1,2}(?::\d{1,2}){1,2}$/.test(trimmed))return null;const parts=trimmed.split(':').map(Number);if(parts.some(v=>v<0||v>=60) && (parts.length===3? parts.slice(1).some(v=>v>=60):parts[1]>=60))return null;return parts.reduce((a,v)=>a*60+v,0);}
  function snapshot(){if(!state.file || !video.videoWidth || !video.videoHeight)return null;try{const canvas=document.createElement('canvas');const width=Math.min(360,video.videoWidth);canvas.width=width;canvas.height=Math.round(width*video.videoHeight/video.videoWidth);canvas.getContext('2d').drawImage(video,0,0,canvas.width,canvas.height);return canvas.toDataURL('image/jpeg',.63);}catch(e){return null;}}
  $('replay-coach-mark').addEventListener('click',()=>{
    validation.textContent='';const sec=timestamp.value.trim()?parseTime(timestamp.value):state.file?Math.floor(video.currentTime):null;
    if(sec===null){validation.textContent='Enter a valid timestamp (for example 02:15), or use the video timestamp.';return;}
    if(state.file && Number.isFinite(video.duration) && sec>Math.ceil(video.duration)){validation.textContent='That timestamp is past the end of your video.';return;}
    if(!state.file && !$('replay-coach-code').value.trim()){validation.textContent='Load a video or enter a replay code before marking moments.';return;}
    const code=$('replay-coach-code').value.trim().toUpperCase();if(code && !/^[A-Z0-9]{6}$/.test(code)){validation.textContent='Replay code should be six letters or numbers.';return;}
    if(state.moments.length>=100){validation.textContent='This review has reached 100 moments. Export your report and start a fresh review.';return;}
    const n={id:`${Date.now()}-${Math.random().toString(36).slice(2,8)}`,at:sec,category:tag.value,text:note.value.trim(),frame:state.file && Math.abs(video.currentTime-sec)<.6?snapshot():null};state.moments.push(n);state.moments.sort((a,b)=>a.at-b.at);note.value='';timestamp.value=state.file?time(video.currentTime):'';state.lastReport=null;report.hidden=true;renderMoments();
  });
  function renderMoments(){moments.replaceChildren();$('replay-coach-count').textContent=`${state.moments.length} ${state.moments.length===1?'moment':'moments'} marked`;$('replay-coach-generate').disabled=!state.moments.length;
    if(!state.moments.length){moments.append(make('div','replay-coach-empty','Mark a moment to build a time-stamped review.'));return;}
    for(const m of state.moments){const card=make('div','replay-coach-moment');const top=make('div','replay-coach-moment-top');const seek=make('button','replay-coach-time',time(m.at));seek.type='button';seek.title='Jump to this moment';seek.addEventListener('click',()=>{if(state.file){video.currentTime=m.at;video.pause();}else timestamp.value=time(m.at);});top.append(seek,make('strong','',category(m.category).label));const del=make('button','replay-coach-delete','×');del.type='button';del.setAttribute('aria-label',`Remove moment at ${time(m.at)}`);del.addEventListener('click',()=>{state.moments=state.moments.filter(x=>x.id!==m.id);state.lastReport=null;report.hidden=true;renderMoments();});top.append(del);card.append(top);if(m.frame){const img=make('img','replay-coach-frame');img.src=m.frame;img.alt=`Locally captured replay frame at ${time(m.at)}`;card.append(img);}if(m.text)card.append(make('p','',m.text));else card.append(make('p','replay-coach-subtle','No observation entered'));moments.append(card);}
  }
  function heroAdvice(c,h){const g=h?.guide||{};const a=h?.aimGuide||{};if(c.id==='aim')return a.where_to_aim || a.range_preference || 'Keep a consistent crosshair height and choose engagements at your preferred range.';return String(g[c.key] || (c.id==='survival'?g.positioning:g.gameplan) || 'Review the situation, your available cooldowns and your next safe option.').replace(/\s+/g,' ').slice(0,450);}
  function drill(c,h){if(c.id==='aim'){const d=h?.aimGuide?.drills;if(Array.isArray(d)&&d.length)return d[0];}return c.tip;}
  function getReport(){const h=byName.get(heroSelect.value)||null;const ordered=categories.map(c=>({...c,marks:state.moments.filter(m=>m.category===c.id)})).filter(c=>c.marks.length).sort((a,b)=>b.marks.length-a.marks.length || (a.id===focus.value?-1:1));const main=ordered[0];const secondary=ordered.slice(1,3);const title=h?`${h.name} replay review`:'Replay review';return {title,hero:h?.name||'Not selected',focus:focus.value,source:state.file?'Local gameplay video':($('replay-coach-code').value.trim()?'Replay code and manually entered timestamps':'No source'),code:$('replay-coach-code').value.trim().toUpperCase(),moments:state.moments.map(m=>({time:time(m.at),category:category(m.category).label,observation:m.text})),priorities:ordered.map(c=>({topic:c.label,count:c.marks.length,timestamps:c.marks.map(m=>time(m.at)),advice:heroAdvice(c,h),drill:drill(c,h)})),primary:main?.label||'',next:secondary.map(x=>x.label)};}
  function buildReport(){if(!state.moments.length)return;const r=getReport();state.lastReport=r;report.replaceChildren();report.hidden=false;const head=make('div','replay-coach-report-head');const left=make('div');left.append(make('p','replay-coach-kicker','YOUR REVIEW PLAN'),make('h3','',r.title),make('p','replay-coach-subtle',`${r.moments.length} annotated moments · Based on your markings, not automatic video recognition`));head.append(left);const save=make('button','replay-coach-secondary-button','Save report (.md)');save.type='button';save.id='replay-coach-export';save.addEventListener('click',()=>downloadReport(r));head.append(save);report.append(head);if(!r.moments.some(m=>m.observation)){report.append(make('p','replay-coach-report-caution','You tagged categories but did not describe the decisions. The guidance below is general; add specific observations for a stronger review.'));}
    const first=r.priorities[0];const standout=make('div','replay-coach-priority');standout.append(make('span','replay-coach-kicker','TOP PRIORITY'),make('h4','',first.topic),make('p','',`You tagged this ${first.count} ${first.count===1?'time':'times'} (${first.timestamps.join(', ')}). Review your decisions at those timestamps.`));report.append(standout);
    const list=make('div','replay-coach-priority-list');for(const item of r.priorities){const sect=make('article','replay-coach-feedback');sect.append(make('h4','',item.topic),make('p','',item.advice),make('p','replay-coach-practice',`Practice next match: ${item.drill}`));list.append(sect);}report.append(list);
    const footer=make('p','replay-coach-report-caution','This is guided reflection using your annotations and Hero Lab guide data, not a frame-by-frame AI performance assessment. Treat patch-dependent mechanics as provisional where the app marks them unverified.');report.append(footer);report.scrollIntoView({behavior:'smooth',block:'start'});
  }
  function downloadReport(r){const lines=[`# ${r.title}`,'',`Hero: ${r.hero}`,`Source: ${r.source}`,r.code?`Replay code: ${r.code}`:'','', '> Guided self-review: the app did not automatically analyze the video.', '', '## Annotated moments',...r.moments.map(m=>`- **${m.time} ${m.category}**: ${m.observation||'(No detailed observation)'}`),'','## Coaching priorities',...r.priorities.flatMap(x=>[`### ${x.topic} (${x.count} marked)`,`Timestamps: ${x.timestamps.join(', ')}`,x.advice,`Practice: ${x.drill}`,''])].filter(x=>x!==undefined).join('\n');const blob=new Blob([lines],{type:'text/markdown;charset=utf-8'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=`hero-lab-replay-review-${new Date().toISOString().slice(0,10)}.md`;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);}
  $('replay-coach-generate').addEventListener('click',buildReport);
  $('replay-coach-clear').addEventListener('click',()=>{state.moments=[];state.lastReport=null;report.hidden=true;renderMoments();validation.textContent='';});
  dlg.addEventListener('dragover',e=>{if(e.dataTransfer?.types?.includes('Files'))e.preventDefault();});
  dlg.addEventListener('drop',e=>{if(!e.dataTransfer?.files?.length)return;e.preventDefault();const dropped=e.dataTransfer.files[0];try{const transfer=new DataTransfer();transfer.items.add(dropped);file.files=transfer.files;file.dispatchEvent(new Event('change',{bubbles:true}));}catch(_){status.textContent='Use Choose gameplay video to open this file.';}});
  window.HeroLabReplayCoach=Object.freeze({open, getReviewSummary:()=>state.lastReport ? {title:state.lastReport.title, hero:state.lastReport.hero, priorities:state.lastReport.priorities.map(p=>({topic:p.topic,count:p.count}))}:null});
})();