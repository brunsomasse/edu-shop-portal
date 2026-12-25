import { useEffect } from 'react';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { X, Calendar } from 'lucide-react';

const CATEGORY_STYLES = {
  guide: 'bg-blue-50 text-blue-700 border border-blue-200',
  visa: 'bg-indigo-50 text-indigo-700 border border-indigo-200',
  cost: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
  news: 'bg-amber-50 text-amber-700 border border-amber-200',
  opportunity: 'bg-cyan-50 text-cyan-800 border border-cyan-200',
};

const formatDate = (dateValue) => {
  if (!dateValue) return null;
  const parsed = new Date(dateValue);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
};

const getSafeExternalUrl = (rawUrl) => {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  try {
    const parsed = new URL(rawUrl.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.href : null;
  } catch {
    return null;
  }
};

export default function ArticleModal({ article, onClose }) {
  useEffect(() => {
    if (!article) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [article, onClose]);

  if (!article) return null;

  const categoryKey = (article.category || 'guide').trim().toLowerCase();
  const categoryLabel = categoryKey.charAt(0).toUpperCase() + categoryKey.slice(1);
  const categoryBadgeClass =
    CATEGORY_STYLES[categoryKey] || 'bg-slate-100 text-slate-700 border border-slate-200';
  const formattedDate = formatDate(article.published_at);
  const safeExternalUrl = getSafeExternalUrl(article.external_url);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="article-modal-title"
    >
      <div
        className="bg-white w-full max-w-2xl rounded-xl shadow-2xl border border-slate-200 overflow-hidden max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-slate-50 border-b border-slate-200">
          <h3 className="text-sm font-bold uppercase tracking-wider text-slate-700">
            Insight Article
          </h3>
          <div className="flex items-center gap-2">
            {safeExternalUrl && (
              <a
                href={safeExternalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-blue-900 hover:bg-blue-800 text-white text-xs font-bold uppercase tracking-wider rounded-lg transition-colors"
              >
                Official Link ↗
              </a>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close article"
              className="p-2 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-200/60 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-8 overflow-y-auto space-y-6 text-slate-800">
          <div className="space-y-4 border-b border-slate-200 pb-6">
            <div className="flex flex-wrap items-center gap-3">
              <span
                className={`inline-flex items-center px-2.5 py-1 rounded text-xs font-bold uppercase tracking-wider ${categoryBadgeClass}`}
              >
                {categoryLabel}
              </span>
              {formattedDate && (
                <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                  <Calendar className="w-3.5 h-3.5" aria-hidden />
                  {formattedDate}
                </span>
              )}
            </div>

            <h2
              id="article-modal-title"
              className="text-2xl sm:text-3xl font-light leading-tight text-[#081A33]"
            >
              {article.title}
            </h2>

            {article.summary && (
              <p className="text-base text-slate-600 leading-relaxed">{article.summary}</p>
            )}
          </div>

          {article.content && (
            <div className="text-sm sm:text-base leading-relaxed text-slate-700 space-y-4 [&_h1]:text-2xl [&_h1]:font-semibold [&_h1]:text-[#081A33] [&_h1]:mt-6 [&_h1]:mb-2 [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:text-[#081A33] [&_h2]:mt-6 [&_h2]:mb-2 [&_h3]:text-base [&_h3]:font-bold [&_h3]:text-slate-900 [&_h3]:mt-5 [&_h3]:mb-2 [&_p]:leading-relaxed [&_ul]:list-disc [&_ul]:pl-6 [&_ul]:space-y-1.5 [&_ol]:list-decimal [&_ol]:pl-6 [&_ol]:space-y-1.5 [&_li]:leading-relaxed [&_strong]:font-semibold [&_strong]:text-slate-900 [&_a]:text-blue-900 [&_a]:underline [&_a]:hover:text-blue-700 [&_blockquote]:border-l-4 [&_blockquote]:border-[#19C3C7] [&_blockquote]:bg-slate-50 [&_blockquote]:px-4 [&_blockquote]:py-2 [&_blockquote]:italic [&_blockquote]:text-slate-600 [&_code]:bg-slate-100 [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:rounded [&_code]:text-xs [&_code]:font-mono [&_pre]:bg-slate-900 [&_pre]:text-slate-100 [&_pre]:p-4 [&_pre]:rounded-lg [&_pre]:overflow-x-auto [&_pre_code]:bg-transparent [&_pre_code]:p-0 [&_table]:w-full [&_table]:border-collapse [&_table]:text-sm [&_th]:border-b-2 [&_th]:border-slate-300 [&_th]:py-2 [&_th]:px-3 [&_th]:text-left [&_th]:font-semibold [&_th]:text-slate-900 [&_td]:border-b [&_td]:border-slate-200 [&_td]:py-2 [&_td]:px-3 [&_hr]:border-slate-200 [&_hr]:my-6">
              <Markdown remarkPlugins={[remarkGfm]}>{article.content}</Markdown>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
