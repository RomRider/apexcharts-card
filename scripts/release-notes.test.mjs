import { describe, expect, it } from 'vitest';
import process from 'node:process';
import { generateNotes } from '@semantic-release/release-notes-generator';
import { releaseNote } from './release-notes.cjs';
import config from '../release.config.js';

describe('releaseNote', () => {
  it('is undefined without a "Release notes:" line', () => {
    expect(releaseNote('Some details for developers.')).toBeUndefined();
    expect(releaseNote(undefined)).toBeUndefined();
  });

  it('is the text under the "Release notes:" line, its paragraphs kept', () => {
    const body = 'Details for developers.\n\nRelease notes:\nFirst line\nsecond line.\n\nAnother paragraph.\n';
    expect(releaseNote(body)).toBe('First line\nsecond line.\n\nAnother paragraph.');
  });

  it('stops at the next commit of a squash merge', () => {
    const body = '* feat(a): one\n\nRelease notes:\nAbout one.\n\n* fix(b): two\n\nDetails of two.';
    expect(releaseNote(body)).toBe('About one.');
  });

  it('stops at a footer: BREAKING CHANGE, an issue it closes, a co-author', () => {
    expect(releaseNote('Release notes:\nAbout it.\n\nBREAKING CHANGE: the default changes')).toBe('About it.');
    expect(releaseNote('Release notes:\nAbout it.\nFixes #12')).toBe('About it.');
    expect(releaseNote('Release notes:\nAbout it.\n\nCo-authored-by: Someone <a@b.c>')).toBe('About it.');
  });

  it('is undefined when the section is empty', () => {
    expect(releaseNote('Release notes:\n\n* fix(b): two')).toBeUndefined();
  });
});

describe('release notes', () => {
  const notes = (messages) =>
    generateNotes(config.plugins.find((p) => p[0] === '@semantic-release/release-notes-generator')[1], {
      commits: messages.map((message, n) => ({ hash: `${n}abcdef0123456789`, message })),
      lastRelease: { gitTag: 'v2.5.1' },
      nextRelease: { version: '2.6.0', gitTag: 'v2.6.0' },
      options: { repositoryUrl: 'https://github.com/RomRider/apexcharts-card.git' },
      cwd: process.cwd(),
      logger: { log: () => {} },
    });

  it("shows a commit's release note under its line, and the other commits as before", async () => {
    const md = await notes([
      'feat(layout): new modern layout (#1227)\n\n* feat(layout): new modern layout\n\nRelease notes:\nGive your charts the look of Home Assistant.\n\nA tap hides a series.\n\n* feat(header): stats',
      'fix(brush): the brush stays inside the card (#1223)\n\nDetails for developers.',
    ]);
    expect(md).toContain(
      '* **layout:** new modern layout ([#1227](https://github.com/RomRider/apexcharts-card/pull/1227)) ([0abcdef](https://github.com/RomRider/apexcharts-card/commit/0abcdef0123456789))\n\n  Give your charts the look of Home Assistant.\n\n  A tap hides a series.\n',
    );
    expect(md).toContain(
      '* **brush:** the brush stays inside the card ([#1223](https://github.com/RomRider/apexcharts-card/pull/1223)) ([1abcdef](https://github.com/RomRider/apexcharts-card/commit/1abcdef0123456789))\n',
    );
    expect(md).not.toContain('Details for developers');
  });

  it('links the pull request at the end of a title to /pull/, and the issues to /issues/', async () => {
    const md = await notes(['fix(sync): no more freeze (#1241) (#1242)\n\nCloses #1240']);
    const url = 'https://github.com/RomRider/apexcharts-card';
    expect(md).toContain(`no more freeze ([#1241](${url}/issues/1241)) ([#1242](${url}/pull/1242)) (`);
    expect(md).toContain(`closes [#1240](${url}/issues/1240)`);
  });

  it('lists performance and chores, without the version commits of semantic-release', async () => {
    const md = await notes([
      'perf(cache): charts load sooner',
      'chore(deps): update a dependency',
      'chore(release): 3.1.0-dev.5 [skip ci]',
    ]);
    expect(md).toMatch(/### Performance\n\n\* \*\*cache:\*\* charts load sooner/);
    expect(md).toMatch(/### Chores\n\n\* \*\*deps:\*\* update a dependency/);
    expect(md).not.toContain('3.1.0-dev.5');
  });
});
