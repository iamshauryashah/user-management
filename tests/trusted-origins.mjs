import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../src/auth.ts', import.meta.url), 'utf8');

test('Naval Battle is a trusted origin for Better Auth sign-in', () => {
  assert.match(source, /trustedOrigins:\s*\[[\s\S]*?"https:\/\/seas\.shauryaswebsites\.com"/);
});

test('Cross-subdomain sessions remain shared across Shaurya\'s Websites', () => {
  assert.match(source, /crossSubDomainCookies:/);
  assert.match(source, /domain:\s*"shauryaswebsites\.com"/);
});
