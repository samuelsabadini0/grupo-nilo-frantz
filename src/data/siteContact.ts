// Página de contato: título, texto, aviso e formulário do site atual, mais as unidades
// (endereço, horário, telefone, e-mail) lidas das próprias páginas do site.
import type { Block, Node, SiteData, SitePage } from './sitePages';
import { toSections } from './siteSections';

const flat = (n: Node): Block[] => ('k' in n ? n.kids.flatMap(flat) : n.t === 'carousel' ? n.slides.flatMap(flat) : [n]);
const plain = (h = '') => h.replace(/<br\s*\/?>|<\/p>/g, '\n').replace(/<[^>]+>/g, '').replace(/[ \t]+/g, ' ').trim();
const slug = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\(.*?\)/g, '').trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export interface Unit {
  name: string;
  address: string[];
  hours: string[];
  phones: string[];
  emails: string[];
  href?: string;
  img?: string;
}

export interface Contact {
  title: string;
  lead: string;
  notice?: string;
  form?: Extract<Block, { t: 'form' }>;
  unitsEyebrow?: string;
  unitsTitle?: string;
  units: Unit[];
}

/** Lê blocos "Nome / Endereço / Horário de Funcionamento / Contato" em sequência */
export const readUnits = (blocks: Block[], nameFrom?: string): Unit[] => {
  const units: Unit[] = [];
  let cur: Unit | null = null;
  let field: 'address' | 'hours' | 'contact' | null = null;
  const start = (name: string) => { cur = { name, address: [], hours: [], phones: [], emails: [] }; units.push(cur); field = null; };
  for (const b of blocks) {
    if (b.t === 'h' && b.lv <= 2 && !b.eyebrow) { start(b.text); continue; }
    if (b.t === 'list' && b.items.length === 1 && /^(endere|hor[áa]rio|contato|telefone|e-?mail)/i.test(b.items[0].text)) {
      if (!cur && nameFrom) start(nameFrom);
      const t = b.items[0].text.toLowerCase();
      field = t.startsWith('endere') ? 'address' : t.startsWith('hor') ? 'hours' : 'contact';
      continue;
    }
    if (!cur || !field) continue;
    const u = cur as Unit;
    if (b.t === 'text') {
      const lines = plain(b.html).split('\n').map((l) => l.trim()).filter(Boolean);
      if (field === 'address') u.address.push(...lines);
      else if (field === 'hours') u.hours.push(...lines);
      else lines.forEach((l) => (/@/.test(l) ? u.emails.push(l) : /\d{4}/.test(l) && u.phones.push(l)));
    } else if (b.t === 'list') {
      for (const i of b.items) {
        if (i.href?.startsWith('mailto:')) u.emails.push(i.href.slice(7));
        else if (/@/.test(i.text)) u.emails.push(i.text);
        else if (/\d{4}/.test(i.text)) u.phones.push(i.text);
      }
    }
  }
  return units.filter((u) => u.address.length || u.phones.length);
};

export const isContactPath = (path: string) => /\/contato\/$/.test(path);

export const toContact = (site: SiteData, page: SitePage): Contact => {
  const head = flat(page.sections[0]);
  const texts = head.filter((b): b is Extract<Block, { t: 'text' }> => b.t === 'text').map((b) => b.html);
  const c: Contact = {
    title: (head.find((b) => b.t === 'h') as Extract<Block, { t: 'h' }> | undefined)?.text ?? 'Contato',
    lead: texts.filter((t) => !/aviso/i.test(t)).join(''),
    notice: texts.find((t) => /aviso/i.test(t)),
    form: head.find((b) => b.t === 'form') as Contact['form'],
    units: [],
  };
  // Unidades na própria página de contato…
  const rest = page.sections.slice(1);
  const restBlocks = rest.flatMap(flat);
  const label = restBlocks.filter((b): b is Extract<Block, { t: 'h' }> => b.t === 'h' && b.lv <= 2).slice(0, 2);
  if (label.length === 2 && !/endere/i.test(label[1].text)) { c.unitsEyebrow = label[0].text; c.unitsTitle = label[1].text; }
  c.units = readUnits(restBlocks.filter((b) => !(b.t === 'h' && (b.text === c.unitsEyebrow || b.text === c.unitsTitle))));
  // …ou, se não houver, na página da clínica (ex.: ENNE Clinic)
  if (!c.units.length) {
    for (const pg of site.pages) {
      const bl = flat(pg.sections[0] ?? { k: 'box', dir: 'col', kids: [] });
      const name = (bl.find((b) => b.t === 'h' && b.lv === 1) as Extract<Block, { t: 'h' }> | undefined)?.text;
      const found = readUnits(bl.filter((b) => !(b.t === 'h' && b.lv === 1)), name);
      if (found.length) { c.units = found.slice(0, 1); c.units[0].href = pg.path; break; }
    }
  }
  // Foto e página de cada unidade
  const home = site.pages.find((pg) => pg.path === `/sites/${site.slug}/`);
  const tiles = home ? toSections(home.sections).flatMap((s) => s.items) : [];
  for (const u of c.units) {
    const key = slug(u.name.split('(')[0]);
    u.href ??= site.pages.find((pg) => pg.path.endsWith(`/${key}/`))?.path;
    u.img = tiles.find((t) => t.img && t.title && slug(t.title.split('(')[0]) === key)?.img;
  }
  return c;
};
