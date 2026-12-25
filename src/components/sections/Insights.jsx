import { useState, useEffect, useCallback } from 'react';
import { ArrowRight } from 'lucide-react';
import SectionHead from '../ui/SectionHead';
import Reveal from '../ui/Reveal';
import ArticleModal from '../modals/ArticleModal';
import { supabase } from '../../lib/supabase';
import { ARTICLES } from '../../data/content';

const CATEGORIES = ['All', 'Guide', 'Visa', 'Cost', 'News', 'Opportunity'];

const FALLBACK_INSIGHTS = ARTICLES.map(([category, title, summary], idx) => ({
  id: `static-${idx + 1}`,
  slug: `static-${idx + 1}`,
  category: category.toLowerCase(),
  title,
  summary,
  content: summary,
  external_url: null,
  is_published: true,
  published_at: null,
}));

const Insights = () => {
  const [insights, setInsights] = useState(FALLBACK_INSIGHTS);
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [activeArticle, setActiveArticle] = useState(null);

  const fetchInsights = useCallback(async () => {
    const { data, error } = await supabase
      .from('insights')
      .select('id, slug, category, title, summary, content, external_url, is_published, published_at')
      .eq('is_published', true)
      .order('published_at', { ascending: false })
      .order('id', { ascending: true });

    if (!error && data && data.length > 0) {
      setInsights(data);
    } else {
      setInsights(FALLBACK_INSIGHTS);
    }
  }, []);

  useEffect(() => {
    fetchInsights();
    window.addEventListener('insights-updated', fetchInsights);
    return () => window.removeEventListener('insights-updated', fetchInsights);
  }, [fetchInsights]);

  const filteredInsights = insights.filter(
    (article) =>
      selectedCategory === 'All' ||
      (article.category || '').trim().toLowerCase() === selectedCategory.toLowerCase()
  );

  return (
    <section id="insights" className="bg-white py-28">
      <div className="mx-auto max-w-7xl px-6 md:px-12">
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between mb-10">
          <div className="[&>div]:mb-0">
            <SectionHead eyebrow="Insights" title="Stay ahead of deadlines and costs" />
          </div>
          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-4 py-2 text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer ${
                  selectedCategory === cat
                    ? 'bg-blue-900 text-white'
                    : 'bg-slate-50 border border-slate-200 text-slate-700 hover:border-blue-900'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {filteredInsights.length === 0 ? (
          <div className="border border-slate-200 bg-slate-50 p-10 text-center text-sm text-slate-500">
            No published insights in {selectedCategory} yet.
          </div>
        ) : (
          <div className="grid gap-8 md:grid-cols-3">
            {filteredInsights.map((article, n) => {
              const tag = article.category
                ? article.category.charAt(0).toUpperCase() + article.category.slice(1)
                : 'Guide';
              return (
                <Reveal key={article.id || article.slug || article.title} delay={n * 100}>
                  <article className="h-full flex flex-col justify-between border-t-4 border-[#19C3C7] bg-slate-50 p-8">
                    <div>
                      <p className="mb-4 text-xs font-semibold uppercase tracking-widest text-slate-500">
                        {tag}
                      </p>
                      <h3 className="mb-3 text-2xl font-light leading-snug text-[#081A33]">
                        {article.title}
                      </h3>
                      <p className="mb-6 text-slate-600">{article.summary}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveArticle(article)}
                      className="group inline-flex items-center gap-2 font-semibold text-[#2F6BFF] hover:text-blue-800 cursor-pointer self-start focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4"
                    >
                      Read more
                      <ArrowRight
                        className="h-4 w-4 transition-transform group-hover:translate-x-1"
                        aria-hidden
                      />
                    </button>
                  </article>
                </Reveal>
              );
            })}
          </div>
        )}
      </div>

      <ArticleModal article={activeArticle} onClose={() => setActiveArticle(null)} />
    </section>
  );
};

export default Insights;
