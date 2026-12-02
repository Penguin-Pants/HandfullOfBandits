/* global process, console, fetch, setTimeout, document, innerWidth, innerHeight, scrollX, scrollY, DOMPoint, getComputedStyle */
// Real browser checks. Build first; optional Playwright must be available in NODE_PATH.
import {createRequire} from 'node:module';
import {spawn} from 'node:child_process';
import {mkdtempSync,mkdirSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {nativeChecks} from './native.mjs';
import {mapNavigationChecks} from './map-navigation.mjs';
import {menu, showMapNavigation} from './menu.mjs';
const {chromium}=createRequire(import.meta.url)('playwright');
const temp=mkdtempSync(join(tmpdir(),'hob-ux-'));
// Screenshots and validation.json go to a temp folder unless HOB_SCREENSHOTS names one.
const shots=process.env.HOB_SCREENSHOTS ?? join(tmpdir(),'hob-ux-screenshots');
mkdirSync(shots,{recursive:true});
const base='http://127.0.0.1:5200';
const server=spawn(process.execPath,['src/main.ts'],{env:{...process.env,HOB_DB:join(temp,'test.sqlite'),PORT:'5200'},stdio:'inherit'});
const report=[];
function check(ok,name,detail=null){report.push({name,ok,detail});if(!ok)throw new Error(`${name}: ${JSON.stringify(detail)}`);console.log(`ok ${name}`);}
let browser;
try {
 for(let i=0;i<50;i++){try{if((await fetch(base+'/api/packages')).ok)break;}catch{/* Server may still be starting. */}await new Promise(r=>setTimeout(r,100));}
 browser=await chromium.launch({executablePath:process.env.HOB_CHROMIUM ?? '/usr/bin/chromium',args:['--no-sandbox']});
 const page=await browser.newPage({viewport:{width:1920,height:1080}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});page.on('dialog',d=>d.accept());
 // The first card is revealed without a click; the Faction panel heading names the acting faction.
 const ready=()=>page.getByRole('heading',{name:/(First|Second) Eligible$/}).first().waitFor();
 await page.goto(base);await page.getByRole('button',{name:'New game',exact:true}).click();await page.getByRole('button',{name:'Start game',exact:true}).click();
 await ready();
 // 47 s4 phase 4: the overlap and containment checks below must measure the upper-case 22 px names.
 const names=await page.evaluate(()=>[...document.querySelectorAll('.atlas-label')].map(t=>{const c=getComputedStyle(t);return `${c.textTransform} ${c.fontSize}`;}));
 check(names.length>0&&names.every(n=>n==='uppercase 22px'),'map names render in upper case at 22 px',[...new Set(names)]);
 const geometry=await page.evaluate(()=>{
  const svg=document.querySelector('[aria-label="Board"]'),outside=[],collisions=[];
  for(const info of svg.querySelectorAll('[data-info]:not([data-callout])')) {
   const area=svg.querySelector(`.map-space[data-space="${info.dataset.info}"] .atlas-area`);
   for(const el of info.querySelectorAll('text,rect,circle,polygon')) {
    const b=el.getBBox(),m=area.getCTM().inverse().multiply(el.getCTM());
    for(const [x,y] of [[b.x,b.y],[b.x+b.width,b.y],[b.x,b.y+b.height],[b.x+b.width,b.y+b.height]])if(!area.isPointInFill(new DOMPoint(x,y).matrixTransform(m)))outside.push(`${info.dataset.info}: ${el.textContent}`);
   }
  }
  for(const info of svg.querySelectorAll('[data-info]')) {
   const texts=[...info.querySelectorAll('text')];
   for(let i=0;i<texts.length;i++)for(let j=i+1;j<texts.length;j++) {
    const a=texts[i].getBoundingClientRect(),b=texts[j].getBoundingClientRect();
    if(Math.min(a.right,b.right)-Math.max(a.left,b.left)>1&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1)collisions.push(`${info.dataset.info}: ${texts[i].textContent} / ${texts[j].textContent}`);
   }
  }
  for(const track of svg.querySelectorAll('[data-track-space]')) {
   const area=svg.querySelector(`.map-space[data-space="${track.dataset.trackSpace}"] .atlas-area`);
   const b=track.querySelector('rect').getBBox();
   for(const [x,y] of [[b.x,b.y],[b.x+b.width,b.y],[b.x,b.y+b.height],[b.x+b.width,b.y+b.height]])if(!area.isPointInFill(new DOMPoint(x,y)))outside.push(`track ${track.dataset.trackSpace}`);
  }
  return {outside,collisions};
 });
 check(geometry.collisions.length===0,'no overlapping map text',geometry);
 check(geometry.outside.length===0,'interior contents remain in their regions',geometry);
 check(await page.locator('.atlas-overflow').count()===0,'normal setup shows every force and marker group');
 for(const [width,height,label] of [[1920,1080,'1920'],[1536,864,'1536'],[2560,1440,'2560'],[1366,768,'1366']]) {
  await page.setViewportSize({width,height});await page.reload();await page.getByRole('button',{name:'Continue',exact:true}).first().click();
  await ready();
  const metrics=await page.evaluate(()=>{
   const svg=document.querySelector('[aria-label="Board"]'),texts=[...svg.querySelectorAll('.atlas-label:not(.city-name)')],scale=svg.getScreenCTM().a;
   return {fits:document.documentElement.scrollWidth<=innerWidth&&document.documentElement.scrollHeight<=innerHeight,labelMin:Math.min(...texts.map(t=>parseFloat(getComputedStyle(t).fontSize)*scale)),mapHeight:svg.getBoundingClientRect().height,task:document.querySelector('[aria-label="Faction panel"] h3').getBoundingClientRect().bottom<=innerHeight};
  });
  check(metrics.fits&&metrics.task,'viewport '+label,metrics);check(metrics.labelMin>=18,'readable names '+label,metrics);
  // Every visible text outside the map drawing is at least 16 px, and no control clips its label.
  const readable=await page.evaluate(()=>{
   const small=[];
   for(const el of document.querySelectorAll('body *')){
    if(el.closest('svg')||el.getClientRects().length===0)continue;
    if(![...el.childNodes].some(n=>n.nodeType===3&&n.textContent.trim()!==''))continue;
    const size=parseFloat(getComputedStyle(el).fontSize);if(size<16)small.push(`${el.className||el.tagName}: ${size}`);
   }
   const clipped=[...document.querySelectorAll('.menubar button, .map-zoom button, .elig-box button')].filter(b=>b.scrollWidth>b.clientWidth+1).map(b=>b.textContent);
   return {small:[...new Set(small)].slice(0,10),clipped};
  });
  check(readable.small.length===0&&readable.clipped.length===0,'readable windowed UI '+label,readable);
  // Help and History open below the menu bar, so their headings and Close buttons stay clear.
  await page.locator('body').press('?');await page.getByLabel('Help',{exact:true}).waitFor();
  const overlay=await page.evaluate(()=>({top:document.querySelector('.overlay').getBoundingClientRect().top,menubar:document.querySelector('.menubar').getBoundingClientRect().bottom}));
  check(overlay.top>=overlay.menubar,'Help opens below the menu bar '+label,overlay);
  await page.getByRole('button',{name:'Close (?)',exact:true}).click();
  await page.screenshot({path:join(shots,`after-${label}.png`)});
  const camera=await page.getByRole('img',{name:'Board'}).getAttribute('viewBox');
  await menu(page,'View','Map only');
  check(await page.getByLabel('Status',{exact:true}).isVisible()&&await page.getByLabel('Resources and politics',{exact:true}).isVisible(),'Map only keeps the status line and tracks '+label);
  check(await page.getByRole('img',{name:'Board'}).getAttribute('viewBox')===camera,'camera retained '+label);
  await page.screenshot({path:join(shots,`after-${label}-maponly.png`)});
  await menu(page,'View','Map only');

 }

 // Phase 3: board-first full-window layout and wheel and drag navigation at the two target sizes.
 for(const [width,height,label] of [[1920,1080,'1920'],[1366,768,'1366']]) {
  await page.setViewportSize({width,height});await page.reload();await page.getByRole('button',{name:'Continue',exact:true}).first().click();
  await ready();await page.waitForTimeout(300);
  const measure=()=>page.evaluate(()=>{
   const rect=sel=>document.querySelector(sel)?.getBoundingClientRect(),board=rect('[aria-label="Board"]'),root=document.documentElement;
   const area=sel=>{const r=rect(sel);return r===undefined||r.width===0?0:r.width*r.height;};
   const others=['aside.side','.status-strip','.menubar'].map(sel=>[sel,area(sel)]);
   return {ratio:board.width*board.height/(innerWidth*innerHeight),noScroll:root.scrollWidth<=innerWidth&&root.scrollHeight<=innerHeight&&scrollX===0&&scrollY===0,menubar:rect('.menubar').height,track:rect('.track-card')?.height??0,side:rect('aside.side')?.width??0,largest:others.every(([,a])=>a<board.width*board.height),others};
  });
  const open=await measure();
  check(open.noScroll,'no page scroll, panels open '+label,open);
  check(open.menubar<=48,'one-row menu bar '+label,open);
  check(open.largest,'the map is the largest element '+label,open);
  if(width>=1900){check(open.ratio>=.65,'board covers 65% of the window with panels open '+label,open);check(open.side<=420&&open.track<=60,'side panel and track card compact '+label,open);}
  else {check(open.side<=360,'side panel width '+label,open);check(open.ratio>=.55,'board covers 55% of the window with panels open '+label,open);}
  await page.screenshot({path:join(shots,`board-first-${label}-panels.png`)});
  await menu(page,'View','Map only');await page.waitForTimeout(200);
  const only=await measure();
  check(only.noScroll&&only.ratio>=.85,'board covers 85% of the window in Map only '+label,only);
  // DEC-91 draft (47 s3): the COIN track tiles keep the strip at 47 px or less, or the 1366 Map only ratio fails.
  check(open.track>0&&open.track<=47&&only.track<=47,'track strip holds 47 px or less '+label,{open:open.track,only:only.track});
  await page.screenshot({path:join(shots,`board-first-${label}-maponly.png`)});
  await menu(page,'View','Map only');await showMapNavigation(page);await page.getByRole('button',{name:'Fit map'}).click();
  const board=page.getByRole('img',{name:'Board'}),zoom=page.getByLabel('Map zoom'),box=await board.boundingBox();
  const px=box.x+box.width/2+120,py=box.y+box.height/2+60;
  const under=()=>board.evaluate((svg,[x,y])=>{const p=new DOMPoint(x,y).matrixTransform(svg.getScreenCTM().inverse());return [p.x,p.y];},[px,py]);
  const was=await under(),zoomWas=await zoom.textContent();
  await page.mouse.move(px,py);await page.mouse.wheel(0,-100);await page.waitForTimeout(150);
  check(await zoom.textContent()!==zoomWas&&await page.evaluate(()=>scrollY)===0,'wheel over the board zooms and the page does not scroll '+label,{zoomWas,now:await zoom.textContent()});
  const now=await under();
  check(Math.hypot(now[0]-was[0],now[1]-was[1])<3,'wheel zoom keeps the point under the pointer '+label,{was,now});
  // A small centered zoom keeps the board margin in view, so a background start point exists at every window size.
  await page.getByRole('button',{name:'Fit map'}).click();await page.getByRole('button',{name:'Zoom in'}).click();await page.getByRole('button',{name:'Zoom in'}).click();await page.waitForTimeout(150);
  const before=await board.getAttribute('viewBox');
  const start=await page.evaluate(()=>{const b=document.querySelector('[aria-label="Board"]').getBoundingClientRect();for(let x=b.left+20;x<b.right-20;x+=9)for(let y=b.top+20;y<b.bottom-20;y+=9){const el=document.elementFromPoint(x,y);if(el&&el.closest('[data-space]')===null&&!el.closest('[role="meter"]'))return [x,y];}return null;});
  check(start!==null,'board background point found '+label);
  await page.mouse.move(start[0],start[1]);await page.mouse.down();await page.mouse.move(start[0]+80,start[1]+40,{steps:5});await page.mouse.up();
  check(await board.getAttribute('viewBox')!==before&&await page.locator('[aria-label$=" detail"]').count()===0,'background drag pans without selecting a space '+label);
  for(let i=0;i<12;i++){await page.mouse.wheel(0,-100);}await page.waitForTimeout(150);
  check(await zoom.textContent()==='400%','wheel zoom stops at 400% '+label);
  await page.screenshot({path:join(shots,`board-first-${label}-zoomed.png`)});
  await page.getByRole('button',{name:'Fit map'}).click();
 }
 await page.setViewportSize({width:1920,height:1080});await page.getByRole('button',{name:'Fit map'}).click();
 const europe=page.getByRole('meter',{name:'Europe track',exact:true});
 check((await europe.locator('[data-track-value]').allTextContents()).join(',')==='5,4,3,2,1,0','Europe has six descending track nodes');
 check(await europe.locator('[aria-current="true"]').getAttribute('data-track-value')===await europe.getAttribute('aria-valuenow'),'Europe marker matches the current value');
 await page.screenshot({path:join(shots,'europe-vertical-overview.png')});
 await page.getByRole('button',{name:'Zoom in'}).click();await page.getByRole('button',{name:'Zoom in'}).click();
 await europe.focus();
 const europeFits=await europe.evaluate(el=>{
  const board=el.ownerSVGElement.getBoundingClientRect();
  return [...el.querySelectorAll('circle')].every(node=>{const b=node.getBoundingClientRect();return b.left>=board.left&&b.right<=board.right&&b.top>=board.top&&b.bottom<=board.bottom;});
 });
 check(europeFits,'keyboard focus brings the entire Europe scale into view');
 check(await page.locator('[data-space="europe"]').count()===0,'Europe has no playable hit area');
 await page.screenshot({path:join(shots,'europe-vertical-focused.png')});
 await page.getByRole('button',{name:'Fit map'}).click();
 await page.getByLabel('Find space').selectOption('sirnak');
 // The pointer leaves the map first, so the space under it does not take the tooltip.
 const hoverText=async id=>{await page.mouse.move(0,0);await page.locator('[data-space="'+id+'"]').first().focus();return page.getByRole('tooltip').innerText();};
 check(/Underground Guerrilla/.test(await hoverText('sirnak')),'hover text exposes full forces');
 check(await page.locator('.space-inspector').count()===0,'selection opens no detail panel');
 // The focus from hoverText opens a tooltip. Escape closes it before the hover check.
 await page.keyboard.press('Escape');check(await page.getByRole('tooltip').count()===0,'Escape closes the focus tooltip');
 const vanBox=await page.locator('[data-space="sanliurfa"]').first().boundingBox();
 await page.mouse.move(vanBox.x+vanBox.width/2,vanBox.y+vanBox.height/2);await page.mouse.move(vanBox.x+vanBox.width/2+4,vanBox.y+vanBox.height/2+4);
 check(await page.getByRole('tooltip').count()===0,'pointer hover opens no tooltip');
 await page.mouse.click(vanBox.x+vanBox.width/2,vanBox.y+vanBox.height/2,{button:'right'});
 check((await page.getByRole('tooltip').innerText()).startsWith('Şanlıurfa'),'right-click opens the tooltip');
 await page.keyboard.press('Escape');check(await page.getByRole('tooltip').count()===0,'Escape closes the tooltip');
 await page.screenshot({path:join(shots,'selected-space.png')});
 const initial=await page.getByRole('img',{name:'Board'}).getAttribute('viewBox');
 await page.getByRole('button',{name:'Zoom in'}).click();await page.getByRole('img',{name:'Board'}).focus();await page.keyboard.press('ArrowRight');
 check(await page.getByRole('img',{name:'Board'}).getAttribute('viewBox')!==initial,'zoom and keyboard pan');
 await page.getByRole('button',{name:'Fit map'}).click();check(await page.getByRole('img',{name:'Board'}).getAttribute('viewBox')===initial,'fit restores camera');
 await page.getByRole('button',{name:'Zoom in'}).click();
 const beforeClick=await page.getByRole('img',{name:'Board'}).getAttribute('viewBox');
 const hit=await page.locator('[data-info="hakkari"] text.map-label').first().boundingBox();
 if(hit===null)throw new Error('Hakkari label');
 await page.mouse.click(hit.x+hit.width/2,hit.y+hit.height/2);
 check(await page.getByRole('button',{name:'Hakkari',exact:true}).getAttribute('aria-pressed')==='true','mouse selection at zoom');
 check(await page.getByRole('img',{name:'Board'}).getAttribute('viewBox')===beforeClick,'mouse focus preserves camera');
 await page.getByRole('button',{name:'Fit map'}).click();
 for(const mode of ['Forces','Political','Terrain','Full']) {
  await menu(page,'Map',mode);
  check(await page.locator('.atlas-stack').first().isVisible()===(mode==='Forces'||mode==='Full'),'force layer '+mode);
  check(await page.locator('.atlas-political').first().isVisible()===(mode==='Political'||mode==='Full'),'political layer '+mode);
  await page.getByLabel('Find space').selectOption('diyarbakir-city');
  check((await hoverText('diyarbakir-city')).startsWith('Diyarbakır'),'inspection in '+mode);
 }
 await page.getByRole('button',{name:'Limited Op',exact:true}).click();await page.getByRole('button',{name:'March',exact:true}).click();
 await page.locator('.map-space.eligible').first().waitFor({state:'attached'});
 check(await page.locator('.map-space.eligible').count()>0&&await page.locator('.map-space.ineligible').count()>0,'server candidate highlighting');
 await page.getByRole('button',{name:'Clear (Esc)'}).click();
 // Synthetic view stress case. Engine state is neither mocked nor written.
 let stressMode='dense';
 await page.route(/\/api\/sessions\/[^/]+$/,async route=>{
  const response=await route.fetch(),json=await response.json();
  if(json.head?.view && stressMode==='dense')for(const s of json.head.view.spaces)if(s.id==='sirnak'){
   s.markers=Array.from({length:9},(_,i)=>({marker:`stress${i}`,side:'old',count:i+1,hidden:false}));s.pieces=s.pieces.map(p=>({...p,count:12}));s.level=-2;s.levelName='activeOpposition';s.control='pkk';
  }
  if(json.head?.view && stressMode==='empty')for(const s of json.head.view.spaces){s.pieces=[];s.markers=[];s.control=null;}
  if(json.head?.view && stressMode==='longcard'){const c=json.head.view.status.card;if(c)for(const k of ['unshaded','shaded'])if(c[k])c[k].text='Place up to 6 Guerrillas in Hakkari, Şırnak or Siirt. Shift up to 3 spaces with PKK pieces and no Office one level toward Opposition. The State conducts a free Sweep in up to 3 Mountain spaces, then Assault in those spaces. Legitimacy -2.';}
  if(json.head?.view && stressMode==='legacy')json.head.view.spaces.find(s=>s.id==='hakkari').x-=20;
  await route.fulfill({response,json});
 });
 await page.reload();await page.getByRole('button',{name:'Continue',exact:true}).first().click();await showMapNavigation(page);await page.getByLabel('Find space').selectOption('sirnak');
 check(await page.locator('[data-info="sirnak"] .atlas-overflow').count()===1,'dense overflow is explicit');
 check((await hoverText('sirnak')).includes('Stress 8'),'dense inspection retains all groups');
 await page.screenshot({path:join(shots,'dense-state.png')});
 stressMode='empty';await page.reload();await page.getByRole('button',{name:'Continue',exact:true}).first().click();
 await ready();
 check(await page.locator('.atlas-stack').count()===0,'empty spaces retain labels without phantom forces');
 await page.screenshot({path:join(shots,'empty-state.png')});
 const before=page.viewportSize();await page.setViewportSize({width:1366,height:768});
 stressMode='longcard';await page.reload();await page.getByRole('button',{name:'Continue',exact:true}).first().click();
 await ready();
 const card=await page.evaluate(()=>{const c=document.querySelector('.card-face[aria-label="Event panel"]'),s=document.querySelector('aside.side');return {cardW:c.getBoundingClientRect().width,sideW:s.getBoundingClientRect().width,overflow:c.scrollWidth-c.clientWidth,sideOverflow:s.scrollWidth-s.clientWidth,lines:[...c.querySelectorAll('.event-side')].map(e=>e.getBoundingClientRect().height)};});
 check(card.overflow<=0&&card.sideOverflow<=0&&card.cardW<=card.sideW&&card.cardW>=280,'longest card text stays inside the card frame at 1366',card);
 await page.screenshot({path:join(shots,'long-card-1366.png')});
 await page.setViewportSize(before);
 stressMode='legacy';await page.reload();await page.getByRole('button',{name:'Continue',exact:true}).first().click();
 await ready();
 check(await page.locator('.atlas-area').count()===0,'older coordinate snapshots use schematic fallback');
 await menu(page,'Map','Terrain');
 check(await page.locator('.force-layer').first().isVisible()===false,'legacy Terrain hides forces');
 check(await page.locator('.political-layer').first().isVisible()===false,'legacy Terrain hides alignment');
 await menu(page,'Map','Full');
 check(await page.locator('.force-layer').first().isVisible(),'legacy Full restores forces');
 await showMapNavigation(page);
 await page.getByLabel('Find space').selectOption('europe');
 check(await page.getByRole('meter',{name:'Europe track'}).getAttribute('aria-valuemin')==='0'&&await page.getByRole('meter',{name:'Europe track'}).getAttribute('aria-valuemax')==='5','Europe scale remains readable in legacy layouts');

 // Rules area (DEC-89): all three views read at 16 px or more, deep links land on their section and the glossary links to rules.
 {
  const rules=await browser.newPage({viewport:{width:1366,height:768}});
  await rules.goto(base+'/#rule-3-3-1');
  await rules.getByRole('navigation',{name:'Contents'}).waitFor();
  check(await rules.evaluate(()=>document.activeElement?.id==='rule-3-3-1'),'Rules deep link focuses its section');
  await rules.screenshot({path:join(shots,'rules-text.png')});
  const small=()=>rules.evaluate(()=>{const out=[];for(const el of document.querySelectorAll('body *')){if(el.getClientRects().length===0||![...el.childNodes].some(n=>n.nodeType===3&&n.textContent.trim()!==''))continue;if(parseFloat(getComputedStyle(el).fontSize)<16)out.push(el.className||el.tagName);}return [...new Set(out)];});
  check((await small()).length===0,'Rules text is 16 px or more',await small());
  await rules.getByRole('link',{name:'Faction sheets'}).click();await rules.getByRole('heading',{name:'State',exact:true}).waitFor();
  await rules.screenshot({path:join(shots,'rules-factions.png')});
  check((await small()).length===0,'Faction sheets are 16 px or more',await small());
  await rules.getByRole('link',{name:'Glossary'}).click();await rules.getByText('Underground',{exact:true}).waitFor();
  await rules.screenshot({path:join(shots,'rules-glossary.png')});
  check((await small()).length===0,'Glossary is 16 px or more',await small());
  await rules.getByRole('link',{name:'Rule 1.2'}).first().click();
  await rules.waitForFunction(()=>document.location.hash.startsWith('#rule-')&&document.activeElement?.id===document.location.hash.slice(1));
  check(true,'Glossary term links to a rule section');
  await rules.close();
 }
 await mapNavigationChecks({browser,base,shots,check});
 await nativeChecks({chromium,base,shots,check});
 check(errors.length===0,'no browser runtime errors',errors);
}finally{writeFileSync(join(shots,'validation.json'),JSON.stringify(report,null,2));await browser?.close();const exited=server.exitCode===null&&server.signalCode===null?new Promise(r=>server.once('exit',r)):undefined;server.kill();await exited;rmSync(temp,{recursive:true,force:true});}
