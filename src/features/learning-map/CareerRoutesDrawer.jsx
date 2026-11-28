import { useId, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Layers,
  Menu,
  Sparkles,
  X,
} from 'lucide-react';
import './career-routes-drawer.css';

export function CareerRoutesDrawer({
  lines,
  selectedLineId,
  activeLineId,
  onSelectLine,
  onOpenGuidedPath,
  onShowAllLines,
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const drawerId = useId();

  const currentSelection = activeLineId ?? selectedLineId;

  function handleLineClick(line) {
    onSelectLine(line.id);
    setMobileOpen(false);
  }

  function handleGuidedClick(line) {
    onOpenGuidedPath(line);
    setMobileOpen(false);
  }

  function handleAllClick() {
    onShowAllLines();
    setMobileOpen(false);
  }

  return (
    <>
      {/* Mobile Drawer Trigger Bar */}
      <div className="career-drawer-mobile-bar">
        <button
          type="button"
          className="career-drawer-mobile-toggle"
          aria-expanded={mobileOpen}
          aria-controls={drawerId}
          aria-label={mobileOpen ? 'Close career routes drawer' : 'Open career routes drawer'}
          onClick={() => setMobileOpen((open) => !open)}
        >
          {mobileOpen ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
          <span>Career routes ({lines.length})</span>
        </button>
      </div>

      {/* Backdrop for Mobile */}
      {mobileOpen && (
        <div
          className="career-drawer-backdrop"
          aria-hidden="true"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Navigation Drawer */}
      <nav
        id={drawerId}
        className={`career-drawer ${mobileOpen ? 'is-mobile-open' : ''} ${collapsed ? 'is-collapsed' : ''}`}
        aria-label="Career routes drawer"
      >
        <div className="career-drawer__header">
          <div className="career-drawer__title-wrap">
            <Layers size={18} aria-hidden="true" className="career-drawer__header-icon" />
            {!collapsed && <h2>Career routes</h2>}
          </div>
          <button
            type="button"
            className="career-drawer__collapse-btn"
            aria-label={collapsed ? 'Expand career routes drawer' : 'Collapse career routes drawer'}
            title={collapsed ? 'Expand routes drawer' : 'Collapse routes drawer'}
            onClick={() => setCollapsed((c) => !c)}
          >
            {collapsed ? <ChevronRight size={18} aria-hidden="true" /> : <ChevronLeft size={18} aria-hidden="true" />}
          </button>
        </div>

        <div className="career-drawer__scroll" role="group" aria-label="Filter metro lines">
          {/* All Lines Overview Item */}
          <button
            type="button"
            className={`career-drawer__item career-drawer__item--all ${!currentSelection ? 'is-active' : ''}`}
            aria-pressed={!currentSelection}
            aria-label="All lines"
            onClick={handleAllClick}
            title="All career paths overview"
          >
            <span className="career-drawer__item-badge career-drawer__item-badge--all">
              <Sparkles size={14} aria-hidden="true" />
            </span>
            {!collapsed && (
              <div className="career-drawer__item-info">
                <span className="career-drawer__item-name">All lines</span>
                <span className="career-drawer__item-meta">Full network map</span>
              </div>
            )}
          </button>

          <div className="career-drawer__divider" role="separator" />

          {/* List of 10 Career Lines */}
          <ul className="career-drawer__list" aria-label="Metro career routes">
            {lines.map((line) => {
              const isActive = currentSelection === line.id;
              const isGuided = activeLineId === line.id;
              const totalStops = line.stationIds?.length || 0;
              const color = line.colorHex ?? 'var(--color-primary)';

              return (
                <li key={line.id} className="career-drawer__list-item" style={{ '--route-color': color }}>
                  <button
                    type="button"
                    className={`career-drawer__item ${isActive ? 'is-active' : ''}`}
                    aria-pressed={isActive}
                    aria-label={line.name}
                    onClick={() => handleLineClick(line)}
                    title={`${line.name} (${totalStops} stops)`}
                  >
                    <span className="career-drawer__color-bullet" aria-hidden="true" />
                    {!collapsed && (
                      <div className="career-drawer__item-info">
                        <span className="career-drawer__item-name">{line.name}</span>
                        <span className="career-drawer__item-meta">
                          <span>{totalStops} stops</span>
                        </span>
                      </div>
                    )}
                  </button>
                  {!collapsed && (
                    <button
                      type="button"
                      className={`career-drawer__guided-action ${isGuided ? 'is-current' : ''}`}
                      title={`Open ${line.name} guided path`}
                      aria-label={`Open ${line.name} guided path`}
                      onClick={() => handleGuidedClick(line)}
                    >
                      <ChevronRight size={16} aria-hidden="true" />
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      </nav>
    </>
  );
}
