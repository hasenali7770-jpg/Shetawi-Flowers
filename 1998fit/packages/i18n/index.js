'use strict';
const strip = (m) => Object.fromEntries(Object.entries(m).filter(([k]) => !k.startsWith('@') && !k.startsWith('_')));
module.exports = {
  ar: strip(require('./messages/ar.json')),
  en: strip(require('./messages/en.json')),
  ckb: strip(require('./messages/ckb.json')),
};
