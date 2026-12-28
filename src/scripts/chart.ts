import { init, use } from 'echarts/core';
import { LineChart } from 'echarts/charts';
import { GridComponent, TooltipComponent, MarkLineComponent } from 'echarts/components';
import { SVGRenderer } from 'echarts/renderers';

use([LineChart, GridComponent, TooltipComponent, MarkLineComponent, SVGRenderer]);

export function mountChart(el: HTMLElement) {
  el.replaceChildren();
  const chart = init(el, undefined, { renderer: 'svg' });
  new ResizeObserver(() => chart.resize()).observe(el);
  return chart;
}
