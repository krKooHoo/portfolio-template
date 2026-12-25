// 렌더러 버전 값 — index.html · project.html · doc.html의 assets/ 주소 뒤에 ?v=<값>을 붙입니다 (템플릿 유지관리용, 수강생 레포에서는 쓰지 않음).
//
//   node tools/asset-version.mjs <템플릿 폴더>            값을 새로 계산해 세 파일을 고침
//   node tools/asset-version.mjs <템플릿 폴더> --check    고치지 않고 맞는지만 봄(틀리면 1로 끝남)
//
// 왜: 배포 직후 방문자의 브라우저가 새 html과 예전 js를 섞어 써서 페이지가 멈추는 일이 있었습니다(개선 계획 1-14).
// 값: assets/ 안 모든 파일의 내용으로 만든 8자리. 파일이 하나라도 바뀌면 값이 바뀌고, 안 바뀌면 그대로입니다.
// 언제: assets/를 고친 커밋마다 마지막에 한 번. theme/은 수강생이 직접 고치는 파일이라 붙이지 않습니다.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';

const PAGES = ['index.html', 'project.html', 'doc.html'];
const args = process.argv.slice(2);
const check = args.includes('--check');
const root = resolve(args.find((a) => !a.startsWith('--')) || '.');

const files = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(join(dir, e.name)) : [join(dir, e.name)]));

function assetsHash() {
  const hash = createHash('sha256');
  const assets = join(root, 'assets');
  for (const [name, file] of files(assets).map((f) => [relative(assets, f).split(sep).join('/'), f]).sort(([a], [b]) => (a < b ? -1 : 1))) {
    // 줄 끝(CRLF/LF)은 PC마다 달라도 같은 값이 나오게 맞춤
    hash.update(`${name}\0`).update(readFileSync(file, 'latin1').replaceAll('\r\n', '\n'), 'latin1').update('\0');
  }
  return hash.digest('hex').slice(0, 8);
}

const version = assetsHash();
let wrong = 0;
for (const page of PAGES) {
  const file = join(root, page);
  const before = readFileSync(file, 'utf8');
  let count = 0;
  const after = before.replace(/((?:href|src)="assets\/[^"?#]+)(?:\?v=[^"#]*)?"/g, (m, url) => { count++; return `${url}?v=${version}"`; });
  if (!count) throw new Error(`${page}에서 assets/ 주소를 찾지 못했습니다`);
  const same = before === after;
  if (!same) { wrong++; if (!check) writeFileSync(file, after); }
  console.log(`${page}  주소 ${count}개  ${same ? '맞음' : check ? '다름' : '고침'}`);
}
console.log(`버전 값 ${version}`);
if (check && wrong) { console.error('node tools/asset-version.mjs <템플릿 폴더> 를 실행해 값을 맞추세요'); process.exit(1); }
