import { ArrowUpRight, ChevronDown, GitBranch, Layers } from 'lucide-react';

function TopicResource({ resource }) {
  if (!resource) return null;
  return (
    <a href={resource.url} target="_blank" rel="noopener noreferrer">
      {resource.title} <ArrowUpRight size={13} aria-hidden="true" />
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}

function TopicList({ nodes, childrenByParent }) {
  return (
    <ul className="learning-map__topic-list">
      {nodes.map(({ topicId, title, nodeType, resource }) => {
        const children = childrenByParent.get(topicId) ?? [];
        return (
          <li key={topicId} data-topic-type={nodeType}>
            {nodeType === 'group' || children.length > 0 ? (
              <details>
                <summary>
                  <span>{title}</span>
                  <span className="learning-map__topic-summary-meta">
                    {children.length > 0 && (
                      <span className="learning-map__topic-count">
                        {children.length} {children.length === 1 ? 'topic' : 'topics'}
                      </span>
                    )}
                    <ChevronDown size={15} aria-hidden="true" className="learning-map__topic-chevron" />
                  </span>
                </summary>
                <div className="learning-map__topic-panel">
                  <TopicResource resource={resource} />
                  {children.length > 0 && <TopicList nodes={children} childrenByParent={childrenByParent} />}
                </div>
              </details>
            ) : (
              <>
                <span>{nodeType === 'choice' && <GitBranch size={13} aria-hidden="true" />}{title}</span>
                <TopicResource resource={resource} />
              </>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export function StationTopics({ topics }) {
  if (!topics.length) return null;
  const childrenByParent = new Map();
  for (const topic of [...topics].sort((a, b) => a.sortPath.localeCompare(b.sortPath))) {
    const siblings = childrenByParent.get(topic.parentTopicId) ?? [];
    siblings.push(topic);
    childrenByParent.set(topic.parentTopicId, siblings);
  }

  return (
    <section className="learning-map__topics" aria-label="Station topics">
      <h3 className="learning-map__section-title"><Layers size={15} aria-hidden="true" /> Station topics</h3>
      <TopicList nodes={childrenByParent.get(null) ?? []} childrenByParent={childrenByParent} />
    </section>
  );
}
