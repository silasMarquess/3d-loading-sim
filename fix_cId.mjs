import fs from 'fs';

let content = fs.readFileSync('components/workspace/CarregamentoEditor.tsx', 'utf8');

content = content.replace(
  /const cId = p\.cliente\?\.id;/g,
  'const cId = p.cliente?.id as string;'
);

content = content.replace(
  /const cId = o\.cliente\?\.id;/g,
  'const cId = o.cliente?.id as string;'
);

content = content.replace(
  /if \(!cId\) return;/g,
  'if (!cId) return;'
);

fs.writeFileSync('components/workspace/CarregamentoEditor.tsx', content);
