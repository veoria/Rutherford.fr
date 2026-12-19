// Run from the site root with npm run test:console-email.
import assert from 'node:assert/strict';
import { checkConsoleEmail } from '../dist/checks/console-email.js';

for (const address of [
  'test@gmail.com', ' Test+order@GMAIL.COM ', "o'connor@print.co.uk",
  'info@press.co', 'info@press.cm', 'hello@press.com.au', 'client@press.ma',
  'test@atelier-imprimé.fr', 'mail@例子.中国', 'mail@xn--fsqu00a.xn--fiqs8s',
  'mail@print.technology', 'contact@atelier.com.br',
]) {
  assert.deepEqual(checkConsoleEmail(address), { valid: true }, address);
}

for (const ending of ['coma', 'comx', 'comm', 'con', 'cmo', 'ocm', 'c0m']) {
  assert.deepEqual(checkConsoleEmail('Test+tag@gmail.' + ending), {
    valid: false, suggestion: 'Test+tag@gmail.com',
  });
}

for (const address of [
  '', 'no-at', 'a@', '@mail.fr', 'test@gmail', 'test@gmail.invalid', 'x@y@z.com',
  'x y@print.fr', 'x@mai l.fr', 'name@print.fr.', 'x@a..fr', 'x@-abc.fr', 'x@abc-.fr',
  'x@a_b.com', 'x@print.fr/foo', 'x@print.fr:443', 'x@print.fr?test.com',
  'x..y@mail.com', '.x@mail.com', 'x.@mail.com', 'x@' + 'a'.repeat(64) + '.com',
  'a'.repeat(65) + '@print.fr', 'x@' + 'a.'.repeat(99) + 'fr',
]) {
  assert.deepEqual(checkConsoleEmail(address), { valid: false }, address);
}
console.log('Console email checks passed.');
