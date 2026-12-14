import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {createBrowserHarness} from './component-settings-browser.mjs';

function fixture(){
  const listeners=new Set();
  const receive=message=>listeners.forEach(listener=>listener({data:message}));
  receive({version:1,type:'app-settings-state',revision:1,language:'zh-CN',balancedMode:true,autostart:false,
    busy:false,error:'',update:{status:'idle',version:'',progress:0}});
  window.chrome={webview:{
    addEventListener(name,listener){if(name==='message')listeners.add(listener);},
    removeEventListener(name,listener){if(name==='message')listeners.delete(listener);},
    postMessage(command){if(command==='v1|ready')queueMicrotask(()=>receive({version:1,type:'visibility',visible:true,generation:1}));},
  }};
}

test('home returns to the catalog without holding a removed wallpaper hero',{
  skip:process.env.LUME_UI_BROWSER_TESTS!=='1',timeout:45000,
},async()=>{
  const output=fileURLToPath(new URL('../../../build-artifacts/page-warmup-dock-20261105/home-browser',import.meta.url));
  const harness=await createBrowserHarness(output);
  const context=await harness.browser.newContext({viewport:{width:1536,height:864},reducedMotion:'reduce'});
  const page=await context.newPage();page.setDefaultTimeout(8000);
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  try{
    await page.addInitScript(fixture);await page.goto(harness.origin);
    await page.locator('.ExperienceRoot .CardGrid [data-open="clock"]').waitFor();
    assert.equal(await page.locator('.HomeHero, .preview.current').count(),0,'removed wallpaper hero is not rendered');
    await page.locator('[data-view="desktopBeauty"]').click();
    await page.locator('.ExperienceRoot .CardGrid').waitFor();
    await page.locator('[data-view="home"]').click();
    await page.locator('.ExperienceRoot .CardGrid [data-open="clock"]').waitFor();
    assert.equal(await page.locator('.HomeHero, .preview.current').count(),0,'removed wallpaper hero stays absent after navigation');
    assert.deepEqual(errors,[]);
    harness.report.viewports.push({width:1536,passed:true,removedHero:true});
  }finally{await context.close();await harness.close();}
});
