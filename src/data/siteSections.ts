// Converte cada seção extraída do site atual (containers e widgets do Elementor) em conteúdo limpo:
// rótulo, título, texto, imagem, botões e itens. A página é montada com os componentes do Grupo a partir
// disso, sem copiar a geometria antiga (colunas, caixas dentro de caixas, botões soltos).
import type { Block, Box, Node } from './sitePages';

export interface Link { text: string; href: string }
export interface Item {
  /** Subtítulo do grupo dentro da seção (ex.: "Embriologistas da ENNE Lab") */
  group?: string;
  eyebrow?: string;
  title?: string;
  meta?: string[];
  html?: string;
  img?: string;
  href?: string;
  cta?: string;
  acc?: { title: string; html: string }[];
}
export type ItemKind = 'cards' | 'tiles' | 'steps' | 'people' | 'posts';
export interface Sec {
  id?: string;
  tone: 'light' | 'tint' | 'dark';
  bg?: string;
  eyebrow?: string;
  title?: string;
  /** Texto corrido da seção (parágrafos, listas e subtítulos, na ordem original) */
  html: string;
  imgs: string[];
  buttons: Link[];
  items: Item[];
  kind?: ItemKind;
  acc: { title: string; html: string; group?: string }[];
  stats: { prefix: string; value: string; suffix: string; title: string }[];
  reviews: { name: string; text: string }[];
  form?: Extract<Block, { t: 'form' }>;
  /** Mostrar todos os itens em grade (sem carrossel), como na página de equipe */
  full?: boolean;
  /** Itens são etapas em sequência (passo a passo) */
  timeline?: boolean;
  map?: string;
  video?: string;
  poster?: string;
  /** Fotos da clínica em mosaico */
  strip?: { src: string; label?: string }[];
  icons?: string[];
  logos?: Extract<Block, { t: 'logos' }>;
  /** Painel escuro, texto com frase em destaque e destaques curtos */
  purpose?: { panel: string; text: string; quote?: string; points: string[] };
  /** Formulário da RD Station usado no site original */
  rdForm?: { id: string; ua: string };
}

const isBox = (n: Node): n is Box => 'k' in n;
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const plain = (h = '') => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const listHtml = (b: Extract<Block, { t: 'list' }>) =>
  `<ul>${b.items.map((i) => `<li>${i.href ? `<a href="${i.href}">${esc(i.text)}</a>` : esc(i.text)}</li>`).join('')}</ul>`;
/** Botões com texto todo em maiúsculas no original ficam só com a inicial maiúscula */
const label = (t: string) => (t === t.toUpperCase() ? t.charAt(0) + t.slice(1).toLowerCase() : t).replace(/!$/, '');

const isPerson = (i: Item) =>
  /^(Dr|Dra)\.?\s/.test(i.title ?? '') || /\b(CR[A-Z]{1,4}|COREN)\b[\s-]*[\d-]/.test(`${i.title} ${(i.meta ?? []).join(' ')} ${plain(i.html)}`);

/** Blocos de um container, na ordem, atravessando as colunas */
const flat = (n: Node): Block[] => (isBox(n) ? n.kids.flatMap(flat) : n.t === 'carousel' ? n.slides.flatMap(flat) : [n]);
const heavy = (n: Node): boolean =>
  isBox(n) ? n.kids.some(heavy) : ['loop', 'carousel', 'form', 'reviews', 'map', 'tabs'].includes(n.t);
const hasHeading = (n: Node) => flat(n).some((b) => b.t === 'h' || (b.t === 'box' && !!b.title) || (b.t === 'list' && b.items.length <= 2));
const signature = (n: Node) => [...new Set(flat(n).map((b) => b.t))].sort().join(',');

/** Um container é uma lista de itens quando tem 2+ filhos parecidos, cada um com título */
const itemGroup = (b: Box): Box[] | null => {
  const kids = b.kids.filter(isBox);
  if (kids.length < 2 || kids.length !== b.kids.length) return null;
  if (kids.some(heavy) || !kids.every(hasHeading)) return null;
  const sigs = kids.map(signature);
  const top = Math.max(...sigs.map((s) => sigs.filter((x) => x === s).length));
  return top / kids.length >= 0.6 ? kids : null;
};

const itemFrom = (blocks: Block[], href?: string | null, img?: string | null): Item => {
  const it: Item = { meta: [] };
  const html: string[] = [];
  if (img) it.img = img;
  if (href) it.href = href;
  for (const b of blocks) {
    if (b.t === 'h') {
      if (b.eyebrow && !it.title) it.eyebrow = b.text;
      else if (!it.title) { it.title = b.text.replace(/\.\.\.$/, ''); if (b.href && !it.href) it.href = b.href; }
      // Categoria curta antes do título do post ("Dúvidas" + título): a categoria vira detalhe
      else if (it.title.length < 28 && b.text.length > it.title.length + 10 && !html.length) { it.meta!.unshift(it.title); it.title = b.text.replace(/\.\.\.$/, ''); }
      else html.push(`<p><strong>${esc(b.text)}</strong></p>`);
    } else if (b.t === 'text') {
      const p = plain(b.html);
      if (/^\d+\s*min$/.test(p)) it.meta!.push(`${p} de leitura`);
      else html.push(b.html);
    } else if (b.t === 'list') {
      // Cards de equipe: a primeira linha é o nome, as outras são CRM/especialidade
      if (!it.title && b.items.length === 1) { it.title = b.items[0].text; if (b.items[0].href && !it.href) it.href = b.items[0].href; }
      else if (b.items.length === 1) it.meta!.push(b.items[0].text);
      else html.push(listHtml(b));
    } else if (b.t === 'img') { if (!it.img) it.img = b.src; }
    else if (b.t === 'btn') { it.cta = label(b.text); if (!it.href) it.href = b.href; }
    else if (b.t === 'box') {
      if (b.img && !it.img) it.img = b.img;
      if (b.title) { if (!it.title) it.title = b.title; else html.push(`<p><strong>${esc(b.title)}</strong></p>`); }
      if (b.html) html.push(b.html);
      if (b.href && !it.href) it.href = b.href;
    } else if (b.t === 'acc') it.acc = b.items;
  }
  // "1_", "01." etc. viram o número do card
  // "1_", "01." etc.: a numeração do site antigo sai (revisão: cards sem número)
  if (it.eyebrow && /^\d+[_.]?$/.test(it.eyebrow.trim())) it.eyebrow = undefined;
  // Equipe: "Nome | CRM" e textos soltos viram registro e cargo em linhas próprias; formação em lista
  // Currículo em acordeão (IFE): a primeira linha "Cargo – CRM 123" sai do texto e fica sempre visível
  if (it.acc?.length) {
    const first = it.acc[0];
    const m = first.html.match(/^\s*<p><strong>([^<]*)<\/strong><\/p>/);
    if (m && /\b(CR[A-Z]{1,4}|COREN)\b/.test(m[1])) {
      const parts = m[1].split(/\s+[–—-]\s+/).map((x) => x.trim()).filter(Boolean);
      const reg = parts.filter((x) => /\b(CR[A-Z]{1,4}|COREN)\b/.test(x));
      const role = parts.filter((x) => !reg.includes(x));
      it.meta!.push(...reg, ...role);
      it.acc = [{ ...first, html: first.html.slice(m[0].length) }, ...it.acc.slice(1)];
    }
  }
  const person = /^(Dr|Dra)\.?\s/.test(it.title ?? '') || !!it.acc?.length || html.some((h) => /^<p><strong>(CR[A-Z]{1,4}|COREN)\b/.test(h));
  if (person) {
    if (it.title?.includes('|')) {
      const [name, ...rest] = it.title.split('|').map((x) => x.trim());
      it.title = name;
      it.meta!.push(...rest.filter(Boolean));
    }
    const out: string[] = [];
    const course = /^(Graduação|Gradua|Mestrado|Doutorado|MBA|Especializa|Pós|Residência|Formação)/i;
    for (const h of html) {
      const reg = h.match(/^<p><strong>((?:CR[A-Z]{1,4}|COREN)\b[^<]*)<\/strong><\/p>$/);
      if (reg) { it.meta!.push(reg[1].trim()); continue; }
      const role = h.match(/^<p><strong>([^<]{1,60})<\/strong><\/p>$/);
      if (role && !out.length) { if (!it.meta!.includes(role[1].trim())) it.meta!.push(role[1].trim()); continue; }
      if (/</.test(h)) { out.push(h); continue; }
      const t = h.trim();
      if (!t) continue;
      if (course.test(t)) out.push(`<ul><li>${t}</li></ul>`);
      else if (t.length < 80 && !out.length) it.meta!.push(t);
      else out.push(`<p>${t}</p>`);
    }
    html.splice(0, html.length, ...out);
  }
  it.html = html.join('');
  return it;
};

export const toSection = (root: Box): Sec => {
  const s: Sec = {
    id: root.id ?? undefined, tone: root.tone === 'dark' ? 'dark' : root.tone === 'tint' ? 'tint' : 'light',
    bg: root.bg, icons: root.icons, html: '', imgs: [], buttons: [], items: [], acc: [], stats: [], reviews: [],
  };
  const html: string[] = [];
  const addItems = (items: Item[], kind?: ItemKind) => {
    // Subtítulo logo antes da lista vira o nome do grupo
    const last = html[html.length - 1];
    const m = last?.match(/^<h3>([\s\S]*)<\/h3>$/);
    if (m && items.length) { html.pop(); items.forEach((i) => (i.group = m[1].replace(/&amp;/g, '&'))); }
    s.items.push(...items);
    if (kind && !s.kind) s.kind = kind;
  };

  const visit = (n: Node) => {
    if (isBox(n)) {
      const group = itemGroup(n);
      if (group) return addItems(group.map((g) => itemFrom(flat(g))));
      return n.kids.forEach(visit);
    }
    switch (n.t) {
      case 'h':
        // Título que aparece depois de uma lista é o nome do próximo grupo, não o título da seção
        if (n.eyebrow && !s.title && !s.eyebrow && !s.items.length) s.eyebrow = n.text.replace(/\s*:\s*$/, '');
        else if (!s.title && !s.items.length) s.title = n.text.replace(/\s*:\s*$/, '');
        else html.push(`<h3>${esc(n.text.replace(/\s*:\s*$/, ''))}</h3>`);
        break;
      case 'text': html.push(n.html); break;
      case 'list': html.push(listHtml(n)); break;
      case 'img': s.imgs.push(n.src); break;
      case 'gallery': if (n.strip) s.strip = n.imgs.map((src, i) => ({ src, label: n.labels?.[i] })); else s.imgs.push(...n.imgs); break;
      case 'logos': s.logos = n; break;
      case 'btn': if (!s.buttons.some((b) => b.href === n.href)) s.buttons.push({ text: label(n.text), href: n.href }); break;
      case 'box': addItems([itemFrom([n])]); break;
      case 'counter': s.stats.push(n); break;
      case 'acc': {
        // Subtítulo logo antes do acordeão vira o nome do grupo ("Investigação feminina")
        const m = html[html.length - 1]?.match(/^<h3>([\s\S]*)<\/h3>$/);
        if (m) html.pop();
        s.acc.push(...n.items.map((a) => ({ ...a, group: m ? m[1].replace(/&amp;/g, '&') : undefined })));
        break;
      }
      case 'rdform': s.rdForm = { id: n.id, ua: n.ua }; break;
      case 'reviews': s.reviews.push(...n.items); break;
      case 'form': s.form = n; break;
      case 'map': s.map = n.src; break;
      case 'video': s.video = n.url; s.poster = n.poster; break;
      case 'loop': {
        const cards = n.cards.map((c) => itemFrom(c.blocks, c.href, c.img));
        const people = n.cards.some((c) => c.blocks.some((b) => b.t === 'list')) || cards.every((c) => isPerson(c));
        addItems(cards, people ? 'people' : 'posts');
        break;
      }
      case 'carousel': {
        const slides = n.slides.map((sl) => itemFrom(flat(sl)));
        addItems(slides);
        break;
      }
      case 'tabs': n.panes.forEach((p, i) => { if (n.titles[i]) html.push(`<h3>${esc(n.titles[i])}</h3>`); visit(p); }); break;
    }
  };
  if (root.layout === 'purpose') {
    const [panel, text, points] = root.kids.map(flat);
    const hs = panel.filter((b) => b.t === 'h');
    const body = (bl: Block[]) => bl.map((b) => (b.t === 'text' ? b.html : '')).join('');
    s.eyebrow = hs[0]?.text; s.title = hs[1]?.text; s.tone = 'light';
    s.purpose = { panel: body(panel), text: body(text), quote: text.find((b) => b.t === 'h')?.text, points: points.flatMap((b) => (b.t === 'h' ? [b.text] : [])) };
    return s;
  }
  visit(root);
  // Título curto (o nome da marca, ex.: "ENNE Lab") seguido de subtítulo: o nome vira rótulo e o subtítulo, o título
  if (s.title && /^(ENNE|Nilo Frantz|IFE|Instituto)/i.test(s.title) && s.title.length <= 24 && !s.eyebrow && /^<h3>/.test(html[0] ?? '')) {
    s.eyebrow = s.title;
    s.title = plain(html.shift()!);
  }
  // Subtítulos que ficaram sem conteúdo depois (ex.: "Redes Sociais" acima de ícones) saem
  while (/^<h3>/.test(html[html.length - 1] ?? '')) html.pop();
  s.html = html.join('');
  // Texto com 3+ subtítulos curtos em sequência (ex.: passo a passo "1 Consulta … 2 Estimulação …"):
  // vira uma lista de etapas; os números soltos e os "Passo N" do original saem (a numeração é do layout)
  if (!s.items.length) {
    const parts = s.html.split(/(?=<h3>)/);
    const chunks = parts.slice(1);
    if (chunks.length >= 3 && chunks.every((c) => plain(c).length < 600)) {
      const strip = (h: string) => h
        .replace(/<p>\s*(?:Passo\s*)?\d{1,2}\s*<\/p>/gi, '')
        .replace(/(^|>)\s*(?:Passo\s*)?\d{1,2}\s*(?=<|$)/gi, '$1')
        .trim();
      let head = strip(parts[0]);
      // Texto solto antes do título ("Passo a passo") é o rótulo; o <h2> é o título da seção
      const lead = head.match(/^([^<]{2,40})</)?.[1].trim();
      const h2 = head.match(/<h2>([\s\S]*?)<\/h2>/);
      if (!s.title) {
        // Sem título: o texto solto ("Passo a passo") é o rótulo e o <h2> é o título
        if (lead && !s.eyebrow) { s.eyebrow = lead; head = head.slice(head.indexOf('<')); }
        if (h2) { s.title = plain(h2[1]); head = head.replace(h2[0], ''); }
      } else {
        // Já tem título (ex.: "30 anos de experiência"): o <h2> interno vira subtítulo
        if (lead) head = head.slice(head.indexOf('<'));
        if (h2) head = head.replace(h2[0], '') + `<h3>${plain(h2[1])}</h3>`;
      }
      s.html = head.trim();
      s.items = chunks.map((c) => {
        const title = plain(c.match(/<h3>([\s\S]*?)<\/h3>/)?.[1] ?? '');
        const body = strip(c.replace(/<h3>[\s\S]*?<\/h3>/, ''));
        return { title, html: body, meta: [] };
      });
      s.timeline = true;
    }
  }

  if (s.items.length && !s.kind) {
    const withImg = s.items.filter((i) => i.img).length;
    const long = s.items.filter((i) => plain(i.html).length > 160).length;
    const people = s.items.filter((i) => isPerson(i) || /Médic|Psicólog|Nutricion|Enferm|Embriolog|Gerente|Recepcion/.test(`${(i.meta ?? []).join(' ')} ${i.eyebrow ?? ''}`) || !!i.acc).length;
    if (withImg && people >= s.items.length * 0.6 && s.items.every((i) => !long || plain(i.html).length < 400)) s.kind = 'people';
    else if (withImg === s.items.length && long >= s.items.length / 2) s.kind = 'steps';
    else if (withImg >= s.items.length / 2) s.kind = 'tiles';
    else s.kind = 'cards';
  }
  if (s.kind === 'posts' && s.items.filter(isPerson).length >= s.items.length * 0.6) s.kind = 'people';
  // Depoimentos montados como cards (nome + texto) viram o bloco de depoimentos
  if (s.kind === 'cards' && /depoiment|histórias/i.test(`${s.eyebrow} ${s.title}`) && s.items.every((i) => i.title && i.html)) {
    s.reviews.push(...s.items.map((i) => ({ name: i.title!, text: plain(i.html) })));
    s.items = []; s.kind = undefined;
  }
  return s;
};

const hasBody = (s: Sec) => s.items.length || s.acc.length || s.stats.length || s.reviews.length || s.form || s.map || s.video || s.rdForm || s.strip || s.logos || s.purpose;
const onlyButtons = (s: Sec) => !s.title && !s.eyebrow && !s.html && !s.imgs.length && !hasBody(s) && s.buttons.length;

/**
 * O Elementor costuma separar em seções o que é um bloco só (o título numa, os cards na seguinte).
 * Aqui eles voltam a ser uma seção: título + itens, e botões soltos entram na seção anterior.
 */
export const toSections = (roots: Box[]): Sec[] => {
  const out: Sec[] = [];
  for (const r of roots) {
    const s = toSection(r);
    const cur = out[out.length - 1];
    const empty = !s.title && !s.eyebrow && !s.html && !s.imgs.length && !hasBody(s) && !s.buttons.length;
    if (empty) continue;
    if (cur && out.length > 1 && onlyButtons(s)) { cur.buttons.push(...s.buttons); continue; }
    if (cur && out.length > 1 && !s.title && !s.eyebrow) {
      const titleOnly = !hasBody(cur) && !cur.imgs.length;
      const sameItems = cur.items.length && s.items.length && cur.kind === s.kind && !s.html;
      if ((titleOnly && hasBody(s)) || sameItems) {
        if (s.html) cur.html += s.html;
        cur.items.push(...s.items); cur.kind ??= s.kind; cur.timeline ||= s.timeline;
        cur.acc.push(...s.acc); cur.stats.push(...s.stats); cur.reviews.push(...s.reviews);
        cur.form ??= s.form; cur.rdForm ??= s.rdForm; cur.map ??= s.map; cur.video ??= s.video;
        cur.buttons.push(...s.buttons);
        continue;
      }
    }
    out.push(s);
  }
  // Seção que ficou só com o título (conteúdo vazio no site original) sai da página
  return out.filter((s, i) => i === 0 || s.html || s.imgs.length || s.buttons.length || hasBody(s));
};
