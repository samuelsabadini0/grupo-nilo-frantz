// Sites institucionais das marcas no visual do Grupo.
// O conteúdo, as imagens e a estrutura (seções, colunas e blocos, na ordem original) foram extraídos
// das páginas atuais em nilofrantz.com.br, enne-clinic.nilofrantz.com.br, lab.ennemedicinareprodutiva.com.br
// e institutodefertilidade.com.br. Os JSON ficam em src/data/pages; as imagens em public/img/sites.
import type { BrandId } from './brands';
import nilo from './pages/nilo-frantz.json';
import enneClinic from './pages/enne-clinic.json';
import enneLab from './pages/enne-lab.json';
import ife from './pages/ife.json';
import { articlesOf, type Article } from './articles';
import { postHref } from './blog';

export type Block =
  | { t: 'h'; lv: number; fs?: number | null; text: string; href?: string | null; eyebrow?: boolean; size?: number }
  | { t: 'text'; html: string }
  | { t: 'img'; src: string; alt?: string; href?: string | null }
  | { t: 'btn'; text: string; href: string }
  | { t: 'list'; items: { text: string; href?: string | null }[] }
  | { t: 'box'; title: string; html: string; img?: string | null; href?: string | null; btn?: string | null; icon?: boolean }
  | { t: 'counter'; prefix: string; value: string; suffix: string; title: string }
  | { t: 'acc'; items: { title: string; html: string }[] }
  | { t: 'video'; url: string; poster?: string }
  | { t: 'gallery'; imgs: string[]; /** Mosaico de fotos da clínica, com legendas */ strip?: boolean; labels?: string[] }
  | { t: 'logos'; label?: string; items: { src: string; alt: string }[] }
  | { t: 'reviews'; items: { name: string; text: string }[] }
  | { t: 'form'; fields: { label: string; kind: string; ph: string; opts: string[] }[]; btn: string }
  | { t: 'map'; src: string }
  | { t: 'rdform'; id: string; ua: string }
  | { t: 'hr' }
  | { t: 'loop'; carousel: boolean; cards: { img?: string | null; href?: string | null; blocks: Block[] }[] }
  | { t: 'carousel'; slides: Box[] }
  | { t: 'tabs'; titles: string[]; panes: Box[] };

export interface Box {
  k: 'box';
  id?: string | null;
  dir: 'row' | 'col' | 'grid';
  /** Colunas de um container em grade do Elementor */
  cols?: number;
  w?: string | null;
  bg?: string;
  tone?: 'dark' | 'tint' | 'white';
  /** Painel escuro + texto com frase em destaque + destaques curtos ("Nosso propósito") */
  layout?: 'purpose';
  /** Ícones dos cards, na ordem */
  icons?: string[];
  kids: Node[];
}
export type Node = Box | Block;

export interface MenuItem { label: string; href: string; sub: { label: string; href: string }[] }
export interface SitePage { path: string; origin: string; title: string; description: string; sections: Box[] }
export interface SiteData {
  slug: string;
  brand: Exclude<BrandId, 'grupo'>;
  name: string;
  /** Hosts do site original: links para páginas que não foram replicadas (posts) vão para o blog local */
  hosts: string[];
  blog: string;
  menu: { items: MenuItem[]; logo: string | null; cta: { text: string; href: string } | null };
  footer: Box[] | null;
  pages: SitePage[];
}

const raw = [
  { data: nilo, brand: 'nilo', name: 'Nilo Frantz', hosts: ['nilofrantz.com.br'], blog: '/nilo-frantz/' },
  { data: enneClinic, brand: 'enne', name: 'ENNE Clinic', hosts: ['enne-clinic.nilofrantz.com.br', 'ennemedicinareprodutiva.com.br'], blog: '/enne/' },
  { data: enneLab, brand: 'enne', name: 'ENNE Lab', hosts: ['lab.ennemedicinareprodutiva.com.br'], blog: '/enne/' },
  { data: ife, brand: 'ife', name: 'IFE – Instituto de Fertilidade', hosts: ['institutodefertilidade.com.br'], blog: '/ife/' },
] as const;

const asBox = (n: Node): Box => ('k' in n ? n : { k: 'box', dir: 'col', kids: [n] });

/** Links que ainda apontam para o site antigo (posts do blog) passam a abrir o blog local da marca */
const localize = (href: string | null | undefined, site: { hosts: readonly string[]; blog: string }) => {
  if (!href) return href;
  try {
    const u = new URL(href);
    if (site.hosts.some((h) => u.hostname === h || u.hostname === `www.${h}`)) return site.blog;
  } catch { /* link relativo */ }
  return href;
};

/** Títulos pequenos antes do título principal (ex.: "Tratamentos" antes do H1) viram o "eyebrow" do Grupo */
const normalize = (n: Node, site: { hosts: readonly string[]; blog: string; brand?: string }): Node => {
  if ('k' in n) {
    const kids = n.kids.map((k) => normalize(k, site));
    // Caixa seguida de um botão para o mesmo destino: fica só o botão
    kids.forEach((k, i) => {
      if ('k' in k || k.t !== 'box' || !k.href) return;
      if (kids.slice(i + 1).some((o) => !('k' in o) && o.t === 'btn' && o.href === k.href)) k.href = null;
    });
    // Coluna que só embrulha uma caixa: a própria caixa já tem o card
    if (kids.length === 1 && !('k' in kids[0]) && ['box', 'counter'].includes(kids[0].t)) return kids[0];
    // Fundos em SVG são grafismos (linhas, formas), não fotos
    const bg = n.bg && !n.bg.endsWith('.svg') ? n.bg : undefined;
    // Estilo de cada título pelo tamanho de fonte do site original (o nível H1–H6 fica no HTML).
    // Título pequeno logo antes de um maior (ex.: "Tratamentos" + H1) vira o "eyebrow" do Grupo.
    kids.forEach((k, i) => {
      if ('k' in k || k.t !== 'h') return;
      const next = kids[i + 1];
      const nextH = next && !('k' in next) && next.t === 'h' ? next : null;
      const fs = k.fs ?? ({ 1: 50, 2: 38, 3: 24, 4: 19 } as Record<number, number>)[k.lv] ?? 16;
      const nfs = nextH ? nextH.fs ?? ({ 1: 50, 2: 38, 3: 24, 4: 19 } as Record<number, number>)[nextH.lv] ?? 16 : 0;
      if (k.text.length < 40 && nextH && nfs >= fs * 1.3) k.eyebrow = true;
      // Dois títulos seguidos do mesmo tamanho: o curto de cima é o rótulo ("Personalizado" + "Plano de Tratamento")
      else if (nextH && k.text.length < 32 && fs <= nfs) k.eyebrow = true;
      else if (k.lv >= 5 && k.text.length < 40 && nextH) k.eyebrow = true;
      k.size = fs >= 44 ? 1 : fs >= 30 ? 2 : fs >= 20 ? 3 : 4;
    });
    return { ...n, bg, kids };
  }
  const fix = (h?: string | null) => localize(h, site);
  switch (n.t) {
    case 'h': return { ...n, href: fix(n.href) };
    case 'img': return { ...n, href: fix(n.href) };
    case 'btn': return { ...n, href: fix(n.href) ?? '#contato' };
    case 'box': return { ...n, href: fix(n.href) };
    case 'list': return { ...n, items: n.items.map((i) => ({ ...i, href: fix(i.href) })) };
    case 'text':
      // O blog do IFE é carregado por script no site atual: aqui entram os artigos do blog local da marca
      if (/Carregando conte/.test(n.html) && site.brand) {
        return {
          t: 'loop', carousel: false,
          cards: articlesOf(site.brand as Article['brand']).slice(0, 3).map((a) => ({
            img: a.image, href: postHref(a),
            blocks: [{ t: 'text', html: `<p>${a.time}</p>` }, { t: 'h', lv: 3, text: a.title }, { t: 'text', html: `<p>${a.excerpt}</p>` }],
          })),
        };
      }
      return { ...n, html: n.html.replace(/href="([^"]+)"/g, (_, h) => `href="${fix(h)}"`) };
    case 'loop': return { ...n, cards: n.cards.map((c) => ({ ...c, href: fix(c.href), blocks: c.blocks.map((b) => normalize(b, site) as Block) })) };
    case 'carousel':
      // Carrossel de um slide só é só um container
      if (n.slides.length === 1) return normalize(n.slides[0], site);
      return { ...n, slides: n.slides.map((s) => asBox(normalize(s, site))) };
    case 'tabs': return { ...n, panes: n.panes.map((s) => asBox(normalize(s, site))) };
    default: return n;
  }
};

export const sites: SiteData[] = raw.map(({ data, ...meta }) => {
  const d = data as unknown as Omit<SiteData, 'brand' | 'name' | 'hosts' | 'blog'>;
  return {
    ...meta,
    slug: d.slug,
    menu: {
      ...d.menu,
      items: d.menu.items.map((i) => ({ ...i, href: localize(i.href, meta) ?? '#', sub: i.sub.map((s) => ({ ...s, href: localize(s.href, meta) ?? '#' })) })),
    },
    footer: d.footer?.map((b) => asBox(normalize(b, meta))) ?? null,
    pages: d.pages.map((p) => ({ ...p, sections: p.sections.map((b) => asBox(normalize(b, meta))) })),
  };
});

export const siteHref = (slug: string) => `/sites/${slug}/`;
