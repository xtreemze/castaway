import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import {EVENTS} from './story-catalog.mjs';
import {beatForTime} from './story-director.mjs';
import { mkdirSync } from 'node:fs';
mkdirSync('screenshots',{recursive:true});
async function verifyWebGL(page,label){
 await page.waitForFunction(()=>['worker','main'].includes(document.documentElement.dataset.castawayRenderer),null,{timeout:20000});
 const result=await page.locator('canvas').evaluate(canvas=>{
  const backend=document.documentElement.dataset.castawayRenderer;
  let gl=null,transferred=false;
  try{gl=canvas.getContext('webgl2')||canvas.getContext('webgl')}
  catch(error){transferred=error.name==='InvalidStateError'}
  return {backend,width:canvas.width,height:canvas.height,
    webgl:!!gl,contextLost:gl?.isContextLost()??false,transferred};
 });
 assert.ok(result.width>0&&result.height>0,label+' canvas has no resolution');
 if(result.backend==='worker'){
  assert.ok(result.transferred,label+' worker must own the transferred canvas');
 }else{
  assert.ok(result.webgl&&!result.contextLost,label+' main-thread WebGL unavailable or lost');
 }
 console.log(label+' renderer:',result.backend,result.width+'x'+result.height);
}
const crabScene=EVENTS.find(e=>e.id==='crab-handshake');
async function snapshotCrabBeat(page,seconds,label){
 await page.evaluate(time=>window.__castawayPreviewSeek(time),seconds);
 const expected=crabScene.phases[beatForTime(seconds)];
 await page.waitForFunction(text=>document.querySelector('#desc')?.textContent===text,expected,{timeout:10000});
 assert.match(await page.locator('#name').innerText(),/Diplomatic Relations/);
 assert.equal(await page.locator('#pause').innerText(),'Resume');
 await page.waitForTimeout(180); // permit a fully rendered animation frame
 await page.screenshot({path:'screenshots/crab-'+label+'-'+String(seconds).replace('.','_')+'.png'});
}
const browser=await chromium.launch({headless:true,...(process.env.CASTAWAY_CHROMIUM_PATH?{executablePath:process.env.CASTAWAY_CHROMIUM_PATH}:{}),args:['--use-gl=angle','--use-angle=swiftshader','--enable-webgl','--no-sandbox']});
// Inspect a real painted Three.js frame, rather than only testing the math.
// This also verifies that the canonical world is visible in both render backends.
for(const mode of ['worker','main']){
 const qa=await browser.newPage({viewport:{width:1280,height:720},reducedMotion:'reduce'});
 const errors=[];qa.on('pageerror',error=>errors.push(error.message));
 await qa.route('**/castaway/assets/**',route=>route.continue({url:route.request().url().replace('/castaway/assets/','/assets/')}));
 await qa.addInitScript(()=>{
  if(!localStorage.getItem('castaway-world-v2'))localStorage.setItem('castaway-world-v2',JSON.stringify({
   version:2,narrative:{day:7,coconuts:3,raftProgress:2},original:{flags:['sundial_built','pier_inspected','bottle_sent','crab_met']},
   current:{family:'legacy',id:'0',elapsed:0},
  }));
 });
 const url='http://127.0.0.1:4173/?inspectScene=1'+(mode==='main'?'&renderThread=main':'');
 const inspect=()=>qa.evaluate(()=>window.__castawayInspectScene());
 const inspectUntil=async(predicate,label)=>{
  for(let i=0;i<40;i++){const state=await inspect();if(predicate(state))return state;await qa.waitForTimeout(50)}
  throw new Error(mode+' did not reach '+label);
 };
 const ready=async()=>{
  await qa.waitForFunction(()=>document.documentElement.dataset.castawayFrame==='ready',null,{timeout:20000});
  assert.equal(await qa.evaluate(()=>document.documentElement.dataset.castawayRenderer),mode);
 };
 await qa.goto(url);await ready();
 const expected={stick:true,pebbles:8,sign:true,bottle:true,cork:true,crab:true,glove:true,raftLogs:2,coconuts:3};
 assert.deepEqual((await inspect()).fixtures,expected,mode+' committed fixtures on the neutral stage');
 await qa.locator('#pause').click();await qa.locator('#reset').click();
 const landscape=(await inspectUntil(state=>!state.camera.automaticFraming,'reset view')).camera;
 const fitted=camera=>assert.ok(camera.maxX<.92&&camera.maxY<.75,mode+' stage clipped: '+JSON.stringify(camera));
 fitted(landscape);
 await qa.setViewportSize({width:390,height:844});
 const portrait=(await inspectUntil(state=>Math.abs(state.camera.aspect-390/844)<.001,'portrait aspect')).camera;fitted(portrait);
 assert.ok(portrait.radius>landscape.radius*1.3,mode+' portrait fit must pull back');
 await qa.screenshot({path:'screenshots/committed-portrait-'+mode+'.png'});
 await qa.mouse.move(195,422);await qa.mouse.wheel(0,200);
 const zoomed=(await inspectUntil(state=>state.camera.radius>portrait.radius,'portrait zoom-out')).camera;
 assert.ok(zoomed.radius>portrait.radius,mode+' portrait zoom-out must not snap inward');
 await qa.locator('#reset').click();
 await qa.setViewportSize({width:1280,height:720});
 const roundtrip=(await inspectUntil(state=>Math.abs(state.camera.aspect-1280/720)<.001&&Math.abs(state.camera.radius-landscape.radius)<.1,'landscape fit')).camera;fitted(roundtrip);
 assert.ok(Math.abs(roundtrip.radius-landscape.radius)<.1,mode+' aspect roundtrip drifted');
 await qa.screenshot({path:'screenshots/committed-landscape-'+mode+'.png'});
 await qa.setViewportSize({width:844,height:390});
 assert.equal(await qa.locator('#help').isVisible(),false,'short landscape help overlaps controls');
 const bar=await qa.locator('ui-toolbar').boundingBox();assert.ok(bar.x>=0&&bar.x+bar.width<=844,'landscape toolbar overflow');
 await qa.screenshot({path:'screenshots/committed-phone-landscape-'+mode+'.png'});
 await qa.reload();await ready();
 assert.deepEqual((await inspect()).fixtures,expected,mode+' saved fixtures after reload');
 // A replay suppresses only the objects owned by the active vignette.
 await qa.goto(url+'&storyPreview=sundial&storyTime=0');await ready();
 assert.deepEqual((await inspect()).fixtures,{...expected,stick:false,pebbles:0});
 await qa.evaluate(()=>window.__castawayPreviewSeek(15));
 const staged=await inspectUntil(state=>Math.abs(state.seconds-15)<.01,'paused seek');assert.deepEqual(staged.fixtures,expected);
 const progress=await qa.locator('#bar').evaluate(el=>parseFloat(el.style.width));
 assert.ok(Math.abs(progress-50)<.2,mode+' paused preview progress did not update: '+progress);
 await qa.goto(url+'&storyPreview=return-to-sender&storyTime=0');await ready();
 assert.deepEqual((await inspect()).fixtures,{...expected,cork:false});
 await qa.evaluate(()=>window.__castawayPreviewSeek(21));
 const afloat=await inspectUntil(state=>state.seconds===21,'floating bottle');
 assert.ok(Math.abs(afloat.bottlePosition[1]-afloat.waterAtBottle-.07)<1e-6);
 await qa.screenshot({path:'screenshots/bottle-afloat-'+mode+'.png'});
 await qa.evaluate(()=>{
  const world=JSON.parse(localStorage.getItem('castaway-world-v2'));
  world.current={family:'legacy',id:'3',elapsed:13};
  localStorage.setItem('castaway-world-v2',JSON.stringify(world));
 });
 await qa.goto(url);await ready();
 const running=await inspectUntil(state=>state.footprintCount>0,'running foot contact');
 await qa.locator('#pause').click();
 await qa.waitForFunction(()=>document.querySelector('#pause').textContent==='Resume');
 const paused=await inspect();
 assert.ok(paused.footprintCount>=running.footprintCount);
 assert.equal((await inspect()).footprintCount,paused.footprintCount);

 assert.deepEqual(errors,[],errors.join('\n'));
 await qa.close();
}
// Exercise the real SDK toolbar and command transport, not just click targets.
const keyboardPage=await browser.newPage({viewport:{width:1280,height:720}});
await keyboardPage.addInitScript(()=>{
 window.__toolbarCommands=[];
 const post=Worker.prototype.postMessage;
 Worker.prototype.postMessage=function(message,...args){
  if(message?.type==='next'||message?.type==='pause')window.__toolbarCommands.push(message.type);
  return post.call(this,message,...args);
 };
});
await keyboardPage.route('**/castaway/assets/**',route=>route.continue({url:route.request().url().replace('/castaway/assets/','/assets/')}));
await keyboardPage.goto('http://127.0.0.1:4173/',{waitUntil:'load'});
await keyboardPage.waitForFunction(()=>document.documentElement.dataset.castawayRenderer==='worker',null,{timeout:20000});
const focusId=()=>keyboardPage.evaluate(()=>document.activeElement?.id);
const commands=()=>keyboardPage.evaluate(()=>window.__toolbarCommands.slice());
await keyboardPage.keyboard.press('Tab');
assert.equal(await focusId(),'sound','Tab should enter the toolbar at its first native button');
await keyboardPage.keyboard.press('ArrowRight');
assert.equal(await focusId(),'next','ArrowRight should move toolbar focus without advancing');
assert.deepEqual(await commands(),[]);
await keyboardPage.keyboard.press('Enter');
assert.deepEqual(await commands(),['next'],'Enter should advance exactly once');
await keyboardPage.keyboard.press('ArrowRight');
assert.equal(await focusId(),'pause');
await keyboardPage.keyboard.press('Space');
assert.deepEqual(await commands(),['next','pause'],'Space should pause exactly once');
await keyboardPage.waitForFunction(()=>document.querySelector('#pause')?.textContent==='Resume');
await keyboardPage.keyboard.press('ArrowLeft');
assert.equal(await focusId(),'next');
assert.deepEqual(await commands(),['next','pause'],'Toolbar arrows should only move focus');
await keyboardPage.evaluate(()=>document.activeElement?.blur());
await keyboardPage.keyboard.press('ArrowRight');
assert.deepEqual(await commands(),['next','pause','next'],'ArrowRight outside toolbar should advance');
await keyboardPage.screenshot({path:'screenshots/toolbar-desktop.png'});
await keyboardPage.close();
const page=await browser.newPage({viewport:{width:1280,height:720}});
const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
// CI serves the dist directory at / while the published bundle uses /castaway/.
// Map asset requests to the local dist root without changing production URLs.
await page.route('**/castaway/assets/**', route =>
  route.continue({url:route.request().url().replace('/castaway/assets/','/assets/')}
));
await page.goto('http://127.0.0.1:4173/',{waitUntil:'load'});
await page.waitForSelector('canvas',{timeout:20000});
await page.waitForTimeout(3500);
assert.equal(await page.locator('canvas').count(),1);
await verifyWebGL(page,'desktop');
// Exercise live preference changes while the renderer is active in a worker.
await page.emulateMedia({reducedMotion:'reduce'});
await verifyWebGL(page,'desktop with reduced motion');
await page.emulateMedia({reducedMotion:'no-preference'});
assert.equal(await page.locator('#name').innerText()!=='',true);
await page.locator('#next').click();
assert.match(await page.locator('#name').innerText(),/Day/);
await page.locator('#pause').click();
await page.waitForFunction(()=>document.querySelector('#pause')?.textContent==='Resume');
await page.locator('#night').click();
await page.waitForFunction(()=>document.querySelector('#night')?.textContent==='Day');
await page.screenshot({path:'screenshots/desktop-1280x720.png',fullPage:true});
// Release the active WebGL worker before capturing the long static manual.
// The same page is navigated back to the island for later story fixtures.
await page.goto('about:blank',{waitUntil:'load'});
// The field guide must be part of the deployed static bundle, not only the source tree.
const guide=await browser.newPage({viewport:{width:1280,height:800}});
guide.on('pageerror',e=>errors.push('manual: '+e.message));
const guideResponse=await guide.goto('http://127.0.0.1:4173/manual.html',{waitUntil:'load'});
assert.equal(guideResponse?.status(),200,'manual should be included in dist/');
assert.match(await guide.locator('h1').innerText(),/Castaway\s+Island/);
assert.equal(await guide.locator('article.entry').count(),5,'all five original field notes must appear');
assert.equal(await guide.locator('.qa').count(),5,'all five FAQ answers must be present in the static manual');
assert.equal(await guide.locator('a[href="./"]').count()>0,true,'manual needs a return-to-island link');
await guide.screenshot({path:'screenshots/manual-desktop-1280x800.png',fullPage:true});
await guide.setViewportSize({width:390,height:844});
const guideWidth=await guide.evaluate(()=>({
  scroll:document.documentElement.scrollWidth,
  viewport:document.documentElement.clientWidth
}));
assert.ok(guideWidth.scroll<=guideWidth.viewport+2,'manual overflows portrait viewport: '+JSON.stringify(guideWidth));
await guide.screenshot({path:'screenshots/manual-mobile-390x844.png',fullPage:true});
await guide.emulateMedia({media:'print'});
assert.equal(await guide.locator('.mast').evaluate(e=>getComputedStyle(e).display),'none','print should hide navigation');
assert.equal(await guide.locator('.qa').first().isVisible(),true,'print must retain FAQ answers');
await guide.close();
const mobile=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true});
mobile.on('pageerror',e=>errors.push('mobile: '+e.message));
await mobile.route('**/castaway/assets/**',route=>route.continue({url:route.request().url().replace('/castaway/assets/','/assets/')}));
await mobile.goto('http://127.0.0.1:4173/',{waitUntil:'load'});
await mobile.waitForSelector('canvas',{timeout:20000});
await mobile.waitForTimeout(1800);
assert.equal(await mobile.locator('canvas').count(),1);
await verifyWebGL(mobile,'mobile');
await mobile.locator('#next').tap();
assert.match(await mobile.locator('#name').innerText(),/Day/);
await mobile.locator('#pause').tap();
await mobile.waitForFunction(()=>document.querySelector('#pause')?.textContent==='Resume');
await mobile.locator('#night').click();
await mobile.waitForFunction(()=>document.querySelector('#night')?.textContent==='Day');
await mobile.screenshot({path:'screenshots/mobile-390x844.png',fullPage:true});
await mobile.goto('http://127.0.0.1:4173/?storyPreview=crab-handshake&storyTime=0',{waitUntil:'load'});
await mobile.waitForSelector('canvas');
for(const t of [8,20,25])await snapshotCrabBeat(mobile,t,'mobile');
// The menu is reachable on a narrow phone and previews never replace a save.
await mobile.setViewportSize({width:320,height:568});
for(const button of await mobile.locator('ui-toolbar button,#browse').all()){
 const box=await button.boundingBox();
 assert.ok(box.width>=44&&box.height>=44&&box.x>=0&&box.x+box.width<=320,'clipped mobile control');
 assert.ok(await button.getAttribute('aria-label'));
}
await mobile.locator('#browse').tap();
assert.equal(await mobile.locator('#episodes a').count(),17);
const savedBeforePreview=await mobile.evaluate(()=>localStorage.getItem('castaway-world-v2'));
await mobile.locator('#episodes a[href="?storyPreview=episode-1"]').tap();
await mobile.waitForFunction(()=>document.documentElement.dataset.castawayFrame==='ready',null,{timeout:20000});
assert.match(await mobile.locator('#name').innerText(),/Gone fishing/);
await mobile.evaluate(()=>window.__castawayPreviewSeek(15));
await mobile.waitForFunction(()=>document.querySelector('#track').getAttribute('aria-valuenow')==='50');
assert.equal(await mobile.evaluate(()=>localStorage.getItem('castaway-world-v2')),savedBeforePreview);
await mobile.locator('#browse').tap();
await mobile.keyboard.press('Escape');
assert.equal(await mobile.locator('#library').isVisible(),false);
await mobile.locator('#browse').tap();
await mobile.locator('#watch').tap();
await mobile.waitForFunction(()=>document.querySelector('#ui').inert&&document.querySelector('#pause').textContent==='Pause');
await mobile.locator('canvas').tap();
assert.equal(await mobile.locator('#ui').evaluate(el=>el.inert),false);
assert.equal(await mobile.evaluate(()=>localStorage.getItem('castaway-world-v2')),savedBeforePreview);
await mobile.close();
await page.goto('http://127.0.0.1:4173/?storyPreview=crab-handshake&storyTime=0',{waitUntil:'load'});
await page.waitForSelector('canvas');
for(const t of [2,8,15,19.2,20,25,29])await snapshotCrabBeat(page,t,'desktop');
// A preview must never award progression even when playback reaches the boundary.
const before=await page.evaluate(()=>[
 localStorage.getItem('castaway-world-v2'),
 localStorage.getItem('castaway-story-v1'),
 localStorage.getItem('castaway-original-story-v1'),
]);
await page.evaluate(()=>window.__castawayPreviewSeek(29.99));
await page.locator('#pause').click();
await page.waitForFunction(()=>!document.querySelector('#name')?.textContent?.startsWith('Preview'),null,{timeout:10000});
const after=await page.evaluate(()=>[
 localStorage.getItem('castaway-world-v2'),
 localStorage.getItem('castaway-story-v1'),
 localStorage.getItem('castaway-original-story-v1'),
]);
assert.deepEqual(after,before,'Read-only preview must not write any story save');
// Verify the tide is rendered at deterministic high/low-water story beats.
await page.goto('http://127.0.0.1:4173/?storyPreview=pier-to-nowhere&storyTime=16',{waitUntil:'load'});
await page.waitForFunction(()=>document.querySelector('#name')?.textContent?.includes('Preview'),null,{timeout:20000});
await verifyWebGL(page,'pier at high tide');
await page.waitForTimeout(180);
await page.screenshot({path:'screenshots/pier-high-tide-desktop.png'});
await page.evaluate(()=>window.__castawayPreviewSeek(27));
await page.waitForTimeout(180);
await page.screenshot({path:'screenshots/pier-low-tide-desktop.png'});
// Sample meaningful original-prop contacts only after the render worker has painted.
for(const [id,t,label] of [
 ['portable-shade',9,'leaf-grasp'],
 ['return-to-sender',12.5,'paper-cork-handoff'],
 ['pier-to-nowhere',27,'pier-sign'],
]){
 await page.goto('http://127.0.0.1:4173/?storyPreview='+id+'&storyTime='+t,{waitUntil:'load'});
 await page.waitForFunction(()=>document.documentElement.dataset.castawayFrame==='ready',null,{timeout:20000});
 await page.screenshot({path:'screenshots/original-'+label+'-desktop.png'});
}
const propMobile=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true});
propMobile.on('pageerror',e=>errors.push('prop mobile: '+e.message));
await propMobile.route('**/castaway/assets/**',route=>route.continue({url:route.request().url().replace('/castaway/assets/','/assets/')}));
await propMobile.goto('http://127.0.0.1:4173/?storyPreview=return-to-sender&storyTime=12.5',{waitUntil:'load'});
await propMobile.waitForFunction(()=>document.documentElement.dataset.castawayFrame==='ready',null,{timeout:20000});
await propMobile.screenshot({path:'screenshots/original-paper-cork-handoff-mobile.png'});
await propMobile.close();
// Exercise the same scene runtime without worker canvas transfer.
await page.goto('http://127.0.0.1:4173/?renderThread=main',{waitUntil:'load'});
await verifyWebGL(page,'forced-main-thread fallback');
await page.emulateMedia({reducedMotion:'reduce'});
await verifyWebGL(page,'fallback with reduced motion');
await page.emulateMedia({reducedMotion:'no-preference'});
assert.equal(await page.locator('#name').innerText()!=='',true);
// A canonical snapshot must survive worker and explicit main-thread fallback reloads.
// Use isolated browser contexts so legacy migration and a saved active episode are real.
for(const mode of ['worker','main']){
 // Seed the isolated origin before any scene can checkpoint a fresh day-one
 // world. Subsequent reloads see only the app's own migration and checkpoints.
 const context=await browser.newContext({viewport:{width:390,height:844},storageState:{
  cookies:[],origins:[{origin:'http://127.0.0.1:4173',localStorage:[
   {name:'castaway-story-v1',value:JSON.stringify({day:7,coconuts:3,raftProgress:2,seen:{2:2}})},
   {name:'castaway-original-story-v1',value:JSON.stringify({seed:321,played:['crab-handshake'],flags:['crab_met'],lastMechanism:'status-inversion',episode:1})},
  ]}],
 }});
 const resume=await context.newPage();
 resume.on('pageerror',error=>errors.push(mode+' resume: '+error.message));
 await resume.route('**/castaway/assets/**',route=>route.continue({url:route.request().url().replace('/castaway/assets/','/assets/')}));
 const suffix=mode==='main'?'?renderThread=main':'';
 const url='http://127.0.0.1:4173/'+suffix;
 await resume.goto(url,{waitUntil:'load'});
 await resume.waitForFunction(()=>document.documentElement.dataset.castawayFrame==='ready',null,{timeout:20000});
 assert.equal(await resume.evaluate(()=>document.documentElement.dataset.castawayRenderer),mode);
 await resume.waitForFunction(()=>JSON.parse(localStorage.getItem('castaway-world-v2')||'null')?.current?.family==='legacy',null,{timeout:10000});
 const migrated=await resume.evaluate(()=>JSON.parse(localStorage.getItem('castaway-world-v2')));
 assert.equal(migrated.version,2);
 assert.equal(migrated.narrative.day,7);
 assert.equal(migrated.narrative.coconuts,3);
 assert.equal(migrated.narrative.raftProgress,2);
 assert.ok(migrated.original.flags.includes('crab_met'));
 assert.equal(migrated.current.id,'0');
 assert.equal(await resume.evaluate(()=>JSON.parse(localStorage.getItem('castaway-story-v1')).day),7,'v1 migration must be read-only');
 await resume.locator('#next').click();
 await resume.waitForFunction(()=>JSON.parse(localStorage.getItem('castaway-world-v2')||'null')?.current?.family==='original',null,{timeout:10000});
 await resume.locator('#pause').click();
 await resume.waitForFunction(()=>document.querySelector('#pause')?.textContent==='Resume',null,{timeout:10000});
 const saved=await resume.evaluate(()=>JSON.parse(localStorage.getItem('castaway-world-v2')));
 assert.equal(saved.narrative.day,7,'skipping an incomplete legacy episode cannot award a day');
 assert.ok(saved.current.id,'original episode should have a stable ID');
 await resume.reload({waitUntil:'load'});
 await resume.waitForFunction(()=>document.documentElement.dataset.castawayFrame==='ready',null,{timeout:20000});
 assert.match(await resume.locator('#name').innerText(),/Day 7/);
 const reloaded=await resume.evaluate(()=>JSON.parse(localStorage.getItem('castaway-world-v2')));
 assert.equal(reloaded.current.family,'original','original episode must resume after reload');
 assert.equal(reloaded.current.id,saved.current.id,'the same original episode must resume');
 assert.ok(reloaded.current.elapsed>=saved.current.elapsed-.5,'active elapsed time must not reset');
 if(mode==='worker'){
  // Force a real uncaught worker error after the checkpointed original scene
  // has resumed. The shell must recover on a fresh main-thread canvas without
  // reloading the document or awarding the scene twice.
  const activeWorker=resume.workers()[0];
  assert.ok(activeWorker,'the default renderer should create a Web Worker');
  await activeWorker.evaluate(()=>setTimeout(()=>{throw new Error('intentional-worker-recovery-test')},20));
  await resume.waitForFunction(()=>document.documentElement.dataset.castawayRenderer==='main',null,{timeout:20000});
  const recovered=await resume.evaluate(()=>JSON.parse(localStorage.getItem('castaway-world-v2')));
  assert.equal(recovered.current.family,'original','worker recovery must retain the original episode');
  assert.equal(recovered.current.id,saved.current.id,'worker recovery must not switch the story');
  assert.equal(recovered.narrative.day,7,'worker recovery must not award a day');
 }
 await resume.locator('#next').click();
 await resume.waitForFunction(()=>JSON.parse(localStorage.getItem('castaway-world-v2')||'null')?.current?.family==='legacy',null,{timeout:10000});
 assert.equal(await resume.evaluate(()=>JSON.parse(localStorage.getItem('castaway-world-v2')).narrative.day),7,
  'skipping an incomplete original episode cannot award a day');
 // The previous live episode may deliver one last elapsed-time checkpoint
 // during navigation. That is legitimate. Compare committed story fields across
 // the navigation, then demand byte-for-byte immutability while preview runs.
 const stable=await resume.evaluate(()=>JSON.parse(localStorage.getItem('castaway-world-v2')));
 const previewUrl='http://127.0.0.1:4173/?'+(mode==='main'?'renderThread=main&':'')+
  'storyPreview=crab-handshake&storyTime=29.9';
 await resume.goto(previewUrl,{waitUntil:'load'});
 await resume.waitForFunction(()=>document.documentElement.dataset.castawayFrame==='ready',null,{timeout:20000});
 const previewStartRaw=await resume.evaluate(()=>localStorage.getItem('castaway-world-v2'));
 const previewStart=JSON.parse(previewStartRaw);
 assert.deepEqual({
   chapter:previewStart.chapter,narrative:previewStart.narrative,original:previewStart.original,
   family:previewStart.current.family,id:previewStart.current.id,
 },{
   chapter:stable.chapter,narrative:stable.narrative,original:stable.original,
   family:stable.current.family,id:stable.current.id,
 },mode+' preview startup must not modify committed story or active identity');
 await resume.locator('#pause').click();
 await resume.waitForFunction(()=>!document.querySelector('#name')?.textContent?.startsWith('Preview'),null,{timeout:10000});
 assert.equal(await resume.evaluate(()=>localStorage.getItem('castaway-world-v2')),previewStartRaw,
  mode+' preview playback must never write progression');
 await context.close();
}
assert.deepEqual(errors,[],errors.join('\n'));
await browser.close();console.log('Browser smoke test passed');
