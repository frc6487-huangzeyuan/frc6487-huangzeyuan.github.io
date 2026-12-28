import { profiles } from '@/utils/math';

const el = document.getElementById('chart')!;
const sliders = [...document.querySelectorAll<HTMLInputElement>('.settings input[type=range]')];
const value = (id: string) => (document.getElementById(id) as HTMLInputElement).valueAsNumber;
const tabs = document.querySelectorAll<HTMLButtonElement>('[data-quantity]');
const keys = ['linear', 'cubic', 'quintic'] as const;
const labels = ['线性', '三次', '五次'];
const units = ['cm', 'cm/s', 'cm/s²'];
let chart: ReturnType<typeof import('./chart').mountChart> | undefined;
let quantity = 0;

function data() {
  const duration = value('duration');
  return Array.from({ length: 101 }, (_, i) => {
    const t = (duration * i) / 100;
    return { time: Number(t.toFixed(4)), ...profiles(t, duration, value('distance')) };
  });
}

function update() {
  const entries = data();
  const unit = units[quantity]!;
  const duration = value('duration');
  const sample = entries[value('instant')]!;
  document.getElementById('time')!.textContent = sample.time.toFixed(3).replace(/(\.\d\d)0$/, '$1');
  keys.forEach((key, i) => {
    const label = document.getElementById('sample-' + i)!;
    label.textContent = Number(sample[key][quantity]!.toFixed(2)).toString();
    label.nextElementSibling!.textContent = unit;
  });
  if (!chart) return;
  const styles = getComputedStyle(document.documentElement);
  const color = (name: string) => styles.getPropertyValue('--' + name).trim();
  const axes = {
    type: 'value',
    nameTextStyle: { color: color('muted') },
    axisLabel: { color: color('muted'), fontSize: 11, hideOverlap: true },
    axisLine: { show: false },
    axisTick: { show: false },
    splitLine: { lineStyle: { color: color('line') } },
  };
  chart.setOption(
    {
      animation: false,
      color: ['blue', 'accent', 'violet'].map(color),
      tooltip: {
        trigger: 'axis',
        confine: true,
        backgroundColor: color('surface'),
        borderColor: color('border'),
        textStyle: { color: color('text'), fontSize: 12 },
        valueFormatter: (n: number) => Number(n.toFixed(3)) + ' ' + unit,
      },
      grid: { top: 56, bottom: 56, left: 70, right: 28 },
      xAxis: {
        ...axes,
        name: '时间 (s)',
        nameLocation: 'middle',
        nameGap: 30,
        min: 0,
        max: duration,
        splitNumber: 5,
      },
      yAxis: { ...axes, name: unit, nameGap: 16, splitNumber: 5 },
      series: keys.map((k, i) => ({
        name: labels[i],
        type: 'line',
        showSymbol: false,
        lineStyle: { width: 2.4, type: i === 0 ? 'dashed' : 'solid' },
        data: entries.map((row) => [row.time, Number(row[k][quantity]!.toFixed(6))]),
        markLine:
          i === 0
            ? {
                silent: true,
                symbol: 'none',
                label: { show: false },
                lineStyle: { color: color('muted'), type: 'dashed', width: 1 },
                data: [{ xAxis: sample.time }],
              }
            : undefined,
      })),
    },
    { lazyUpdate: true },
  );
}
for (const input of sliders) input.addEventListener('input', update);
for (const btn of tabs)
  btn.onclick = () => {
    quantity = Number(btn.dataset.quantity);
    tabs.forEach((other) => other.setAttribute('aria-pressed', String(other === btn)));
    update();
  };
document.getElementById('reset')!.onclick = () => {
  for (const input of sliders) {
    input.value = input.defaultValue;
    input.dispatchEvent(new Event('input'));
  }
  tabs[0]?.click();
};
document.getElementById('download')!.onclick = () => {
  const header =
    'time_s,' + keys.map((key) => [key + '_cm', key + '_cm_s', key + '_cm_s2'].join(',')).join(',');
  const rows = data().map((row) =>
    [row.time, ...keys.flatMap((k) => Array.from(row[k]))].map((n) => Number(n.toFixed(6))).join(','),
  );
  const a = document.createElement('a');
  a.href = URL.createObjectURL(
    new Blob([[header, ...rows].join('\r\n')], { type: 'text/csv;charset=utf-8' }),
  );
  a.download = 'motion-profiles.csv';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
document.addEventListener('themechange', update);
update();
void import('./chart')
  .then(({ mountChart }) => {
    chart = mountChart(el);
    update();
  })
  .catch(() => {
    const message = document.createElement('p');
    message.textContent = '图表加载失败，仍可调节参数、查看采样值或导出表格。';
    el.replaceChildren(message);
  });
