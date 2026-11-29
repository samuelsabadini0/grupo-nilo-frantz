// Perfis da equipe (páginas /equipe/<nome>/) e listagem da equipe: conteúdo do site atual
// organizado para os modelos próprios de perfil e de equipe, no visual do Grupo.
import type { Block, Box, Node, SiteData, SitePage } from './sitePages';
import { toSections, type Item, type Sec } from './siteSections';

const flat = (n: Node): Block[] => ('k' in n ? n.kids.flatMap(flat) : n.t === 'carousel' ? n.slides.flatMap(flat) : [n]);
const plain = (h = '') => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const REG = /^(CR[A-Z]{1,4}|COREN|RQE)[\s-]/i;

export const isProfilePath = (path: string) => /\/equipe\/[^/]+\/$/.test(path) && !/\/clinica\/equipe\/$/.test(path);
export const isTeamPath = (path: string) => /\/(?:sites\/[^/]+\/equipe|clinica\/equipe)\/$/.test(path);

export interface Profile {
  name: string;
  photo?: string;
  roles: string[];
  regs: string[];
  intro: string;
  /** Blocos de texto com título (Resumo profissional, Experiência…) */
  blocks: { title: string; html: string }[];
  formation?: { title: string; html: string };
  faq?: { title: string; items: { title: string; html: string }[] };
  articles?: Sec;
  /** Outras seções que não se encaixam no perfil, mantidas na ordem */
  rest: Sec[];
  cta: { text: string; href: string };
}

/** Divide o texto de uma seção nos subtítulos (h3) que ele contém */
const split = (s: Sec) => {
  const parts = s.html.split(/(?=<h3>)/);
  const out: { title: string; html: string }[] = [];
  if (s.title || parts[0].trim()) out.push({ title: s.title ?? '', html: parts[0] });
  for (const p of parts.slice(1)) {
    const title = plain(p.match(/<h3>([\s\S]*?)<\/h3>/)?.[1]);
    out.push({ title, html: p.replace(/<h3>[\s\S]*?<\/h3>/, '').trim() });
  }
  return out;
};

export const toProfile = (site: SiteData, page: SitePage): Profile => {
  const head = flat(page.sections[0]);
  const hs = head.filter((b): b is Extract<Block, { t: 'h' }> => b.t === 'h');
  const lines = hs.slice(1).map((h) => h.text);
  const p: Profile = {
    name: hs[0]?.text ?? page.title,
    photo: (head.find((b) => b.t === 'img') as Extract<Block, { t: 'img' }> | undefined)?.src,
    roles: lines.filter((l) => !REG.test(l)),
    regs: lines.filter((l) => REG.test(l)),
    intro: head.filter((b) => b.t === 'text').map((b) => (b as Extract<Block, { t: 'text' }>).html).join(''),
    blocks: [],
    rest: [],
    cta: site.menu.cta ? { text: site.menu.cta.text, href: site.menu.cta.href } : { text: 'Agende sua consulta', href: '#contato' },
  };
  for (const s of toSections(page.sections.slice(1) as Box[]).slice(0)) {
    if (s.buttons[0] && /agend|consult/i.test(s.buttons[0].text)) p.cta = s.buttons[0];
    if (s.kind === 'posts' && s.items.length) { p.articles = s; continue; }
    for (const b of split(s)) {
      if (!plain(b.html)) continue;
      if (/forma[çc][ãa]o/i.test(b.title) && !p.formation) p.formation = b;
      else if (/perguntas/i.test(b.title)) continue;
      else p.blocks.push(b);
    }
    if (s.acc.length) {
      const t = s.html.match(/<h3>([^<]*perguntas[^<]*)<\/h3>/i)?.[1] ?? (/perguntas/i.test(s.title ?? '') ? s.title! : 'Perguntas frequentes');
      p.faq = { title: t, items: s.acc };
    }
    // Cards com título e texto (ex.: "Formação Acadêmica", "Experiência") entram no corpo do perfil
    if (s.items.length && s.kind === 'cards' && s.items.every((i) => i.title && plain(i.html))) {
      for (const i of s.items) {
        if (/forma[çc][ãa]o/i.test(i.title!) && !p.formation) p.formation = { title: i.title!, html: i.html! };
        else p.blocks.push({ title: i.title!, html: i.html! });
      }
    } else if (s.items.length && s.kind !== 'posts') p.rest.push({ ...s, html: '', title: s.title });
  }
  return p;
};

/** Pessoas da página de equipe do site (para "outros especialistas" e para a listagem) */
export const teamOf = (site: SiteData): Item[] => {
  const page = site.pages.find((pg) => isTeamPath(pg.path));
  if (!page) return [];
  return toSections(page.sections).flatMap((s) => (s.kind === 'people' ? s.items : []));
};
