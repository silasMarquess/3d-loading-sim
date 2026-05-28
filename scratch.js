const { Item, Bin, Packer } = require('binpackingjs');
const packer = new Packer();
packer.addBin(new Bin('Truck', 220, 220, 500, 10000));
packer.addItem(new Item('Box1', 138, 30, 188, 25));
packer.addItem(new Item('Box2', 138, 30, 188, 25));
packer.pack();
console.log(packer.bins[0].items.map(i => ({ x: i.x, y: i.y, z: i.z, w: i.w, h: i.h, d: i.d })));
