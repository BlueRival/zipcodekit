// The program itself: what it prints, how it ends, and that it cleans up.

import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { afterEach, beforeEach, describe, it, vi } from 'vitest';

const { argv } = process;
const listeners = process.listeners('exit');

const folders = (): readonly string[] => readdirSync(tmpdir());

// Does what the program does when the process ends.
function end(): void {
  for (const listener of process.listeners('exit')) {
    if (!listeners.includes(listener)) {
      listener(0);
      process.removeListener('exit', listener);
    }
  }
}

beforeEach(() => {
  vi.resetModules();
});

afterEach(() => {
  end();
  process.argv = argv;
  process.exitCode = undefined;
  process.removeAllListeners('SIGINT');
  vi.restoreAllMocks();
});

// Starts the program with these words after its name.
async function start(...words: readonly string[]): Promise<void> {
  process.argv = ['node', 'zipcodekit', ...words];
  await import('../../src/main.ts');
}

describe('the program', () => {
  it('prints the version of the package', async () => {
    const log = vi.spyOn(console, 'log').mockReturnValue();
    await start('--version');
    const [[version] = []] = log.mock.calls;
    const manifest = readFileSync('package.json', 'utf8');
    assert.ok(manifest.includes(`"version": "${String(version)}"`));
    assert.equal(process.exitCode, undefined);
  });

  it('prints what is wrong, and ends with 1', async () => {
    const error = vi.spyOn(console, 'error').mockReturnValue();
    vi.stubEnv('ZIPCODEKIT_URL', 'mock://host');
    await start('load', '--to', 'nothing-has-this-name');
    assert.match(String(error.mock.calls[0]?.[0]), /is not installed/u);
    assert.equal(process.exitCode, 1);
  });

  it('removes its folder for downloads when it ends', async () => {
    vi.spyOn(console, 'log').mockReturnValue();
    const before = folders();
    await start('--version');
    const [made = ''] = folders().filter(
      name => name.startsWith('zipcodekit-main-') && !before.includes(name),
    );
    assert.notEqual(made, '');
    end();
    assert.ok(!folders().includes(made));
  });

  it('ends with 130 when it is interrupted', async () => {
    vi.spyOn(console, 'log').mockReturnValue();
    const exit = vi.spyOn(process, 'exit').mockImplementation(() => {
      throw new Error('ended');
    });
    await start('--version');
    assert.throws(() => process.emit('SIGINT'), /ended/u);
    assert.deepEqual(exit.mock.calls, [[130]]);
  });
});
