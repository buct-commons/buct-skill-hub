import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Icon } from './Icon';
import type { CatalogItem } from '../../../scripts/build-registry.ts';

type ListItem = Pick<CatalogItem, 'name' | 'title' | 'description' | 'category' | 'aliases' | 'version' | 'review'> & { readmeText: string };
const labels = { all: '全部', campus: '校园办事', research: '学业科研', intro: '入门指南' } as const;
const icons = { research: 'document', campus: 'compass', intro: 'spark' } as const;
type Filter = keyof typeof labels;
const options = Object.entries(labels).map(([value, label]) => ({ value: value as Filter, label }));
const clean = (value: string) => value.normalize('NFKC').toLocaleLowerCase('zh-CN').trim();
const emptyFilters = { query: '', selected: 'all' as Filter };
// The client router keeps this module loaded across routes. Do not rewrite browser history on every keystroke.
let lastFilters = emptyFilters;

export function Catalog({ skills, preview, base }: { skills: ListItem[]; preview: boolean; base: string }) {
  const [filters, setFilters] = useState(emptyFilters);
  const root = useRef<HTMLElement | null>(null);
  const { query, selected } = filters;
  useLayoutEffect(() => {
    setFilters(lastFilters);
    root.current?.setAttribute('data-hydrated', '');
  }, []);
  const changeFilters = (next: typeof filters) => {
    lastFilters = next;
    setFilters(next);
  };
  const index = useMemo(() => skills.map((skill) => ({ skill, terms: clean([skill.title, skill.name, skill.description, labels[skill.category], ...skill.aliases, skill.readmeText].join(' ')) })), [skills]);
  const terms = clean(query).split(/\s+/u).filter(Boolean);
  const results = index.filter(({ skill, terms: text }) => (selected === 'all' || skill.category === selected) && terms.every((word) => text.includes(word)));
  const reset = () => changeFilters(emptyFilters);
  return (
    <section className="catalog-page" aria-labelledby="directory-title" ref={root}>
      <div className="page-intro">
        <h1 id="directory-title">全部 Skill</h1>
        <p>发现北化社区维护的 Agent Skill <span aria-hidden="true">·</span> <span className="result-count" aria-live="polite">共 {results.length} 个</span></p>
      </div>
      <div className="catalog-toolbar">
        <div className="category-tabs" role="group" aria-label="Skill 分类">
          {options.map(({ value, label }) => (
            <button key={value} type="button" data-category={value} aria-pressed={selected === value} onClick={() => changeFilters({ query, selected: value })}>{label}</button>
          ))}
        </div>
        <a className="button button-secondary" href={`${base}/guide/#agent-discovery`} data-astro-prefetch>请 Agent 找技能 <span aria-hidden="true">→</span></a>
      </div>
      <div className="catalog-search" role="search">
        <label className="sr-only" htmlFor="skill-search">搜索 Skill</label>
        <Icon name="search" />
        <input id="skill-search" name="q" type="search" value={query} onChange={(event) => changeFilters({ query: event.target.value, selected })} placeholder="搜索 Skill 名称、用途或关键词" autoComplete="off" />
      </div>
      {results.length ? (
        <section className="skill-list" aria-label="Skill 列表">
          {results.map(({ skill }) => {
            const status = preview ? '开发预览' : skill.review ? (skill.review.approval ? '维护者自审' : '社区已审核') : '未审核';
            return (
              <article className="skill-row" data-skill-name={skill.name} key={skill.name}>
                <span className={`skill-icon ${skill.category}`} aria-hidden="true"><Icon name={icons[skill.category]} /></span>
                <div className="skill-copy">
                  <div className="skill-title-line">
                    <h2 className="skill-title-wrap"><a className="skill-title" data-astro-prefetch="hover" href={`${base}/skills/${skill.name}/`}>{skill.title}</a></h2>
                    <span className="tag">{labels[skill.category]}</span>
                  </div>
                  <p className="skill-description">{skill.description}</p>
                </div>
                <span className="skill-meta">{status} · v{skill.version}</span>
              </article>
            );
          })}
        </section>
      ) : (
        <section className="empty-state" id="empty" aria-live="polite">
          <h2>{skills.length ? '没有找到匹配的 Skill' : '暂无可安装的 Skill'}</h2>
          <p>{skills.length ? '换个关键词，或者浏览全部分类。' : '目录仍然可以访问，当前没有对外分发的条目。'}</p>
          {skills.length > 0 && <button type="button" className="button button-secondary" onClick={reset}>查看全部技能</button>}
        </section>
      )}
    </section>
  );
}
