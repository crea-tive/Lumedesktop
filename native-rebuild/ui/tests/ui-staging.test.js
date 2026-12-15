import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdir,mkdtemp,readFile,writeFile,access} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const repo=fileURLToPath(new URL('../../../',import.meta.url));
const stageScript=path.join(repo,'native-rebuild/cmake/StageUi.cmake');

test('UI staging excludes browser evidence and removes artifacts from incremental output',async t=>{
  const artifacts=path.join(repo,'build-artifacts/ui-staging-tests');
  await mkdir(artifacts,{recursive:true});
  const root=await mkdtemp(path.join(artifacts,'case-'));
  const source=path.join(root,'source'),destination=path.join(root,'staged');
  const header=path.join(root,'generated/ui_integrity_manifest.h');
  const put=async(base,relative,text='fixture')=>{
    const file=path.join(base,relative);await mkdir(path.dirname(file),{recursive:true});await writeFile(file,text);
  };
  const run=()=>{
    const result=spawnSync(process.env.CMAKE||'cmake',[
      `-DUI_SOURCE=${source}`,`-DUI_DESTINATION=${destination}`,`-DUI_INTEGRITY_HEADER=${header}`,'-P',stageScript,
    ],{encoding:'utf8',windowsHide:true});
    assert.equal(result.status,0,result.error?.message||result.stderr||result.stdout);
  };
  const included=['index.html','app.js','assets/icons/example.png','assets/sources/example.md',
    'vendor/notes-editor/LICENSE.txt','assets/island-styles/clock-simple.png'];
  const excluded=['build-artifacts/screenshots/new.png','test-results/example.png','playwright-report/report.html',
    'coverage/report.js','.cache/example.png','tests/fixture.js','tools/probe.js','node_modules/example/index.js',
    'assets/island-styles/verification/frame.png','assets/evidence/frame.png'];
  for(const relative of [...included,...excluded])await put(source,relative);
  run();
  const manifest=await readFile(path.join(destination,'payload-manifest.txt'),'utf8');
  const integrity=await readFile(header,'utf8');
  assert.deepEqual(manifest.trim().split(/\r?\n/).sort(),[...included].sort());
  for(const relative of included)assert.equal(await readFile(path.join(destination,relative),'utf8'),'fixture');
  for(const relative of excluded){
    await assert.rejects(access(path.join(destination,relative)),{code:'ENOENT'});
    assert.ok(!integrity.includes(relative),'compiled integrity manifest excludes development files');
  }
  const stale=['build-artifacts/old-browser/frame.png','assets/island-styles/verification/stale.png',
    'account.js','wallpapers.js','wallpaper-drop.js','wallpaper-images.js','wallpaper-navigation.js',
    'wallpaper-preloader.js','music.css','music.js','music-background.js','music-visualizers/reference/runtime.js',
    'music-effects/rain-window.js','music-material/scene.js','music-background/catalog.json',
    'assets/music/SOURCES.md','assets/island-styles/music.png','assets/island-styles/music-en.png',
    'assets/sources/wallpaper-detail-icons.md'];
  for(const relative of stale)await put(destination,relative,'stale feature file');
  for(const directory of ['music-visualizers','music-effects','music-material','music-background','assets/music'])
    await mkdir(path.join(destination,directory),{recursive:true});
  await put(source,'build-artifacts/new-browser/extra.png');
  run();
  for(const relative of stale)await assert.rejects(access(path.join(destination,relative)),{code:'ENOENT'},`stale removed: ${relative}`);
  for(const directory of ['music-visualizers','music-effects','music-material','music-background','assets/music'])
    await assert.rejects(access(path.join(destination,directory)),{code:'ENOENT'},`stale directory removed: ${directory}`);
  for(const relative of included)assert.equal(await readFile(path.join(destination,relative),'utf8'),'fixture','retained file stays staged');
  assert.equal(await readFile(path.join(destination,'payload-manifest.txt'),'utf8'),manifest);
  assert.equal(await readFile(header,'utf8'),integrity,'new test evidence cannot change the product identity');
  t.diagnostic(`UI staging fixture: ${root}`);
});
