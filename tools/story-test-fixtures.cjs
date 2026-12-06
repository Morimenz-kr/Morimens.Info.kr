const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const hasReleaseSnapshot = fs.existsSync(path.join(__dirname, '../data/story/coverage.json'));

module.exports = function privateStoryTest(name, run) {
  return test(name, { skip: !hasReleaseSnapshot && 'Requires the private story release snapshot' }, run);
};
