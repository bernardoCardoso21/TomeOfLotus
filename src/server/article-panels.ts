import { presentColours, type HeroColours } from '@/lib/colour';
import type { ArticleSummary } from './article-lists';
import { findHeroArts, type HeroArt } from './hero-art';
import { heroTheme } from './hero-theme';

export type ArticlePanelData = ArticleSummary & {
  art: HeroArt | null;
  colours: HeroColours;
};

export async function toPanels(
  articles: ArticleSummary[],
): Promise<ArticlePanelData[]> {
  const arts = await findHeroArts(articles.map(({ hero }) => hero));
  return articles.map((article, index) => {
    const { ground, accent, link } =
      heroTheme(article.hero.name, article.hero.side) ?? presentColours;
    return { ...article, art: arts[index], colours: { ground, accent, link } };
  });
}
