export const sectionHeroPages = ['cars', 'apartments', 'airport'] as const;
export type SectionHeroPage = (typeof sectionHeroPages)[number];
export type HeroPageKey = 'home' | SectionHeroPage;

export function hasSectionHero(page: string): page is SectionHeroPage {
  return sectionHeroPages.some((key) => key === page);
}

export const heroImageTag = (page: HeroPageKey) => `page-hero:${page}`;
