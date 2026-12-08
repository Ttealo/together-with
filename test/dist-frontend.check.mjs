// 빌드된 화면 번들 점검: 1.3.0에서 거부되는 crypto.randomUUID가 없는지, setup을 내보내는지, 모듈로 읽히는지.
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const fe = await readFile('dist/frontend.js', 'utf8');
const be = await readFile('dist/backend.js', 'utf8');
assert.ok(!/randomUUID/.test(fe), 'frontend에 crypto.randomUUID가 있음(1.3.0에서 거부)');
assert.ok(/export function setup\(/.test(fe), 'setup 없음');
assert.ok(/if \(typeof spindle !== 'undefined'\) start\(spindle\)/.test(be), 'backend 시작 줄 없음');
assert.ok(!/^import /m.test(fe) && !/^import /m.test(be), '남은 import 줄');
const m = await import(`data:text/javascript;base64,${Buffer.from(fe).toString('base64')}`);
assert.equal(typeof m.setup, 'function');
console.log(`dist 점검 통과 (frontend ${fe.length}자, backend ${be.length}자)`);
