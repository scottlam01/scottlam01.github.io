// Picks the next version number and gets the files ready for it. Run it with `npm run release`.
//
// The number comes from the commits since the last release:
//   feat                     0.2.0 becomes 0.3.0
//   fix, perf, refactor      0.2.0 becomes 0.2.1
//   a "!" before the colon   1.2.0 becomes 2.0.0 (0.2.0 becomes 0.3.0 until the first 1.0.0)
// Other commits, such as docs and chore, don't need a new version.
//
// To choose the number yourself: npm run release -- 1.0.0

import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const CHANGELOG = 'CHANGELOG.md';
const UNRELEASED = '## [Unreleased]';
const VERSION_PATTERN = /^\d+\.\d+\.\d+$/;
const BREAKING_PATTERN = /^\w+(\([^)]*\))?!:/;
const FEATURE_PATTERN = /^feat(\([^)]*\))?:/;
const SMALL_CHANGE_PATTERN = /^(fix|perf|refactor)(\([^)]*\))?:/;

const run = (command) => execSync(command, { encoding: 'utf8' }).trim();

function stop(message) {
  console.error(message);
  process.exit(1);
}

// The first line of every commit since the last "chore(release)" commit
function readNewCommits() {
  const lastRelease = run('git log -1 --format=%H --grep="^chore(release): v"');
  const range = lastRelease ? `${lastRelease}..HEAD` : 'HEAD';
  return run(`git log --format=%s ${range}`).split('\n').filter(Boolean);
}

function getNextVersion(current, commits) {
  const [major, minor, patch] = current.split('.').map(Number);
  const isBreaking = commits.some((commit) => BREAKING_PATTERN.test(commit));

  if (isBreaking && major > 0) {
    return `${major + 1}.0.0`;
  }
  if (isBreaking || commits.some((commit) => FEATURE_PATTERN.test(commit))) {
    return `${major}.${minor + 1}.0`;
  }
  if (commits.some((commit) => SMALL_CHANGE_PATTERN.test(commit))) {
    return `${major}.${minor}.${patch + 1}`;
  }
  return null;
}

// Moves the notes under "Unreleased" to a heading with the new number and today's date
function updateChangelog(version) {
  const changelog = readFileSync(CHANGELOG, 'utf8');
  const [before, after] = changelog.split(UNRELEASED);
  if (after === undefined) {
    stop(`${CHANGELOG} has no "${UNRELEASED}" heading.`);
  }

  const notes = after.split(/^## \[/m)[0].trim();
  if (!notes) {
    stop(`Write what changed under "${UNRELEASED}" in ${CHANGELOG} first.`);
  }

  // Swedish dates are written year-month-day, which is what the changelog uses
  const today = new Date().toLocaleDateString('sv-SE');
  const heading = `${UNRELEASED}\n\n## [${version}] - ${today}`;
  writeFileSync(CHANGELOG, `${before}${heading}${after}`);
}

const chosen = process.argv[2];
if (chosen && !VERSION_PATTERN.test(chosen)) {
  stop('Write the version as three numbers, such as 1.0.0.');
}

const { version: current } = JSON.parse(readFileSync('package.json', 'utf8'));
const next = chosen ?? getNextVersion(current, readNewCommits());
if (!next) {
  stop(`Nothing to release. The site stays on ${current}.`);
}

updateChangelog(next);
// Updates package.json and package-lock.json together
run(`npm version ${next} --no-git-tag-version`);

console.log(`${current} is now ${next}. Commit it as "chore(release): v${next}".`);
