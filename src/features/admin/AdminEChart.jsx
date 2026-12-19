import { useEffect, useRef, useState } from 'react';
import * as echarts from 'echarts/core';
import { BarChart, GaugeChart, LineChart, PieChart } from 'echarts/charts';
import { GridComponent, TooltipComponent } from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';

echarts.use([BarChart, GaugeChart, LineChart, PieChart, GridComponent, TooltipComponent, CanvasRenderer]);

function prefersReducedMotion() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function AdminEChart({ option, className = '', ariaLabel, onChartClick, replayKey }) {
  const containerRef = useRef(null);
  const chartRef = useRef(null);
  const clickHandlerRef = useRef(onChartClick);
  const prevReplayKeyRef = useRef(replayKey);
  const [hasEntered, setHasEntered] = useState(() => (
    typeof IntersectionObserver === 'undefined' || prefersReducedMotion()
  ));

  useEffect(() => {
    clickHandlerRef.current = onChartClick;
  }, [onChartClick]);

  useEffect(() => {
    const element = containerRef.current;
    if (!element) return undefined;

    const chart = echarts.init(element, null, { renderer: 'canvas' });
    chartRef.current = chart;

    const handleClick = (params) => {
      clickHandlerRef.current?.(params);
    };
    chart.on('click', handleClick);

    let resizeObserver;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => {
        if (!chart.isDisposed()) chart.resize();
      });
      resizeObserver.observe(element);
    }

    const handleWindowResize = () => {
      if (!chart.isDisposed()) chart.resize();
    };
    window.addEventListener('resize', handleWindowResize);

    return () => {
      window.removeEventListener('resize', handleWindowResize);
      resizeObserver?.disconnect();
      chart.off('click', handleClick);
      chart.dispose();
      chartRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (hasEntered) return undefined;
    const element = containerRef.current;
    if (!element || typeof IntersectionObserver === 'undefined') {
      setHasEntered(true);
      return undefined;
    }

    const rect = element.getBoundingClientRect();
    if (rect.top < window.innerHeight * 0.96 && rect.bottom > 0) {
      setHasEntered(true);
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setHasEntered(true);
          observer.disconnect();
        }
      },
      { threshold: 0.14 },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [hasEntered]);

  useEffect(() => {
    const chart = chartRef.current;
    if (!chart || chart.isDisposed() || !option || !hasEntered) return;
    const reduced = prefersReducedMotion();
    if (prevReplayKeyRef.current !== replayKey) {
      prevReplayKeyRef.current = replayKey;
      if (!reduced) chart.clear();
    }
    const resolvedOption = reduced
      ? { ...option, animation: false, animationDuration: 0, animationDurationUpdate: 0 }
      : option;
    chart.setOption(resolvedOption, { notMerge: true, lazyUpdate: false });
  }, [option, hasEntered, replayKey]);

  return (
    <div
      ref={containerRef}
      className={`admin-echart${hasEntered ? ' is-entered' : ''} ${className}`.trim()}
      role="img"
      aria-label={ariaLabel}
    />
  );
}
