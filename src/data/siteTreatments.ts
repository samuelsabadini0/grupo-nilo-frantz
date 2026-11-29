// Páginas de tratamento (FIV, Ovodoação, Congelamento…): o conteúdo do site atual organizado em
// topo com resumo, introdução com chamada ao lado, passo a passo e outros tratamentos.
import type { SiteData, SitePage } from './sitePages';
import { toSections, type Sec } from './siteSections';

const plain = (h = '') => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const textOnly = (s: Sec) => !s.imgs.length && !s.items.length && !s.acc.length && !s.reviews.length && !s.stats.length && !s.form && !s.map;

export interface Treatment {
  eyebrow?: string;
  title: string;
  img?: string;
  lead: string;
  intro: string;
  callout?: string;
  steps: Sec;
  before: Sec[];
  after: Sec[];
  related: { label: string; href: string }[];
  relatedTitle: string;
}

export const toTreatment = (site: SiteData, page: SitePage): Treatment | null => {
  const inMenu = site.menu.items.find((m) => m.sub.some((s) => s.href === page.path));
  if (!inMenu) return null;
  const secs = toSections(page.sections);
  // Etapas em cards de texto (ex.: FIV da Nilo: "Consulta Inicial", "Estimulação Ovariana"…) também são passo a passo
  secs.forEach((s, i) => {
    if (i > 0 && !s.timeline && s.kind === 'cards' && s.items.length >= 3
      && s.items.every((it) => it.title && !it.href && plain(it.html).length > 60)) s.timeline = true;
  });
  // Passo a passo: linha do tempo ou, quando cada etapa tem foto, etapas com foto
  const at = secs.findIndex((s, i) => i > 0 && (s.timeline || s.kind === 'steps'));
  if (at < 0) return null;
  const [hero] = secs;
  const steps = { ...secs[at], tone: 'tint' as const };
  const t: Treatment = {
    eyebrow: hero.eyebrow, title: hero.title ?? page.title, img: hero.imgs[0] ?? hero.bg,
    lead: '', intro: '', steps, before: [], after: secs.slice(at + 1),
    related: inMenu.sub.filter((s) => s.href !== page.path).map((s) => ({ label: s.label, href: s.href })),
    relatedTitle: inMenu.label,
  };
  // Resumo do topo: o texto do próprio topo ou o primeiro parágrafo da introdução
  let intro = hero.html;
  // Texto longo colado no passo a passo, sem título: é a introdução da página, não o cabeçalho das etapas
  if (!steps.title && plain(steps.html).length > 320) { intro += steps.html; steps.html = ''; }
  if (!steps.title && !steps.eyebrow) steps.eyebrow = 'Passo a passo';
  const between = secs.slice(1, at);
  between.forEach((s, i) => {
    const next = between[i + 1] ?? steps;
    // Título logo antes do passo a passo ("Sua jornada · Com a ENNE") é o cabeçalho dele
    if (textOnly(s) && s.title && next === steps && !steps.title) {
      steps.eyebrow = s.eyebrow; steps.title = s.title; steps.html = s.html + steps.html; return;
    }
    if (!textOnly(s) || s.title) { t.before.push(s); return; }
    const short = plain(s.html).length < 320;
    if (short && next === steps && !steps.html && !steps.title) steps.html = s.html;
    else if (short && !t.callout) t.callout = s.html;
    else intro += s.html;
  });
  // Frase curta de chamada logo depois do passo a passo (ex.: "Com a FIV, sonhos…") vai para o card lateral
  if (!t.callout) {
    const i = t.after.findIndex((s) => textOnly(s) && !s.title && plain(s.html).length < 320);
    if (i === 0) { t.callout = t.after[0].html; t.after.splice(0, 1); }
  }
  const paras = intro.match(/<p>[\s\S]*?<\/p>/g) ?? [];
  if (!hero.html && paras.length > 1) { t.lead = paras[0]; t.intro = intro.replace(paras[0], ''); }
  else if (!hero.html) t.intro = intro;
  else { t.lead = hero.html; t.intro = intro.slice(hero.html.length); }
  return t;
};
