const fs = require('fs');
const path = require('path');

const DIRECTORIES = ['app', 'components'];
const EXTENSIONS = ['.tsx', '.ts', '.jsx', '.js'];

const REPLACEMENTS = [
  { regex: /orange-50/g, replacement: 'primary/5' },
  { regex: /orange-100/g, replacement: 'primary/10' },
  { regex: /orange-200/g, replacement: 'primary/20' },
  { regex: /orange-300/g, replacement: 'primary/30' },
  { regex: /orange-400/g, replacement: 'primary/40' },
  { regex: /orange-500/g, replacement: 'primary/80' },
  { regex: /orange-600/g, replacement: 'primary' },
  { regex: /orange-700/g, replacement: 'primary/90' },
  { regex: /orange-800/g, replacement: 'primary/90' },
  { regex: /orange-900/g, replacement: 'primary/90' },
  // Also fix border-orange-xxx
];

function processDirectory(dir) {
  const files = fs.readdirSync(dir);

  for (const file of files) {
    const fullPath = path.join(dir, file);
    const stat = fs.statSync(fullPath);

    if (stat.isDirectory()) {
      processDirectory(fullPath);
    } else if (EXTENSIONS.includes(path.extname(fullPath))) {
      processFile(fullPath);
    }
  }
}

function processFile(filePath) {
  let content = fs.readFileSync(filePath, 'utf8');
  let changed = false;

  for (const r of REPLACEMENTS) {
    if (r.regex.test(content)) {
      content = content.replace(r.regex, r.replacement);
      changed = true;
    }
  }

  if (changed) {
    fs.writeFileSync(filePath, content, 'utf8');
    console.log(`Updated: ${filePath}`);
  }
}

for (const dir of DIRECTORIES) {
  const fullDir = path.join(__dirname, '..', dir);
  if (fs.existsSync(fullDir)) {
    processDirectory(fullDir);
  }
}

console.log("Done replacing theme colors.");
