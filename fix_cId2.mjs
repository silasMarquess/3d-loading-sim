import fs from 'fs';

let content = fs.readFileSync('components/workspace/CarregamentoEditor.tsx', 'utf8');

content = content.replace(
  /const cId = p\.cliente\?\.id as string;/g,
  'const cId = (p.cliente?.id as string);'
);

content = content.replace(
  /const cId = o\.cliente\?\.id as string;/g,
  'const cId = (o.cliente?.id as string);'
);

content = content.replace(
  /\[cId\]/g,
  '[cId as string]'
);

content = content.replace(
  /acc\[cId\]/g,
  'acc[cId as string]'
);

content = content.replace(
  /itemsMap\[cId\]/g,
  'itemsMap[cId as string]'
);

fs.writeFileSync('components/workspace/CarregamentoEditor.tsx', content);
