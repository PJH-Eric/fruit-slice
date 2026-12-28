// Browser regression: actual menu, countdown, first pointer cut & dictionary UI;
// mock only the OS speech service to simulate a late-arriving voice inventory.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_DIR || 'playwright');
const ROOT = path.resolve(__dirname,'../public');
(async()=>{
  const browser = await chromium.launch(process.env.PLAYWRIGHT_EXECUTABLE ? {executablePath:process.env.PLAYWRIGHT_EXECUTABLE,args:['--no-sandbox','--disable-dev-shm-usage']} : {});
  try {
    for (const [width,height,lang,locale] of [[375,812,'zh-Hant','zh-TW'],[812,375,'zh-Hans','zh-CN'],[768,1024,'en','en-US'],[1440,900,'zh-Hant','zh-TW']]) {
      const touch=width<900, context=await browser.newContext({viewport:{width,height},hasTouch:touch});
      const page=await context.newPage(), errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      await context.route('**/*', async r=>{
        const u=new URL(r.request().url());
        if(u.hostname!=='fruit.test')return r.abort();
        const filename=path.resolve(ROOT,'.'+(u.pathname==='/'?'/index.html':u.pathname));
        if(!filename.startsWith(ROOT+path.sep)||!fs.existsSync(filename))return r.fulfill({status:404,body:''});
        return r.fulfill({path:filename,contentType:({'.html':'text/html','.js':'application/javascript','.css':'text/css','.svg':'image/svg+xml','.json':'application/json'}[path.extname(filename)])});
      });
      await context.addInitScript(({locale})=>{
        const calls=[],listeners=[],voices=[];
        class Utterance{constructor(text){this.text=text;}}
        Object.defineProperty(window,'SpeechSynthesisUtterance',{value:Utterance,configurable:true});
        Object.defineProperty(window,'speechSynthesis',{configurable:true,value:{
          getVoices:()=>voices, addEventListener:(_,cb)=>listeners.push(cb),
          cancel(){}, speak(u){calls.push({text:u.text,lang:u.lang,voice:u.voice?.lang});setTimeout(()=>u.onend?.(),60);}
        }});
        window.__voiceCalls=calls;
        window.__loadTestVoices=()=>{voices.push({lang:locale});listeners.forEach(cb=>cb());};
      },{locale});
      await page.goto('http://fruit.test/?seed=28&lang='+lang);
      await page.locator('[data-mode="kids"]').click();
      await page.waitForFunction(()=>window.__voiceCalls.length===1);
      assert.equal(await page.evaluate(()=>window.__voiceCalls[0].lang),locale,'點幼幼班立即啟動語音');
      await page.evaluate(()=>__game.jump(0.01));
      // First fruit is cut while getVoices() is STILL empty.
      await page.waitForFunction(()=>__game.live().some(f=>f.y<innerHeight*.72&&f.y>100&&f.age>.5));
      let fruit=await page.evaluate(()=>__game.live().find(f=>f.y<innerHeight*.72&&f.y>100&&f.age>.5));
      await (touch ? page.touchscreen.tap(fruit.x,fruit.y) : page.mouse.click(fruit.x,fruit.y));
      await page.waitForFunction(()=>__game.state().cuts>0 && window.__voiceCalls.length>1);
      const first=await page.evaluate(()=>window.__voiceCalls[1]);
      assert.equal(first.lang,locale); assert.equal(first.text,lang==='en'?'Banana':'香蕉','第一個新增水果必須正確發音');
      // A voiceschanged event after that first cut should be used for the next utterance.
      await page.evaluate(()=>window.__loadTestVoices());
      const n=await page.evaluate(()=>__game.state().cuts);
      await page.waitForFunction(()=>__game.live().some(f=>f.y<innerHeight*.72&&f.y>100&&f.age>.5),null,{timeout:9000});
      fruit=await page.evaluate(()=>__game.live().find(f=>f.y<innerHeight*.72&&f.y>100&&f.age>.5));
      await (touch ? page.touchscreen.tap(fruit.x,fruit.y) : page.mouse.click(fruit.x,fruit.y));
      await page.waitForFunction(n=>__game.state().cuts>n,n);
      await page.waitForFunction(locale=>window.__voiceCalls.some(x=>x.voice===locale),locale);
      await page.keyboard.press('Escape'); await page.locator('#pause [data-home]').click();
      await page.locator('[data-go="dex"]').click(); assert.equal(await page.locator('#dexGrid button').count(),28);
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
      // Disable narration through the real settings UI; no warm-up or fruit utterance should leak.
      await page.keyboard.press('Escape');
      await page.locator('#settingsBtn').click();
      await page.locator('#rows button[data-key="voice"][data-v="off"]').click();
      const callsBefore=await page.evaluate(()=>window.__voiceCalls.length);
      await page.keyboard.press('Escape');
      await page.locator('[data-mode="kids"]').click();
      await page.evaluate(()=>__game.jump(0.01));
      await page.waitForFunction(()=>__game.live().some(f=>f.y<innerHeight*.72&&f.y>100&&f.age>.5));
      fruit=await page.evaluate(()=>__game.live().find(f=>f.y<innerHeight*.72&&f.y>100&&f.age>.5));
      await (touch ? page.touchscreen.tap(fruit.x,fruit.y) : page.mouse.click(fruit.x,fruit.y));
      await page.waitForFunction(()=>__game.state().cuts>0);
      assert.equal(await page.evaluate(()=>window.__voiceCalls.length),callsBefore);
      assert.deepEqual(errors,[]);
      console.log('PASS',width+'x'+height,lang,'first utterance',first.text,'28 fruits');
      await context.close();
    }
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
