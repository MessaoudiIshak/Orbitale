// Représentation XML (S5, négociation de contenu) : un objet JSON devient un élément par champ.
//   toXml('event', { id: 'a1', price: { amount: 2500 } }) → <event><id>a1</id><price><amount>2500</amount></price></event>
// Une valeur null donne un élément vide (<description/>).

const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' };

// Échappe les caractères spéciaux du XML et retire les caractères de contrôle interdits en XML 1.0.
// eslint-disable-next-line no-control-regex
const escapeXml = (value) => String(value).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').replace(/[&<>"']/g, (c) => ENTITIES[c]);

function element(name, value) {
  if (value === null || value === undefined) return `<${name}/>`;
  if (typeof value === 'object') {
    return `<${name}>${Object.entries(value).map(([k, v]) => element(k, v)).join('')}</${name}>`;
  }
  return `<${name}>${escapeXml(value)}</${name}>`;
}

export const toXml = (root, obj) => `<?xml version="1.0" encoding="UTF-8"?>\n${element(root, obj)}`;
