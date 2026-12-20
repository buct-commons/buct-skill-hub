import { useLayoutEffect, useMemo, useState } from 'react';
import { GlassInput } from '../vendor/liquid-glass/glass-input';
import { GlassSurface } from './GlassSurface';
import { GlassTabs } from '../vendor/liquid-glass/glass-tabs';
import { GlassButton } from '../vendor/liquid-glass/glass-button';
import { Icon } from './Icon';
import type { CatalogItem } from '../../../scripts/build-registry.ts';

type ListItem = Pick<CatalogItem, 'name' | 'title' | 'description' | 'category' | 'aliases' | 'version' | 'review'> & { readmeText: string };
const labels = { all: '全部', research: '学业科研', campus: '校园办事', intro: '入门指南' } as const;
const icons = { research: 'document', campus: 'compass', intro: 'spark' } as const;
type Filter = keyof typeof labels;
const options = Object.entries(labels).map(([value, label]) => ({ value: value as Filter, label }));
const clean = (value: string) => value.normalize('NFKC').toLocaleLowerCase('zh-CN').trim();
const emptyFilters = { query: '', selected: 'all' as Filter };
// The client router keeps this module loaded across routes. Do not rewrite browser history on every keystroke.
let lastFilters = emptyFilters;

export function Catalog({ skills, preview, base }: { skills: ListItem[]; preview: boolean; base: string }) {
  const [filters, setFilters] = useState(emptyFilters);
  const { query, selected } = filters;
  useLayoutEffect(() => setFilters(lastFilters), []);
  const changeFilters = (next: typeof filters) => {
    lastFilters = next;
    setFilters(next);
  };
  const index = useMemo(() => skills.map((skill) => ({ skill, terms: clean([skill.title, skill.name, skill.description, labels[skill.category], ...skill.aliases, skill.readmeText].join(' ')) })), [skills]);
  const terms = clean(query).split(/\s+/u).filter(Boolean);
  const results = index.filter(({ skill, terms: text }) => (selected === 'all' || skill.category === selected) && terms.every((word) => text.includes(word)));
  const reset = () => changeFilters(emptyFilters);
  return <>
    <section className="hero-stage" aria-labelledby="hero-title">
      <GlassSurface tone="hero" className="hero">
        <Icon name="mark" className="hero-mark" />
        <div className="hero-copy">
          <p className="eyebrow">BUCT COMMUNITY</p>
          <h1 id="hero-title">北化 Skill 广场</h1>
          <p>发现、安装和分享北化社区的 Agent Skill。</p>
        </div>
        <div className="catalog-search">
          <GlassInput type="search" name="q" value={query} onValueChange={(query) => changeFilters({ query, selected })} aria-label="搜索 Skill" placeholder="搜索 Skill 名称、用途或关键词" clearLabel="清空搜索" start={<Icon name="search" />} autoComplete="off" size="lg" className="w-full search-glass" />
          <div className="suggestions" aria-label="搜索建议"><span>试试</span>{['找技能', '投稿', '安装'].map((word) => <button type="button" onClick={() => changeFilters({ query: word, selected: 'all' })} key={word}>{word}</button>)}</div>
        </div>
        <div className="hero-actions">
          <GlassButton asChild size="sm" pull={false} icon={<Icon name="spark" />}><a href={`${base}/guide/#agent-discovery`}>请 Agent 找技能</a></GlassButton>
          <GlassButton asChild size="sm" pull={false} icon={<Icon name="arrow" />}><a href={`${base}/contribute/`}>分享我的 Skill</a></GlassButton>
        </div>
      </GlassSurface>
    </section>
    <section className="directory" aria-labelledby="directory-title">
      <div className="directory-heading"><div><p className="eyebrow">THE COLLECTION</p><h2 id="directory-title">浏览技能 <span className="count" aria-live="polite" aria-label={`${results.length} 个结果`}>{String(results.length).padStart(2, '0')}</span></h2></div>
        <GlassTabs aria-label="Skill 分类" size="sm" options={options} value={selected} onValueChange={(selected) => changeFilters({ query, selected })} highlightClassName="bg-white dark:bg-neutral-700" className="category-tabs" />
      </div>
      {results.length ? <div className="skill-grid">{results.map(({ skill }) => <article className="skill-article" key={skill.name}>
        <GlassSurface tone="card" className="skill-card" data-skill-name={skill.name}>
          <div className="card-top"><span className={`skill-icon ${skill.category}`}><Icon name={icons[skill.category]} /></span><span className="pill">{labels[skill.category]}</span></div>
          <h3><a className="card-link" data-astro-prefetch="hover" href={`${base}/skills/${skill.name}/`}>{skill.title}</a></h3><p>{skill.description}</p>
          <div className="card-footer"><span><i aria-hidden="true" /> {preview ? '预览内容' : skill.review ? (skill.review.approval ? '维护者自审' : '社区已审核') : '未审核'} · v{skill.version}</span><span className="card-arrow" aria-hidden="true"><Icon name="arrow" /></span></div>
        </GlassSurface>
      </article>)}</div> : <GlassSurface className="empty-card"><h3>{skills.length ? '没有找到匹配的 Skill' : '暂无可安装的 Skill'}</h3><p>{skills.length ? '换个关键词，或者浏览全部分类。' : '目录仍然可以访问，当前没有对外分发的条目。'}</p>{skills.length > 0 && <GlassButton className="plain-glass-button" size="md" onClick={reset}>查看全部技能</GlassButton>}</GlassSurface>}
    </section>
  </>;
}
