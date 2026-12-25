// Static checks for the あは iOS project (no macOS required).
//   npm test
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import YAML from 'yaml';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel));
const text = (rel) => read(rel).toString('utf8');
const exists = (rel) => fs.existsSync(path.join(ROOT, rel));
const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');

const PKG = JSON.parse(text('package.json'));
const CAP = JSON.parse(text('capacitor.config.json'));
const PBXPROJ = text('ios/App/App.xcodeproj/project.pbxproj');
const INFO = text('ios/App/App/Info.plist');
const PRIVACY = text('ios/App/App/PrivacyInfo.xcprivacy');
const WORKFLOW = text('docs/ios-testflight.yml');

const EXPECTED_SECRETS = [
  'APP_STORE_CONNECT_KEY_ID',
  'APP_STORE_CONNECT_ISSUER_ID',
  'APP_STORE_CONNECT_PRIVATE_KEY',
  'IOS_TEAM_ID',
  'IOS_DIST_CERT_P12_BASE64',
  'IOS_DIST_CERT_PASSWORD',
  'IOS_PROVISIONING_PROFILE_NAME',
  'IOS_PROVISIONING_PROFILE_BASE64',
];

function pngHeader(rel) {
  const data = read(rel);
  assert.equal(data.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', `${rel}: PNG signature`);
  const width = data.readUInt32BE(16);
  const height = data.readUInt32BE(20);
  const depth = data[24];
  const colorType = data[25];
  return { data, width, height, depth, colorType };
}

function hasPngChunk(data, name) {
  let off = 8;
  while (off + 8 <= data.length) {
    const len = data.readUInt32BE(off);
    const type = data.subarray(off + 4, off + 8).toString('ascii');
    if (type === name) return true;
    off += 12 + len;
    if (type === 'IEND') break;
  }
  return false;
}

function walkFiles(dir, base = dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
    const p = path.join(dir, d.name);
    return d.isDirectory() ? walkFiles(p, base) : [path.relative(base, p).split(path.sep).join('/')];
  });
}

// ---------------------------------------------------------------- web bundle

test('www/ matches tests/www-manifest.json byte for byte', () => {
  const manifest = JSON.parse(text('tests/www-manifest.json'));
  assert.ok(manifest.files.length >= 20, 'manifest should list the full web bundle');
  const listed = new Set();
  for (const f of manifest.files) {
    assert.ok(exists(`www/${f.path}`), `missing www/${f.path}`);
    const data = read(`www/${f.path}`);
    assert.equal(data.length, f.bytes, `${f.path}: bytes`);
    assert.equal(sha256(data), f.sha256, `${f.path}: sha256`);
    listed.add(f.path);
  }
  const actual = walkFiles(path.join(ROOT, 'www')).sort();
  assert.deepEqual(actual, [...listed].sort(), 'www/ has no unlisted or missing files');
});

test('www/ is a byte-identical copy of work/aha-mvp when the source is beside this repo', () => {
  const src = path.resolve(ROOT, '../aha-mvp');
  if (!fs.existsSync(path.join(src, 'index.html'))) return; // CI checkout has no ../aha-mvp
  const manifest = JSON.parse(text('tests/www-manifest.json'));
  for (const f of manifest.files) {
    const source = path.join(src, f.path);
    assert.ok(fs.existsSync(source), `aha-mvp is missing ${f.path} — run npm run www:sync`);
    assert.equal(sha256(fs.readFileSync(source)), f.sha256, `${f.path} differs from aha-mvp — run npm run www:sync`);
  }
});

test('www/ carries the あは app and its offline assets', () => {
  const html = text('www/index.html');
  assert.match(html, /<title>あは \| AHA/);
  assert.match(html, /id="opening"/);
  assert.match(html, /id="filePhoto"[^>]*accept="image\/\*"/);
  assert.match(html, /id="filePhoto"[^>]*accept="image\/\*"/);
  // v1.0.7: video / PRO / battle / export UI is removed from the app shell (dormant files stay on disk)
  for (const gone of ['fileVideo', 'scr-video', 'videoSampleGrid', 'btnGoVideo', 'scr-pro', 'btnPro', 'proModal', 'scr-battle', 'scr-export', 'btnGoBattle', 'btnGoExport']) assert.ok(!html.includes(`id="${gone}"`), `index.html must not ship #${gone}`);
  assert.ok(!html.includes('pro-tag'), 'no PRO tag in index.html');
  assert.ok(!html.includes('src="js/pro.js"'), 'index.html must not load js/pro.js');
  assert.ok(!html.includes('src="js/video-maps.js"'), 'index.html must not load js/video-maps.js');
  assert.ok(exists('www/js/pro.js') && exists('www/js/video-maps.js'), 'dormant PRO / video-map files remain for the future upgrade');
  assert.ok(exists('www/assets/samples/demo-video.webm'), 'CI compat demo-video.webm must stay');
  assert.match(html, /data-i18n="app.name"/);
  for (const rel of [
    'css/app.css',
    'js/analyze.js',
    'js/app.js',
    'js/audio.js',
    'js/i18n.js',
    'js/render.js',
    'js/share.js',
    'js/store.js',
    'vendor/qrcode-generator.js',
    'assets/fonts/mplus-rounded-1c-700.woff2',
    'assets/fonts/mplus-rounded-1c-800.woff2',
    'assets/fonts/mplus-rounded-1c-900.woff2',
    'assets/samples/cafe.webp',
    'assets/samples/beach.webp',
    'assets/samples/room.webp',
    'assets/samples/street.webp',
    'assets/samples/harbor.webp',
    'assets/videos/video-beach.mp4',
    'assets/videos/video-harbor.mp4',
    'assets/videos/video-street.mp4',
    'assets/videos/video-beach.jpg',
    'assets/videos/video-harbor.jpg',
    'assets/videos/video-street.jpg',
    'assets/icon-aha.png',
    'assets/icon-192.png',
    'assets/favicon-32.png',
    'favicon.ico',
  ]) {
    assert.ok(exists(`www/${rel}`), `missing www/${rel}`);
    assert.ok(read(`www/${rel}`).length > 0, `empty www/${rel}`);
  }
  // No remote script/style/font dependency: the app must run offline in WKWebView.
  assert.doesNotMatch(html, /<script[^>]+src=["']https?:\/\//);
  assert.doesNotMatch(html, /<link[^>]+href=["']https?:\/\//);
});

test('www/ ships all 20 language dictionaries (identical key sets) and Info.plist lists them', () => {
  const LANGS = ['ja', 'en', 'zh-Hans', 'zh-Hant', 'ko', 'es', 'fr', 'de', 'pt', 'it', 'th', 'vi', 'id', 'ms', 'ar', 'tr', 'nl', 'pl', 'hi', 'fil'];
  // Info.plist declares the 20 localizations for system UI / App Store language listing
  const block = INFO.match(/<key>CFBundleLocalizations<\/key>\s*<array>([\s\S]*?)<\/array>/);
  assert.ok(block, 'CFBundleLocalizations must exist');
  const plistLangs = [...block[1].matchAll(/<string>([^<]+)<\/string>/g)].map((m) => m[1]);
  assert.deepEqual(plistLangs, LANGS);
  assert.equal(plistLangs.length, 20);
  // index.html loads every language dictionary offline (local js/i18n/<code>.js)
  const html = text('www/index.html');
  for (const code of LANGS) {
    assert.ok(html.includes(`src="js/i18n/${code}.js"`), `index.html should load js/i18n/${code}.js`);
    assert.ok(exists(`www/js/i18n/${code}.js`), `missing www/js/i18n/${code}.js`);
  }
  // runtime check: engine + 20 dictionaries evaluate and have identical key sets
  const sandbox = { window: {}, navigator: { language: 'ja' } };
  vm.createContext(sandbox);
  vm.runInContext(text('www/js/i18n.js'), sandbox);
  for (const code of LANGS) vm.runInContext(text(`www/js/i18n/${code}.js`), sandbox);
  const W = sandbox.window;
  assert.deepEqual(Array.from(W.I18N_LANGS, (l) => l.code), LANGS);
  assert.equal(Array.from(W.I18N_LANGS, (l) => l.code + ':' + l.dir).filter((s) => s.endsWith(':rtl')).join(','), 'ar:rtl');
  const jaKeys = Object.keys(W.I18N.ja).sort();
  assert.ok(jaKeys.length >= 253, `expected >=253 keys, got ${jaKeys.length}`);
  for (const code of LANGS) {
    const d = W.I18N[code];
    assert.ok(d, `dictionary ${code} missing`);
    assert.deepEqual(Object.keys(d).sort(), jaKeys, `${code}: key set must match ja`);
    for (const k of jaKeys) assert.ok(String(d[k] ?? '').trim().length > 0, `${code}: empty value for ${k}`);
    assert.ok(/<h2>/.test(d['howto.body']) && /<h2>/.test(d['privacy.body']), `${code}: howto/privacy body`);
  }
  // auto-detection: navigator.language → one of the 20 (unsupported → en)
  assert.equal(W.detectLang('ja-JP'), 'ja');
  assert.equal(W.detectLang('zh-TW'), 'zh-Hant');
  assert.equal(W.detectLang('zh-CN'), 'zh-Hans');
  assert.equal(W.detectLang('in-ID'), 'id');
  assert.equal(W.detectLang('tl-PH'), 'fil');
  assert.equal(W.detectLang('ar-EG'), 'ar');
  assert.equal(W.detectLang('ru-RU'), 'en');
});

test('www/ references only files that exist (case-sensitive)', () => {
  const refs = new Set();
  const html = text('www/index.html');
  for (const m of html.matchAll(/(?:src|href)="([^"#?:]+)"/g)) refs.add(m[1]);
  const scan = (dir) => {
    for (const rel of walkFiles(path.join(ROOT, 'www', dir))) {
      const css = text(`www/${dir}/${rel}`);
      for (const m of css.matchAll(/url\(["']?([^"')?#]+)["']?\)/g)) {
        if (m[1].startsWith('data:')) continue;
        refs.add(path.posix.normalize(path.posix.join(dir, m[1])));
      }
    }
  };
  scan('css');
  for (const ref of refs) {
    if (ref.startsWith('mailto:') || ref === 'favicon.ico') continue;
    assert.ok(exists(`www/${ref}`), `index/css references missing file: ${ref}`);
  }
});

// ------------------------------------------------------ package / Capacitor

test('package.json pins Capacitor 7.6.11 and the iOS scripts', () => {
  assert.equal(PKG.dependencies['@capacitor/core'], '7.6.11');
  assert.equal(PKG.dependencies['@capacitor/ios'], '7.6.11');
  assert.equal(PKG.devDependencies['@capacitor/cli'], '7.6.11');
  assert.match(PKG.dependencies['@capacitor/core'], /^7\./);
  assert.ok(PKG.devDependencies.yaml, 'yaml parser for the workflow test');
  assert.equal(PKG.scripts.test, 'node --test tests/*.test.mjs');
  assert.match(PKG.scripts['ios:sync'], /capacitor sync ios/);
  assert.ok(PKG.scripts['ios:sync'].includes('tools/cap-shim.cjs'));
  const lock = JSON.parse(text('package-lock.json'));
  assert.equal(lock.packages[''].dependencies['@capacitor/core'], '7.6.11');
  assert.equal(lock.packages[''].devDependencies['@capacitor/cli'], '7.6.11');
  assert.ok(lock.packages['node_modules/@capacitor/ios'], 'package-lock resolves @capacitor/ios');
});

test('capacitor.config.json uses the あは identity', () => {
  assert.equal(CAP.appId, 'jp.tmaks.aha');
  assert.equal(CAP.appName, 'あは');
  assert.equal(CAP.webDir, 'www');
  assert.equal(CAP.ios.backgroundColor, '#ffd9e8');
  assert.equal(CAP.ios.contentInset, 'never');
});

test('CapApp-SPM package points at capacitor-swift-pm 7.6.11', () => {
  const pkg = text('ios/App/CapApp-SPM/Package.swift');
  assert.match(pkg, /capacitor-swift-pm\.git", exact: "7\.6\.11"/);
  assert.match(pkg, /name: "CapApp-SPM"/);
  assert.equal(text('ios/App/CapApp-SPM/Sources/CapApp-SPM/CapApp-SPM.swift').trim(), 'public let isCapacitorApp = true');
  assert.equal(exists('ios/App/Podfile'), false, 'SPM project must not carry a Podfile');
});

// ------------------------------------------------------------ Xcode project

test('project.pbxproj carries the あは identity and version 1.0 (110)', () => {
  assert.equal((PBXPROJ.match(/PRODUCT_BUNDLE_IDENTIFIER = jp\.tmaks\.aha;/g) || []).length, 2);
  assert.equal((PBXPROJ.match(/MARKETING_VERSION = 1\.0;/g) || []).length, 2);
  assert.equal((PBXPROJ.match(/CURRENT_PROJECT_VERSION = 110;/g) || []).length, 2);
  assert.doesNotMatch(PBXPROJ, /MARKETING_VERSION = 1\.0\.0;/);
  assert.equal((PBXPROJ.match(/IPHONEOS_DEPLOYMENT_TARGET = 15\.0;/g) || []).length, 4);
  assert.match(PBXPROJ, /PRODUCT_NAME = "\$\(TARGET_NAME\)";/);
  assert.match(PBXPROJ, /ASSETCATALOG_COMPILER_APPICON_NAME = AppIcon;/);
  assert.match(PBXPROJ, /XCLocalSwiftPackageReference "CapApp-SPM"/);
  assert.match(PBXPROJ, /relativePath = "CapApp-SPM";/);
  assert.match(PBXPROJ, /developmentRegion = ja;/);
});

test('the workflow version-read logic returns 1.0 and 110 from project.pbxproj', () => {
  const pbx = read('ios/App/App.xcodeproj/project.pbxproj').toString('utf8');
  const mv = pbx.match(/^(.*)$/m);
  assert.ok(mv);
  const marketingMatch = pbx.split('\n').find((l) => /MARKETING_VERSION = [0-9.]+;/.test(l));
  const buildMatch = pbx.split('\n').find((l) => /CURRENT_PROJECT_VERSION = [0-9]+;/.test(l));
  const marketing = marketingMatch.match(/MARKETING_VERSION = ([0-9.]+);/)[1];
  const build = buildMatch.match(/CURRENT_PROJECT_VERSION = ([0-9]+);/)[1];
  assert.equal(marketing, '1.0');
  assert.equal(build, '110');
  assert.ok(WORKFLOW.includes(`'MARKETING_VERSION = [0-9.]+;'`));
  assert.ok(WORKFLOW.includes(`'CURRENT_PROJECT_VERSION = [0-9]+;'`));
});

test('PrivacyInfo.xcprivacy is a project resource and states no data collection', () => {
  assert.equal((PBXPROJ.match(/PrivacyInfo\.xcprivacy/g) || []).length >= 3, true);
  assert.match(PBXPROJ, /PrivacyInfo\.xcprivacy in Resources/);
  const block = PBXPROJ.match(/\/\* Begin PBXResourcesBuildPhase section \*\/[\s\S]*?\/\* End PBXResourcesBuildPhase section \*\//)[0];
  assert.match(block, /A1A000000000000000000002 \/\* PrivacyInfo\.xcprivacy in Resources \*\//);
  assert.ok(exists('ios/App/App/PrivacyInfo.xcprivacy'));
  assert.match(PRIVACY, /<key>NSPrivacyTracking<\/key>\s*<false\/>/);
  assert.match(PRIVACY, /<key>NSPrivacyTrackingDomains<\/key>\s*<array\/>/);
  assert.match(PRIVACY, /<key>NSPrivacyCollectedDataTypes<\/key>\s*<array\/>/);
  assert.match(PRIVACY, /NSPrivacyAccessedAPICategoryUserDefaults[\s\S]*CA92\.1/);
  assert.match(PRIVACY, /NSPrivacyAccessedAPICategorySystemBootTime[\s\S]*C617\.1/);
  assert.doesNotMatch(PRIVACY, /<key>NSPrivacyCollectedDataTypes<\/key>\s*<array>\s*<dict>/);
});

test('shared App scheme drives the App target used by the workflow', () => {
  const scheme = text('ios/App/App.xcodeproj/xcshareddata/xcschemes/App.xcscheme');
  assert.match(scheme, /BlueprintIdentifier = "504EC3031FED79650016851F"/);
  assert.match(scheme, /BuildableName = "App\.app"/);
  assert.match(scheme, /ReferencedContainer = "container:App\.xcodeproj"/);
  assert.match(PBXPROJ, /504EC3031FED79650016851F \/\* App \*\/ = \{\s*isa = PBXNativeTarget;/);
  assert.ok(exists('ios/App/App/AppDelegate.swift'));
  assert.ok(exists('ios/App/App/Base.lproj/Main.storyboard'));
  assert.ok(exists('ios/App/App/Base.lproj/LaunchScreen.storyboard'));
});

// ---------------------------------------------------------------- Info.plist

test('Info.plist names the app あは and derives both versions from the project', () => {
  assert.match(INFO, /<key>CFBundleDisplayName<\/key>\s*<string>あは<\/string>/);
  assert.match(INFO, /<key>CFBundleShortVersionString<\/key>\s*<string>\$\(MARKETING_VERSION\)<\/string>/);
  assert.match(INFO, /<key>CFBundleVersion<\/key>\s*<string>\$\(CURRENT_PROJECT_VERSION\)<\/string>/);
  assert.match(INFO, /<key>CFBundleIdentifier<\/key>\s*<string>\$\(PRODUCT_BUNDLE_IDENTIFIER\)<\/string>/);
  assert.match(INFO, /<key>CFBundleDevelopmentRegion<\/key>\s*<string>ja<\/string>/);
  assert.match(INFO, /<key>ITSAppUsesNonExemptEncryption<\/key>\s*<false\/>/);
  assert.match(INFO, /<key>UIRequiredDeviceCapabilities<\/key>\s*<array>\s*<string>arm64<\/string>\s*<\/array>/);
  assert.doesNotMatch(INFO, /armv7/);
  assert.match(INFO, /<string>UIInterfaceOrientationLandscapeLeft<\/string>/);
});

test('Info.plist explains camera, photo library and microphone in Japanese and English', () => {
  const keys = {
    NSCameraUsageDescription: /カメラ/,
    NSPhotoLibraryUsageDescription: /写真/,
    NSPhotoLibraryAddUsageDescription: /保存/,
    NSMicrophoneUsageDescription: /マイク/,
  };
  for (const [key, ja] of Object.entries(keys)) {
    const m = INFO.match(new RegExp(`<key>${key}</key>\\s*<string>([^<]+)</string>`));
    assert.ok(m, `${key} is missing`);
    const value = m[1];
    assert.match(value, ja, `${key}: Japanese text`);
    assert.match(value, / \/ [A-Z]/, `${key}: English text after " / "`);
    assert.match(value, /[A-Za-z]{4,}/, `${key}: English words`);
    assert.ok(value.length <= 200, `${key}: keep the purpose short`);
  }
});

// -------------------------------------------------------------------- icons

test('AppIcon is the selected 03-text-hiragana-aha-pink icon as 1024×1024 RGB without alpha', () => {
  const icon = pngHeader('ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png');
  assert.equal(icon.width, 1024);
  assert.equal(icon.height, 1024);
  assert.equal(icon.depth, 8);
  assert.equal(icon.colorType, 2, 'colour type 2 = truecolour RGB (no alpha channel)');
  assert.equal(hasPngChunk(icon.data, 'tRNS'), false, 'no tRNS transparency chunk');
  assert.equal(sha256(icon.data), sha256(read('assets/icon-1024.png')));
  const source = path.resolve(ROOT, '../../downloads/aha-icons/03-text-hiragana-aha-pink.png');
  if (fs.existsSync(source)) {
    assert.equal(sha256(icon.data), sha256(fs.readFileSync(source)), 'matches the chosen source icon');
  }
  const contents = JSON.parse(text('ios/App/App/Assets.xcassets/AppIcon.appiconset/Contents.json'));
  assert.equal(contents.images.length, 1);
  assert.equal(contents.images[0].filename, 'AppIcon-512@2x.png');
  assert.equal(contents.images[0].size, '1024x1024');
  assert.equal(contents.images[0].idiom, 'universal');
});

test('Splash images exist as 2732×2732 RGB PNGs', () => {
  for (const name of ['splash-2732x2732.png', 'splash-2732x2732-1.png', 'splash-2732x2732-2.png']) {
    const p = `ios/App/App/Assets.xcassets/Splash.imageset/${name}`;
    const img = pngHeader(p);
    assert.equal(img.width, 2732, p);
    assert.equal(img.height, 2732, p);
    assert.equal(img.colorType, 2, `${p}: RGB`);
    assert.equal(hasPngChunk(img.data, 'tRNS'), false, `${p}: no tRNS`);
  }
  const contents = JSON.parse(text('ios/App/App/Assets.xcassets/Splash.imageset/Contents.json'));
  assert.equal(contents.images.length, 3);
});

// ----------------------------------------------------------------- workflow

test('docs/ios-testflight.yml and the .github/workflows copy are identical', () => {
  // Prefer the active workflow; fall back to the legacy name only when it is a regular file
  // (a directory left behind at that path must never cause EISDIR).
  const candidates = ['.github/workflows/aha-testflight.yml', '.github/workflows/ios-testflight.yml'];
  const repoWorkflow = candidates.find((rel) => {
    try {
      return fs.statSync(path.join(ROOT, rel)).isFile();
    } catch {
      return false;
    }
  });
  assert.ok(repoWorkflow, `no workflow file found in: ${candidates.join(', ')}`);
  assert.equal(sha256(read('docs/ios-testflight.yml')), sha256(read(repoWorkflow)));
  assert.equal(WORKFLOW.includes('\t'), false, 'YAML must not contain tab indentation');
});

test('workflow parses as YAML and is manual-only', () => {
  const doc = YAML.parse(WORKFLOW);
  assert.equal(typeof doc.on, 'object');
  assert.deepEqual(Object.keys(doc.on), ['workflow_dispatch']);
  assert.equal('push' in doc.on, false);
  assert.equal(doc.permissions.contents, 'read');
  assert.equal(doc.concurrency.group, 'ios-testflight-aha');
  assert.equal(doc.jobs.archive['runs-on'], 'macos-26');
  assert.equal(doc.jobs.archive.env.PROJECT, 'ios/App/App.xcodeproj');
  assert.equal(doc.jobs.archive.env.SCHEME, 'App');
  assert.equal(doc.jobs.archive.env.PBXPROJ, 'ios/App/App.xcodeproj/project.pbxproj');
  assert.equal(doc.jobs.archive.env.DEFAULT_BUNDLE_ID, 'jp.tmaks.aha');
  assert.equal(doc.jobs.archive.env.APP_NAME, 'あは');
});

test('workflow defaults avoid the past signing and upload traps', () => {
  const doc = YAML.parse(WORKFLOW);
  const inputs = doc.on.workflow_dispatch.inputs;
  assert.deepEqual(inputs.signing.options, ['manual', 'automatic', 'none']);
  assert.equal(inputs.signing.default, 'manual', 'development-certificate limit → manual by default');
  assert.deepEqual(inputs.upload.options, ['yes', 'no']);
  assert.equal(inputs.upload.default, 'yes', 'a normal run delivers to TestFlight without extra toggles');
  assert.equal('upload_to_testflight' in inputs, false, 'old boolean input is gone');
  for (const k of ['bundle_id', 'marketing_version', 'build_number']) {
    assert.equal(inputs[k].required, false, `${k} is optional (empty = pbxproj value)`);
  }
  const steps = doc.jobs.archive.steps.map((s) => [s.name || '', s.uses || '', s.run || ''].join(' ')).join('\n');
  assert.match(steps, /npm ci/);
  assert.match(steps, /npm test/);
  assert.match(steps, /Capacitor sync/);
  assert.match(steps, /Resolve version and bundle ID/);
});

test('workflow reads version from pbxproj instead of hard-coding 1.0.0', () => {
  assert.doesNotMatch(WORKFLOW, /1\.0\.0/);
  assert.doesNotMatch(WORKFLOW, /agvtool new-marketing-version/);
  assert.doesNotMatch(WORKFLOW, /agvtool new-version/);
  const doc = YAML.parse(WORKFLOW);
  const resolve = doc.jobs.archive.steps.find((s) => (s.name || '').startsWith('Resolve version'));
  assert.ok(resolve);
  assert.ok(resolve.run.includes(`grep -m1 -E 'MARKETING_VERSION = [0-9.]+;' "$PBXPROJ"`));
  assert.ok(resolve.run.includes(`grep -m1 -E 'CURRENT_PROJECT_VERSION = [0-9]+;' "$PBXPROJ"`));
  const archive = doc.jobs.archive.steps.find((s) => s.name === 'Archive');
  assert.ok(archive.run.includes('MARKETING_VERSION="$MARKETING_VERSION"'));
  assert.ok(archive.run.includes('CURRENT_PROJECT_VERSION="$BUILD_NUMBER"'));
  assert.ok(archive.run.includes('PRODUCT_BUNDLE_IDENTIFIER="$BUNDLE_ID"'));
  const verify = doc.jobs.archive.steps.find((s) => (s.name || '').startsWith('Verify the archive'));
  assert.ok(verify.run.includes(`test "$VER" = "$MARKETING_VERSION"`));
  assert.ok(verify.run.includes(`test "$BLD" = "$BUILD_NUMBER"`));
  assert.ok(verify.run.includes(`test "$DISP" = "$APP_NAME"`));
  assert.ok(verify.run.includes(`test "$ENC" = "false"`));
  const ipa = doc.jobs.archive.steps.find((s) => s.name === 'Check the IPA before uploading');
  assert.ok(ipa.run.includes(`test "$VER" = "$MARKETING_VERSION"`));
  assert.ok(ipa.run.includes(`test "$DISP" = "$APP_NAME"`));
});

test('workflow uses the same eight secret names as the other T-maks iOS repos', () => {
  const used = new Set([...WORKFLOW.matchAll(/secrets\.([A-Z0-9_]+)/g)].map((m) => m[1]));
  assert.deepEqual([...used].sort(), [...EXPECTED_SECRETS].sort());
  assert.match(WORKFLOW, /A3HP7J8LCK/);
  assert.match(WORKFLOW, /a88c4a38-fcf8-44b6-afe8-0719ff0a8b2b/);
  assert.match(WORKFLOW, /TGBNH8WJV6/);
});

test('workflow signs manually with the distribution certificate and checks the IPA before upload', () => {
  const doc = YAML.parse(WORKFLOW);
  const archive = doc.jobs.archive.steps.find((s) => s.name === 'Archive');
  assert.ok(archive.run.includes('CODE_SIGN_STYLE=Manual'));
  assert.ok(archive.run.includes('CODE_SIGN_IDENTITY="Apple Distribution"'));
  assert.ok(archive.run.includes('PROVISIONING_PROFILE_SPECIFIER="$IOS_PROVISIONING_PROFILE_NAME"'));
  assert.ok(archive.run.includes('OTHER_CODE_SIGN_FLAGS="${SIGNING_KEYCHAIN:+--keychain $SIGNING_KEYCHAIN}"'));
  assert.ok(archive.run.includes('-allowProvisioningUpdates'));
  const names = doc.jobs.archive.steps.map((s) => s.name);
  assert.ok(names.indexOf('Check the IPA before uploading') < names.indexOf('Upload to TestFlight (internal only)'));
  const upload = doc.jobs.archive.steps.find((s) => s.name === 'Upload to TestFlight (internal only)');
  assert.equal(upload.if, "inputs.upload == 'yes' && inputs.signing != 'none'");
  assert.ok(upload.run.includes('xcrun altool --upload-app --type ios'));
  assert.ok(upload.run.includes('--apiKey "$APP_STORE_CONNECT_KEY_ID"'));
  assert.ok(upload.run.includes('--apiIssuer "$APP_STORE_CONNECT_ISSUER_ID"'));
  const exportStep = doc.jobs.archive.steps.find((s) => s.name === 'Export options');
  assert.ok(exportStep.run.includes('<key>method</key><string>app-store-connect</string>'));
  assert.ok(exportStep.run.includes('<key>signingStyle</key><string>$STYLE</string>'));
  assert.ok(exportStep.run.includes('<key>$BUNDLE_ID</key><string>${{ secrets.IOS_PROVISIONING_PROFILE_NAME }}</string>'));
});

test('workflow verifies synced assets and the privacy manifest', () => {
  const doc = YAML.parse(WORKFLOW);
  const sync = doc.jobs.archive.steps.find((s) => s.name === 'Verify the synced web assets');
  assert.ok(sync.run.includes('ios/App/App/public/index.html'));
  assert.ok(sync.run.includes(`'"appId": "jp.tmaks.aha"'`));
  assert.ok(sync.run.includes(`'"7.6.11"'`));
  const verify = doc.jobs.archive.steps.find((s) => (s.name || '').startsWith('Verify the archive'));
  for (const key of [
    'NSCameraUsageDescription',
    'NSPhotoLibraryUsageDescription',
    'NSPhotoLibraryAddUsageDescription',
    'NSMicrophoneUsageDescription',
  ]) {
    assert.ok(verify.run.includes(key), `archive check should require ${key}`);
  }
  assert.ok(verify.run.includes('PrivacyInfo.xcprivacy'));
});

// ------------------------------------------------------------------ docs

test('SETUP_SAFARI.md and README.md exist and name the settled values', () => {
  for (const rel of ['SETUP_SAFARI.md', 'README.md']) {
    assert.ok(exists(rel), `missing ${rel}`);
  }
  const setup = text('SETUP_SAFARI.md');
  for (const needle of [
    'jp.tmaks.aha',
    'aha-game',
    'あは',
    'AHA - Aha Experience Maker',
    'APP_STORE_CONNECT_KEY_ID',
    'IOS_PROVISIONING_PROFILE_NAME',
    'ios-testflight.yml',
    'blob/main/docs/ios-testflight.yml',
  ]) {
    assert.ok(setup.includes(needle), `SETUP_SAFARI.md should mention ${needle}`);
  }
});

// ---------------------------------------------------------------- v1.0.2 features

test('v1.0.2 + v1.0.3 web bundle: PRO purchase/restore, direction hint, answer review, BGM v3, fixed difficulty counts, video kinds, clear bar, 2-way create', () => {
  const html = text('www/index.html');
  // new UI hooks shipped in www/
  for (const id of ['playHintDir', 'answerReview', 'cmpBefore', 'cmpAfter', 'btnCmpBox', 'clearActions', 'btnClearNew', 'btnClearSame', 'btnClearBack', 'btnPurposePlay', 'btnPurposeMake', 'makePane', 'createDiffChips', 'customSecRange', 'customSecRow']) {
    assert.ok(html.includes(`id="${id}"`), `index.html missing #${id}`);
  }
  assert.ok(!html.includes('id="btnReviewAgain"'), 'duplicated もう一回問題を見る button should be gone');
  assert.ok(!html.includes('id="btnPlayAgain"'), 'old duplicated もう一度 row button should be gone');
  assert.ok(!html.includes('src="js/pro.js"'), 'v1.0.7: PRO module is dormant (not loaded)');
  assert.ok(exists('www/js/pro.js'), 'www/js/pro.js missing (dormant future hook)');
  // PRO entitlement module: StoreKit product id + prices + restore/lock
  const pro = text('www/js/pro.js');
  assert.match(pro, /jp\.tmaks\.aha\.pro/);
  assert.match(pro, /AhaStoreKit/);
  assert.match(pro, /PRICE_LAUNCH\s*=\s*300/);
  assert.match(pro, /PRICE_REGULAR\s*=\s*500/);
  assert.match(pro, /Date\.UTC\(2027, 0, 31, 15, 0, 0\)/);
  assert.match(pro, /async purchase\(/);
  assert.match(pro, /async restore\(/);
  assert.match(pro, /lockLocal\(\)/);
  // direction hint computed from real coordinates + canvas not mirrored
  const analyze = text('www/js/analyze.js');
  assert.match(analyze, /function directionHint\(spots\)/);
  assert.match(analyze, /horizontal: target\.x < 0\.5 \? 'left' : 'right'/);
  assert.match(analyze, /vertical: target\.y < 0\.5 \? 'top' : 'bottom'/);
  // BGM v1.0.3: brighter, up-tempo (112 BPM / 268 ms eighth-note step) C-major pop with marimba-like plucks
  const audio = text('www/js/audio.js');
  assert.match(audio, /bpm:\s*112/);
  assert.match(audio, /intervalMs:\s*268/);
  assert.match(audio, /beatMs:\s*536/);
  assert.match(audio, /scale:\s*'major'/);
  assert.match(audio, /lowpassHz:\s*2600/);
  assert.match(audio, /bassNotes:\s*\[/);
  assert.match(audio, /padChords:\s*\[/);
  // difficulty profiles: fixed counts (easy 1 / normal 2 / hard 3) incl. future slots
  const app = text('www/js/app.js');
  assert.match(app, /const DIFFICULTY_PROFILES = \{/);
  for (const k of ['easy', 'normal', 'hard', 'very_hard', 'expert', 'master']) assert.ok(app.includes(`${k}:`), `difficulty profile ${k}`);
  assert.match(app, /minSpots:\s*1,\s*maxSpots:\s*1/);
  assert.match(app, /minSpots:\s*2,\s*maxSpots:\s*2/);
  assert.match(app, /minSpots:\s*3,\s*maxSpots:\s*3/);
  assert.match(app, /enabled:\s*false/);
  // v1.0.3 app logic: video gradual/sudden plans, new-puzzle-same-source, create 2-way purpose
  assert.match(app, /function videoPlanKinds\(diffKey, seed\)/);
  assert.match(app, /function analyzeVideoMotion\(/);
  assert.match(app, /function newPuzzleSameSource\(\)/);
  assert.match(app, /function createPlayRandom\(\)/);
  assert.match(app, /VIDEO_SAMPLES = \[/);
  assert.match(app, /assets\/videos\/video-beach\.mp4/);
  assert.match(app, /assets\/videos\/video-harbor\.mp4/);
  assert.match(app, /assets\/videos\/video-street\.mp4/);
  // shipped sample videos: real mp4 files (non-trivial size) + posters
  for (const rel of ['assets/videos/video-beach.mp4', 'assets/videos/video-harbor.mp4', 'assets/videos/video-street.mp4']) assert.ok(read(`www/${rel}`).length > 200000, `video ${rel} too small`);
  // CSS: comparison + direction hint + list-based PRO plan + v1.0.3 blocks
  const css = text('www/css/app.css');
  for (const sel of ['.hint-dir', '.answer-review', '.cmp-stage', '.plan-list', '.pro-status', '.clear-actions', '.purpose-btn', '.video-answer', '.va-row', 'white-space:pre-line']) assert.ok(css.includes(sel), `css missing ${sel}`);
  // all 20 dictionaries carry the 30 new keys
  const LANGS = ['ja', 'en', 'zh-Hans', 'zh-Hant', 'ko', 'es', 'fr', 'de', 'pt', 'it', 'th', 'vi', 'id', 'ms', 'ar', 'tr', 'nl', 'pl', 'hi', 'fil'];
  const sandbox = { window: {}, navigator: { language: 'ja' } };
  vm.createContext(sandbox);
  vm.runInContext(text('www/js/i18n.js'), sandbox);
  for (const code of LANGS) vm.runInContext(text(`www/js/i18n/${code}.js`), sandbox);
  const W = sandbox.window;
  const NEW_KEYS = [
    'play.hintDirLeft', 'play.hintDirRight', 'play.hintDirTop', 'play.hintDirBottom',
    'review.side', 'review.before', 'review.after', 'review.boxOn', 'review.boxOff', 'review.again',
    'pro.planFreeTitle', 'pro.planFree1', 'pro.planFree2', 'pro.planFree3', 'pro.planProTitle', 'pro.planPro1', 'pro.planPro2', 'pro.planPro3', 'pro.planPro4',
    'pro.buy', 'pro.buying', 'pro.restore', 'pro.restored', 'pro.restoreNone', 'pro.purchased', 'pro.purchaseFail', 'pro.statusPro', 'pro.statusFree', 'pro.lockLocal', 'pro.lockDone',
    // v1.0.3 keys
    'video.kindGradual', 'video.kindSudden', 'video.kindGradualDesc', 'video.kindSuddenDesc', 'video.answerTitle', 'video.sampleSub', 'video.ruleEasy', 'video.ruleNormal', 'video.ruleHard',
    'clearbar.new', 'clearbar.same', 'clearbar.back',
    'create.purposePlay', 'create.purposePlayDesc', 'create.purposeMake', 'create.purposeMakeDesc', 'create.purposeHint', 'create.ruleEasy', 'create.ruleNormal', 'create.ruleHard',
  ];
  for (const code of LANGS) {
    assert.deepEqual(Object.keys(W.I18N[code]).sort(), Object.keys(W.I18N.ja).sort(), `${code}: key parity`);
    for (const k of NEW_KEYS) assert.ok(String(W.I18N[code][k] ?? '').trim().length > 0, `${code}: empty ${k}`);
    // natural line breaks for PRO copy + purpose label in every language
    for (const k of ['pro.room', 'pro.plan', 'pro.planFree1', 'create.purposeMake']) assert.ok(String(W.I18N[code][k]).includes('\n'), `${code}.${k} missing natural line break`);
  }
  assert.equal(W.I18N.ja['video.kindGradual'], 'じわじわ変化');
  assert.equal(W.I18N.ja['video.kindSudden'], '急に変化');
  assert.equal(W.I18N.ja['clearbar.new'], '場所を変えてもう一問');
  assert.equal(W.I18N.ja['clearbar.same'], '同じ問題をもう一度');
  assert.equal(W.I18N.ja['clearbar.back'], '戻る');
  assert.ok(W.I18N.ja['create.purposePlay'].includes('自分で遊ぶ'));
  assert.ok(W.I18N.ja['create.purposeMake'].includes('出題用に作る'));
  assert.equal(W.I18N.ja['pro.room'], 'アハ対戦の主催ルーム\n（通信）');
  // trial-era wording is gone from ja/en PRO copy
  for (const code of ['ja', 'en', 'zh-Hans', 'ko']) {
    const d = W.I18N[code];
    for (const k of ['pro.note', 'promodal.lead', 'promodal.try']) assert.doesNotMatch(String(d[k]), /試作|おためし|prototype|Prototyp|prototipo|試用版|プロトタイプ/i, `${code}.${k} still has trial wording`);
  }
  assert.equal(W.I18N.ja['pro.soon'], '近日公開');
});

test('v1.0.7 web bundle: free photo app (no PRO / video in the UI), hidden video design hooks, upload change families, 20-language free wording', () => {
  const html = text('www/index.html');
  const app = text('www/js/app.js');
  const css = text('www/css/app.css');
  const subj = text('www/js/subjects.js');
  const obj = text('www/js/objects.js');
  // dormant feature flags + free full unlock
  assert.match(app, /const VIDEO_FEATURE_ENABLED = false;/);
  assert.match(app, /const PRO_UI_ENABLED = false;/);
  assert.match(app, /function requirePro\(leadKey, action\) \{\n[^\n]*\n\s+action\(\);/);
  assert.match(app, /const cap = 5;/);
  assert.doesNotMatch(app, /toJpegDataURL\([^)]*window\.Settings\.get\(\)\.pro/);
  assert.match(app, /function go\(name\) \{\n[^\n]*name = 'home';/);
  assert.match(app, /filter\(x => x\.kind !== 'video'\)/);
  // play layout v1.0.7 kept (portrait full-bleed + slim rail); v1.0.8 safe-area variables, bigger landscape tap targets, stacked hint/reveal
  assert.ok(css.includes('#scr-play .play-wrap{margin-inline:-.3rem}'));
  assert.ok(css.includes('grid-template-columns:minmax(0,1fr) minmax(124px,18.5vw)'));
  assert.ok(css.includes('--cvh:calc(100dvh - 54px - var(--sa-t) - var(--sa-b))'));
  // uploads: 10 change families incl. plant autumn + drink brew
  for (const op of ['swap', 'add', 'waist', 'flip', 'narrow', 'bend', 'knob', 'material', 'autumn', 'brew']) assert.ok(subj.includes(`'${op}'`), `subjects.js missing op ${op}`);
  assert.match(obj, /case 'brew':/);
  assert.match(obj, /case 'autumn':/);
  assert.match(obj, /if\(p\.def\.user\)a\*=match\(p\.def\.rgb,R,G,B\)/);
  assert.ok(exists('www/assets/samples/demo-video.webm'), 'CI compat file kept');
  // 20 languages: visible copy has no PRO / price / video-puzzle wording; hidden keys retained (311)
  const LANGS = ['ja', 'en', 'zh-Hans', 'zh-Hant', 'ko', 'es', 'fr', 'de', 'pt', 'it', 'th', 'vi', 'id', 'ms', 'ar', 'tr', 'nl', 'pl', 'hi', 'fil'];
  const sandbox = { window: {}, navigator: { language: 'ja' } };
  vm.createContext(sandbox);
  vm.runInContext(text('www/js/i18n.js'), sandbox);
  for (const code of LANGS) vm.runInContext(text(`www/js/i18n/${code}.js`), sandbox);
  const W = sandbox.window;
  const banned = /(?:^|[^a-zA-Z])PRO(?:[^a-zA-Z]|$)|¥|有料|課金|動画|影片|视频|วิดีโอ|वीडियो|فيديو|wideo|video/i;
  for (const code of LANGS) {
    const d = W.I18N[code];
    assert.equal(Object.keys(d).length, 322, `${code}: 322 keys (v1.0.8 315 + v1.0.9 play nav / change types / create detail keys)`);
    for (const k of ['howto.body', 'privacy.body', 'home.free', 'create.manualHint']) assert.doesNotMatch(String(d[k]), banned, `${code}.${k} still mentions PRO/price/video`);
    assert.ok(!/<h2>PRO<\/h2>/.test(d['howto.body']), `${code}: howto PRO section removed`);
    assert.ok(String(d['howto.body']).includes('<h2>'), `${code}: howto body`);
    assert.ok(String(d['privacy.body']).includes('<h2>'), `${code}: privacy body`);
  }
  assert.equal(W.I18N.ja['home.free'], '写真でつくる アハ体験');
  assert.ok(W.I18N.ja['create.manualHint'].includes('1〜5カ所'));
  assert.ok(W.I18N.ja['privacy.body'].includes('写真の扱い'));
  assert.ok(W.I18N.ja['howto.body'].includes('友達と送り合う'));
  assert.ok(W.I18N.ja['howto.body'].includes('t.maks.ts@gmail.com'));
});

test('v1.0.8 web bundle: opening「アハっ！」voice, safe-area layout, 5 difficulty levels, every built-in subject, broader uploads', () => {
  const html = text('www/index.html');
  const app = text('www/js/app.js');
  const css = text('www/css/app.css');
  const audio = text('www/js/audio.js');
  const obj = text('www/js/objects.js');
  const subj = text('www/js/subjects.js');
  // 1) opening voice: bundled Kokoro-82M mp3, played inside the opening tap, honours SE OFF
  assert.ok(exists('www/assets/audio/opening-aha.mp3'), 'opening voice mp3 is bundled');
  assert.ok(read('www/assets/audio/opening-aha.mp3').length > 1500, 'opening voice has real audio data');
  assert.ok(text('www/assets/audio/CREDITS.md').includes('VOICEVOX'));
  assert.ok(text('www/assets/audio/CREDITS.md').includes('九州そら'));
  assert.match(audio, /['"]opening-aha['"]:\s*'assets\/audio\/opening-aha\.mp3'/);
  assert.match(audio, /voice\(name, opts\)/);
  assert.match(app, /window\.Audio2\.voice\('opening-aha'\)/);
  assert.doesNotMatch(html, /https?:\/\/[^"']*opening-aha/, 'voice is local (offline-safe)');
  // 2) safe-area variables for every orientation/device + big landscape buttons + stacked nowrap hint/reveal
  for (const v of ['--sa-t:env(safe-area-inset-top, 0px)', '--sa-r:env(safe-area-inset-right, 0px)', '--sa-b:env(safe-area-inset-bottom, 0px)', '--sa-l:env(safe-area-inset-left, 0px)']) assert.ok(css.includes(v), `missing ${v}`);
  assert.match(css, /#topbar \.icon-btn\{width:2\.625rem;height:2\.625rem/);
  assert.ok(css.includes('#scr-play.active #playControlsDuring{flex-direction:column;gap:.3rem;margin-top:.3rem}'));
  assert.match(css, /#scr-play\.active #playControlsDuring \.btn\{[^}]*white-space:nowrap/);
  // 3) five live difficulty levels (1→5 spots), master stays disabled, subtlety rises
  for (const [k, n] of [['easy', 1], ['normal', 2], ['hard', 3], ['very_hard', 4], ['expert', 5]]) {
    const re = new RegExp(`${k}:\\s*\\{[^}]*enabled: true[^}]*minSpots: ${n}, maxSpots: ${n}[^}]*minCount: ${n}, maxCount: ${n}`);
    assert.match(app, re, `${k}: ${n} spots`);
  }
  assert.match(app, /master:\s*\{[^}]*enabled: false[^}]*minSpots: 6, maxSpots: 6/);
  assert.match(app, /function ruleKey\(diffKey\)/);
  // 4) every built-in subject has a recipe: new change families + expanded photo pools
  for (const op of ["'ginger'", "'tint'", "'erase'"]) assert.ok(obj.includes(`,${op})`) || obj.includes(`,${op},`), `objects op ${op}`);
  for (const id of ['catFlip', 'catGinger', 'ukulele', 'teapot', 'cupL', 'cupR', 'dish', 'shojiPaper', 'garden', 'bookGone1', 'cushion2', 'fusuma', 'potTint',
    'catCafeFlip', 'catCafeCool', 'palmPot', 'bushRight', 'bouquet2', 'cloudA', 'lagoon', 'cafePot',
    'parasolRed', 'island', 'cloudLeft', 'cloudNew', 'boatHull', 'rocks', 'hibiscus2', 'hibiscus3', 'bushLeft', 'lagoonBeach',
    'shirtWhite', 'womanTop', 'blackTee', 'womanTopR', 'awningRed', 'stripeAwning', 'roofLeft', 'roofRight', 'palmRight', 'plantsLeft', 'fruitStand', 'streetUmbrella', 'roofShisa',
    'lighthouse', 'smallBoat', 'boatLeft', 'bigBoat', 'midBoat', 'rightBoat', 'farBoat', 'palmHarbor', 'croton', 'houseRoof', 'houseRoof2', 'harborSky', 'extraHibiscus', 'harborSea']) {
    assert.ok(obj.includes(`define('${id}',`), `missing recipe ${id}`);
  }
  assert.match(obj, /n>5\)return null/);
  assert.match(obj, /areaTier/);
  // 5) uploads: 13 families incl. ginger / petal / fabric, larger real subjects, balanced choices
  assert.ok(subj.includes("'ginger','petal','fabric'"));
  assert.match(subj, /const dark=.*<86/);
  assert.match(subj, /const bloom=/);
  assert.match(subj, /const cloth=/);
  assert.match(subj, /W\*H\*\.24/);
  // 20 languages: new difficulty names and the 🌐 … (Language) language label
  const LANGS = ['ja', 'en', 'zh-Hans', 'zh-Hant', 'ko', 'es', 'fr', 'de', 'pt', 'it', 'th', 'vi', 'id', 'ms', 'ar', 'tr', 'nl', 'pl', 'hi', 'fil'];
  const sandbox = { window: {}, navigator: { language: 'ja' } };
  vm.createContext(sandbox);
  vm.runInContext(text('www/js/i18n.js'), sandbox);
  for (const code of LANGS) vm.runInContext(text(`www/js/i18n/${code}.js`), sandbox);
  const W = sandbox.window;
  for (const code of LANGS) {
    const d = W.I18N[code];
    for (const k of ['diff.veryHard', 'diff.expert', 'create.ruleVeryHard', 'create.ruleExpert']) assert.ok(String(d[k] || '').trim().length > 0, `${code}.${k}`);
    assert.ok(String(d['settings.language']).startsWith('🌐 '), `${code}: 🌐 language label`);
    if (code === 'en') assert.equal(d['settings.language'], '🌐 Language');
    else assert.ok(String(d['settings.language']).endsWith(' (Language)'), `${code}: (Language) suffix`);
    assert.ok(String(d['privacy.body']).includes('VOICEVOX'), `${code}: voice credit in privacy`);
  }
  assert.equal(W.I18N.ja['diff.veryHard'], '激ムズ');
  assert.equal(W.I18N.ja['diff.expert'], '達人');
  assert.equal(W.I18N.ja['create.ruleVeryHard'], '激ムズ：4カ所');
  assert.equal(W.I18N.ja['create.ruleExpert'], '達人：5カ所');
  assert.equal(W.I18N.ja['settings.language'], '🌐 言語 (Language)');
});

test('v1.0.9 web bundle: VOICEVOX voice + audio recovery, upload answer match, cat face/pose recipes, create detail + 10/20/30 s howto, play shortcuts', () => {
  const html = text('www/index.html');
  const app = text('www/js/app.js');
  const css = text('www/css/app.css');
  const audio = text('www/js/audio.js');
  const obj = text('www/js/objects.js');
  const subj = text('www/js/subjects.js');
  // 1) opening voice (VOICEVOX:九州そら) played through the AudioContext buffer + recovery from suspended / interrupted
  assert.match(audio, /'opening-aha':\s*'assets\/audio\/opening-aha\.mp3'/);
  assert.match(audio, /interrupted/);
  assert.match(audio, /visibilitychange/);
  assert.match(audio, /pageshow/);
  assert.match(audio, /createBufferSource/);
  assert.match(audio, /function resumeCtx\(\)/);
  assert.match(audio, /c\.state !== 'running'/);
  assert.ok(!text('www/assets/audio/CREDITS.md').includes('Kokoro-82M'), 'old Kokoro credit removed');
  // 2) play-screen shortcuts while running
  for (const id of ['btnPlayBackReady', 'btnPlayHome', 'btnPlaySettings', 'playNavDuring']) assert.ok(html.includes(id), `index.html missing ${id}`);
  assert.match(app, /\$\('#btnPlayBackReady'\)\.addEventListener\('click'/);
  assert.match(app, /\$\('#btnPlayHome'\)\.addEventListener\('click'/);
  assert.match(app, /\$\('#btnPlaySettings'\)\.addEventListener\('click'/);
  assert.ok(css.includes('.play-nav{display:grid;grid-template-columns:repeat(3,minmax(0,1fr))'));
  // 3) create detail: 8 change types, strength, brush, change time
  for (const t of ['hue', 'shape', 'add', 'vanish', 'grow', 'rotate', 'blur', 'bright']) assert.ok(html.includes(`data-type="${t}"`), `type chip ${t}`);
  for (const id of ['strengthRange', 'strengthVal', 'createDurChips', 'createDurRange', 'createDurVal', 'brushVal']) assert.ok(html.includes(id), `index.html missing ${id}`);
  assert.match(app, /function clampDur\(sec\)/);
  assert.match(app, /dur: clampDur\(ed\.dur\)/);
  assert.match(app, /id: 'strengthRange'\)|\$\('#strengthRange'\)\.addEventListener\('input'/);
  // 4) uploaded photos: sample-style recipes, visibility gate, erase family, legacy upgrader
  for (const op of ['erase', 'ginger', 'petal', 'fabric']) assert.ok(subj.includes(`'${op}'`), `subjects op ${op}`);
  assert.match(subj, /function visibility\(img,sp\)/);
  assert.match(subj, /function clearEnough\(v\)/);
  assert.match(subj, /result\._img=\{W,H,data\}/);
  assert.match(subj, /function upgrade\(img,sp,ar,d,seed\)/);
  assert.match(obj, /op==='tilt'/);
  assert.match(obj, /else if\(op==='move'\|\|op==='movel'/);
  // 5) cat face-direction / posture recipes (room + cafe)
  for (const id of ['catHeadTilt', 'catBodyTurn', 'catPawsBend', 'catCafeHeadTilt', 'catCafeTurn']) assert.ok(obj.includes(`define('${id}',`), `missing recipe ${id}`);
  // 6) 20 languages: howto 10/20/30 s, new keys, VOICEVOX credits
  const LANGS = ['ja', 'en', 'zh-Hans', 'zh-Hant', 'ko', 'es', 'fr', 'de', 'pt', 'it', 'th', 'vi', 'id', 'ms', 'ar', 'tr', 'nl', 'pl', 'hi', 'fil'];
  const sandbox = { window: {}, navigator: { language: 'ja' } };
  vm.createContext(sandbox);
  vm.runInContext(text('www/js/i18n.js'), sandbox);
  for (const c of LANGS) vm.runInContext(text(`www/js/i18n/${c}.js`), sandbox);
  const W = sandbox.window;
  for (const c of LANGS) {
    const b = String(W.I18N[c]['howto.body']);
    assert.ok(/10/.test(b) && /20/.test(b) && /30/.test(b), `${c}: howto explains 10/20/30 s`);
    for (const k of ['play.navStart', 'play.navHome', 'play.navSettings', 'type.shape', 'type.add', 'create.strength', 'create.time']) assert.ok(String(W.I18N[c][k] || '').trim().length > 0, `${c}: ${k}`);
    assert.ok(String(W.I18N[c]['privacy.body']).includes('VOICEVOX'), `${c}: voice credit`);
  }
  assert.ok(String(W.I18N.ja['howto.body']).includes('10秒・20秒・30秒'));
  assert.ok(String(W.I18N.ja['howto.body']).includes('色・形・出現'));
  assert.equal(W.I18N.ja['type.shape'], '形');
  assert.equal(W.I18N.ja['type.add'], '出現');
});

test('v1.0.10 web bundle: HTMLAudio opening voice + context rebuild + iOS AVAudioSession recovery, clear cloud/island/other-substance changes (move/grow/shrink/lighter/darker) with inverse pairs, upload ops', () => {
  const audio = text('www/js/audio.js');
  const obj = text('www/js/objects.js');
  const subj = text('www/js/subjects.js');
  const delegate = text('ios/App/App/AppDelegate.swift');
  // 1) opening voice: HTMLAudioElement started synchronously in the tap, decoded AudioBuffer only as fallback
  assert.match(audio, /function playVoiceHtml\(key, src, vol, onFail\)/);
  assert.match(audio, /const ok = playVoiceHtml\(key, src, vol, \(\) => \{ playVoiceBuffer\(key, src, vol\); \}\);/);
  assert.match(audio, /htmlPlays/);
  assert.match(audio, /bufferPlays/);
  // 2) recovery: retry → rebuild the AudioContext; native wake from AppDelegate
  assert.match(audio, /function rebuildCtx\(\)/);
  assert.match(audio, /function scheduleRecover\(\)/);
  assert.match(audio, /function nativeWake\(opts\)/);
  assert.match(audio, /nativeWakes/);
  assert.match(audio, /aha-native-active/);
  // 3) iOS native: AVAudioSession .ambient / .mixWithOthers reactivated on foreground, interruption end, media reset
  assert.match(delegate, /import AVFoundation/);
  assert.match(delegate, /setCategory\(\.ambient, mode: \.default, options: \[\.mixWithOthers\]\)/);
  assert.match(delegate, /setActive\(true\)/);
  assert.match(delegate, /didBecomeActiveNotification/);
  assert.match(delegate, /interruptionNotification/);
  assert.match(delegate, /mediaServicesWereResetNotification/);
  assert.match(delegate, /CAPBridgeViewController/);
  assert.match(delegate, /Audio2\.nativeWake/);
  assert.match(delegate, /evaluateJavaScript/);
  // 4) clouds & island: clear one-glance changes; the old unclear cloud warps are gone
  for (const id of ['islandGone', 'islandGrow', 'islandShrink', 'islandMove', 'islandNew',
    'cloudGrow', 'cloudShrink', 'cloudMove', 'cloudMoveL', 'cloudA', 'cafeCloudGrow', 'cafeCloudShrink', 'cafeCloudMoveL',
    'streetCloudGone', 'streetCloudNew', 'streetCloudMove', 'streetCloudShrink']) {
    assert.ok(obj.includes(`define('${id}',`), `missing recipe ${id}`);
  }
  assert.match(obj, /define\('cloudA',\[733,27,80,35\],'erase'/);
  assert.match(obj, /define\('cloudLeft',\[536,48,128,70\],'erase'/);
  assert.doesNotMatch(obj, /define\('cloudA',\[[^\]]*\],'knob'\)/);
  assert.doesNotMatch(obj, /define\('cloudLeft',\[[^\]]*\],'waist'\)/);
  assert.match(obj, /define\('islandGone',\[446,230,160,58\],'erase'/);
  assert.match(obj, /define\('cloudNew',\[620,100,150,80\],'add'/);
  // 5) operators: move / grow / shrink (resample from a source rect) + lighter / darker (inverse colour pair)
  for (const op of ["'move'", "'grow'", "'shrink'", "'lighter'", "'darker'"]) assert.ok(obj.includes(op), `objects op ${op}`);
  assert.match(obj, /op==='move'\|\|op==='movel'\|\|op==='mover'\|\|op==='grow'\|\|op==='shrink'/);
  assert.match(obj, /case 'lighter': case 'darker'/);
  // 6) inverse pairs packed into the puzzle pools
  const pools = ['islandGrow', 'islandShrink', 'cloudMove', 'cloudMoveL', 'ballGrow', 'ballShrink', 'parasolLighter', 'parasolDarker',
    'teapotGrow', 'teapotShrink', 'ukuleleGrow', 'ukuleleShrink', 'juiceGrow', 'juiceShrink', 'bigBoatGrow', 'bigBoatShrink',
    'azaleaGrow', 'azaleaShrink', 'roofSwapA', 'roofSwapB'];
  for (const id of pools) assert.ok(obj.includes(`'${id}'`), `missing pool entry ${id}`);
  // 7) uploads: 20 families incl. movel / mover / grow / shrink / lighter / darker
  for (const op of ["'movel'", "'mover'", "'grow'", "'shrink'", "'lighter'", "'darker'"]) assert.ok(subj.includes(op), `subjects op ${op}`);
  assert.match(subj, /function zoomBox\(b,k\)/);
  assert.match(subj, /op==='movel'\|\|op==='mover'/);
});
