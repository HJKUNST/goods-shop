import assert from 'node:assert/strict';
import { test } from 'node:test';
import { toCsv } from './csv.ts';

test('BOM, 따옴표, 줄바꿈, 수식 첫 글자를 처리함', () => {
  assert.equal(toCsv([['a', 1], ['"x",y', null], ['=SUM(A1)', '-1'], ['@x', '+1'], ['l1\nl2', 'ok']]),
    '﻿a,1\r\n"""x"",y",\r\n\'=SUM(A1),\'-1\r\n\'@x,\'+1\r\n"l1\nl2",ok');
});
