import fs from 'fs';

let content = fs.readFileSync('components/workspace/CarregamentoEditor.tsx', 'utf8');

// Fix unique.set(p.cliente.id)
content = content.replace(
  `    ordersList.forEach(p => {
      if (p.cliente?.lat && p.cliente?.lng) {
        unique.set(p.cliente.id, {
          id: p.cliente.id,
          nome: p.cliente.nome,
          lat: Number(p.cliente.lat),
          lng: Number(p.cliente.lng),
        });
      }
    });`,
  `    ordersList.forEach(p => {
      if (p.cliente?.id && p.cliente?.lat && p.cliente?.lng) {
        unique.set(p.cliente.id, {
          id: p.cliente.id,
          nome: p.cliente.nome || "",
          lat: Number(p.cliente.lat),
          lng: Number(p.cliente.lng),
        });
      }
    });`
);

// Fix selectedReadyOrders.forEach
content = content.replace(
  `    selectedReadyOrders.forEach(p => {
      if (p.cliente?.lat && p.cliente?.lng && !unique.has(p.cliente.id)) {
        unique.set(p.cliente.id, {
          id: p.cliente.id,
          nome: p.cliente.nome,
          lat: Number(p.cliente.lat),
          lng: Number(p.cliente.lng),
        });
      }
    });`,
  `    selectedReadyOrders.forEach(p => {
      if (p.cliente?.id && p.cliente?.lat && p.cliente?.lng && !unique.has(p.cliente.id)) {
        unique.set(p.cliente.id, {
          id: p.cliente.id,
          nome: p.cliente.nome || "",
          lat: Number(p.cliente.lat),
          lng: Number(p.cliente.lng),
        });
      }
    });`
);

// Fix itemsMap
content = content.replace(
  `      selectedReadyOrders.forEach(o => {
        const cId = o.cliente?.id;
        if (!cId) return;
        
        if (!itemsMap[cId]) itemsMap[cId] = [];
        o.itens.forEach(item => {
          if (item.produtoId && item.quantidade > 0) {
            const existing = itemsMap[cId].find(i => i.produtoId === item.produtoId);
            if (existing) {
              existing.quantidade += item.quantidade;
            } else {
              itemsMap[cId].push({ produtoId: item.produtoId, quantidade: item.quantidade });
            }
          }
        });
      });`,
  `      selectedReadyOrders.forEach(o => {
        const cId = o.cliente?.id;
        if (!cId) return;
        
        if (!itemsMap[cId]) itemsMap[cId] = [];
        o.itens.forEach(item => {
          if (item.produtoId && item.quantidade > 0) {
            const existing = itemsMap[cId].find((i: any) => i.produtoId === item.produtoId);
            if (existing) {
              existing.quantidade += item.quantidade;
            } else {
              itemsMap[cId].push({ produtoId: item.produtoId, quantidade: item.quantidade });
            }
          }
        });
      });`
);

// Find other itemsMap references
content = content.replace(
  `      const existing = itemsMap[cId].find(i => i.produtoId === item.produtoId);`,
  `      const existing = itemsMap[cId].find((i: any) => i.produtoId === item.produtoId);`
);

fs.writeFileSync('components/workspace/CarregamentoEditor.tsx', content);
