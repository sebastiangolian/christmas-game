import { readdirSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

it('draws everything with materials that follow the bend of the world', () => {
  for (const file of readdirSync('src/render', { recursive: true, encoding: 'utf8' }).filter((name) => name.endsWith('.ts'))) {
    expect(readFileSync(`src/render/${file}`, 'utf8'), file).not.toMatch(/new THREE\.(MeshBasic|LineBasic|LineDashed|Sprite|Points|MeshLambert|MeshPhong|MeshToon)Material/);
  }
});
