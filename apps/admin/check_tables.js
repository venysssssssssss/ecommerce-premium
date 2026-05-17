const fs = require('fs');
const cp = require('child_process');

const files = cp.execSync("find apps/admin/src -name '*.tsx'").toString().trim().split('\n');
files.forEach(file => {
  const content = fs.readFileSync(file, 'utf8');
  if (content.includes('<table')) {
    const lines = content.split('\n');
    lines.forEach((line, i) => {
      if (line.includes('<table')) {
        const prevLine = lines[i-1] || '';
        if (!prevLine.includes('overflow-x-auto') && !line.includes('overflow-x-auto')) {
          console.log(file + ':' + (i+1) + ' missing overflow-x-auto');
        }
      }
    });
  }
});
