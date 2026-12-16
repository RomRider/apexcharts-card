/* eslint-disable no-template-curly-in-string */
const releaseNotes = require('./scripts/release-notes.cjs');

module.exports = {
  plugins: [
    [
      '@semantic-release/commit-analyzer',
      {
        preset: 'conventionalcommits',
      },
    ],
    [
      '@semantic-release/release-notes-generator',
      {
        preset: 'conventionalcommits',
        // A commit's "Release notes:" section, under its line: see scripts/release-notes.cjs
        writerOpts: releaseNotes.writerOpts,
        presetConfig: {
          types: [
            { type: 'feat', section: 'Features' },
            { type: 'fix', section: 'Bug Fixes' },
            { type: 'perf', section: 'Performance' },
            { type: 'doc', hidden: false, section: 'Documentation' },
            { type: 'docs', hidden: false, section: 'Documentation' },
            // The version commits of semantic-release: the first match wins, so before the other chores
            { type: 'chore', scope: 'release', hidden: true },
            { type: 'chore', section: 'Chores' },
          ],
        },
      },
    ],
    '@semantic-release/changelog',
    [
      '@semantic-release/npm',
      {
        npmPublish: false,
      },
    ],
    [
      '@semantic-release/exec',
      {
        prepareCmd: './scripts/update_readme.sh "${nextRelease.version}" "$GITHUB_REF"',
      },
    ],
    [
      '@semantic-release/git',
      {
        assets: ['CHANGELOG.md', 'README.md', 'docs/source/**/*.md', 'package.json', 'package-lock.json', 'npm-shrinkwrap.json'],
      },
    ],
    [
      '@semantic-release/github',
      {
        assets: 'dist/*.js',
      },
    ],
  ],
  preset: 'conventionalcommits',
  branches: [{ name: 'master' }, { name: 'dev', prerelease: true }],
};
