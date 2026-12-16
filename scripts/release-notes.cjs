/* global module */
// A commit adds text to the release notes, under its line, with a "Release notes:" section in its message:
//
//   feat(layout): new modern layout
//
//   Release notes:
//   Give your charts the look of Home Assistant's own charts.
//
// The section runs to the end of the message, the next commit of a squash merge or a footer.

const MARKER = /^release notes:\s*$/i;
// The next commit in a squash merge's message, or a footer
const END = /^(\* \w+(\([^)]*\))?!?: |BREAKING[ -]CHANGE:|(close[sd]?|fix(e[sd])?|resolve[sd]?) #\d|co-authored-by:)/i;

// The text of the "Release notes:" section of a commit message, undefined without one
function releaseNote(message) {
  const lines = (message ?? '').split('\n');
  const start = lines.findIndex((line) => MARKER.test(line.trim()));
  if (start < 0) return undefined;
  const end = lines.findIndex((line, n) => n > start && END.test(line.trim()));
  const text = lines
    .slice(start + 1, end < 0 ? undefined : end)
    .join('\n')
    .trim();
  return text || undefined;
}

// The release notes generator's own template, with each commit's note under its line, indented to belong to it
const mainTemplate = `{{> header}}
{{#if noteGroups}}
{{#each noteGroups}}

### ⚠ {{title}}

{{#each notes}}
* {{#if commit.scope}}**{{commit.scope}}:** {{/if}}{{text}}
{{/each}}
{{/each}}
{{/if}}
{{#each commitGroups}}

{{#if title}}
### {{title}}

{{/if}}
{{#each commits}}
{{> commit root=@root}}
{{#if releaseNote}}

{{{releaseNote}}}

{{/if}}
{{/each}}
{{/each}}
{{> footer}}
`;

// Gives each commit its note, indented. The parser splits a message in a body and a footer, which starts at the first
// issue it closes: in a squash merge, the note of a later commit can be in the footer
function finalizeContext(context) {
  for (const group of context.commitGroups ?? []) {
    for (const commit of group.commits) {
      // The preset links every number to /issues/: the one a squash merge adds at the end of the title is the pull request
      commit.subject = commit.subject?.replace(/\/issues\/(\d+\)\))$/, '/pull/$1');
      const note = releaseNote([commit.body, commit.footer].filter(Boolean).join('\n\n'));
      if (note) commit.releaseNote = note.replace(/^(?=.)/gm, '  ');
    }
  }
  return context;
}

module.exports = { releaseNote, writerOpts: { mainTemplate, finalizeContext } };
