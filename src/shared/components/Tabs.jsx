import { useId, useRef } from 'react';
import './shared-components.css';

export function Tabs({ tabs, activeTab, onChange, label = 'View options', children }) {
  const instanceId = useId();
  const tabRefs = useRef({});
  const enabledTabs = tabs.filter((tab) => !tab.disabled);
  const selectedId = enabledTabs.some((tab) => tab.id === activeTab)
    ? activeTab
    : enabledTabs[0]?.id;

  function handleKeyDown(event, currentId) {
    const currentIndex = enabledTabs.findIndex((tab) => tab.id === currentId);
    let nextIndex;

    if (event.key === 'ArrowRight') nextIndex = (currentIndex + 1) % enabledTabs.length;
    else if (event.key === 'ArrowLeft') nextIndex = (currentIndex - 1 + enabledTabs.length) % enabledTabs.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = enabledTabs.length - 1;
    else return;

    event.preventDefault();
    const nextTab = enabledTabs[nextIndex];
    if (!nextTab) return;
    onChange(nextTab.id);
    tabRefs.current[nextTab.id]?.focus();
  }

  return (
    <div className="tabs-group">
      <div className="tabs" role="tablist" aria-label={label}>
        {tabs.map((tab) => (
          <button
            key={tab.id}
            ref={(node) => { tabRefs.current[tab.id] = node; }}
            id={`${instanceId}-tab-${tab.id}`}
            type="button"
            role="tab"
            aria-selected={selectedId === tab.id}
            aria-controls={`${instanceId}-panel-${tab.id}`}
            tabIndex={selectedId === tab.id ? 0 : -1}
            disabled={tab.disabled}
            className={`tabs__tab ${selectedId === tab.id ? 'tabs__tab--active' : ''}`.trim()}
            onClick={() => onChange(tab.id)}
            onKeyDown={(event) => handleKeyDown(event, tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>
      {tabs.map((tab) => (
        <div
          key={tab.id}
          id={`${instanceId}-panel-${tab.id}`}
          role="tabpanel"
          aria-labelledby={`${instanceId}-tab-${tab.id}`}
          tabIndex={0}
          hidden={selectedId !== tab.id}
          className="tabs__panel"
        >
          {tab.content ?? (typeof children === 'function' ? children(tab.id) : selectedId === tab.id ? children : null)}
        </div>
      ))}
    </div>
  );
}
