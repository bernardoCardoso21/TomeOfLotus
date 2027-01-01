'use client';

import { useState } from 'react';
import type { ArticlePanelData } from '@/server/article-panels';
import { ArticlePanel } from './ArticlePanel';

export function PublicArticles({ articles }: { articles: ArticlePanelData[] }) {
  const [hero, setHero] = useState('');
  const [format, setFormat] = useState('');
  const shown = articles.filter(
    (article) =>
      (!hero || article.hero.name === hero) &&
      (!format || article.format === format),
  );

  if (articles.length === 0)
    return <p className="muted">No public articles yet.</p>;
  return (
    <>
      <div className="filters">
        <Filter
          label="Hero"
          all="All heroes"
          values={articles.map((article) => article.hero.name)}
          value={hero}
          onChange={setHero}
        />
        <Filter
          label="Format"
          all="All formats"
          values={articles.map((article) => article.format)}
          value={format}
          onChange={setFormat}
        />
      </div>
      {shown.length === 0 && (
        <p className="muted">No public articles match these filters.</p>
      )}
      <div className="panels">
        {shown.map((article) => (
          <ArticlePanel key={article.id} article={article} names="author" />
        ))}
      </div>
    </>
  );
}

function Filter({
  label,
  all,
  values,
  value,
  onChange,
}: {
  label: string;
  all: string;
  values: string[];
  value: string;
  onChange: (value: string) => void;
}) {
  // The chosen one stays, even when its last article has just gone.
  const options = [...new Set([...values, ...(value ? [value] : [])])].sort();
  return (
    <label>
      {label}
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        <option value="">{all}</option>
        {options.map((option) => (
          <option key={option}>{option}</option>
        ))}
      </select>
    </label>
  );
}
