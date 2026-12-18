(function () {
  'use strict';

  const DATA = window.INVESTUDENT_DATA;
  if (!DATA) {
    console.error('Не загружен data.js');
    return;
  }

  /* ---------- Helpers ---------- */
  const fmtMoney = (value) => {
    const rounded = Math.round(value * 100) / 100;
    return rounded.toLocaleString('ru-RU', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2
    }) + ' ₽';
  };

  const fmtMoneyExact = (value) => {
    const rounded = Math.round(value * 100) / 100;
    return rounded.toLocaleString('ru-RU', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }) + ' ₽';
  };

  const fmtPercent = (value) => {
    const sign = value > 0 ? '+' : '';
    return sign + value.toFixed(2) + '%';
  };

  const fmtDate = (isoDate) => {
    const d = new Date(isoDate + 'T00:00:00');
    return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });
  };

  const fmtDateShort = (isoDate) => {
    const d = new Date(isoDate + 'T00:00:00');
    return d.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit' });
  };

  const parseDate = (isoDate) => new Date(isoDate + 'T00:00:00');

  const DAY_MS = 86400000;

  const diffDays = (a, b) => Math.floor((b - a) / DAY_MS);

  /* ---------- Sorted deals ---------- */
  const dealsSorted = [...DATA.deals].sort((a, b) => a.date.localeCompare(b.date));

  /* ---------- History (накопленные показатели по дням) ---------- */
  const history = dealsSorted.map((deal, index) => {
    let invested = 0;
    for (let i = 0; i <= index; i++) invested += dealsSorted[i].amount;
    return {
      day: deal.day,
      date: deal.date,
      invested,
      value: deal.value,
      deal
    };
  });

  /* ---------- KPI ---------- */
  const renderKpi = () => {
    const totalInvested = dealsSorted.reduce((sum, d) => sum + d.amount, 0);
    const lastValue = dealsSorted.length
      ? dealsSorted[dealsSorted.length - 1].value
      : totalInvested;

    const start = parseDate(DATA.startDate);
    const lastDate = dealsSorted.length
      ? parseDate(dealsSorted[dealsSorted.length - 1].date)
      : start;
    const today = new Date();
    const refDate = lastDate > today ? lastDate : today;

    const dayNumber = Math.max(1, diffDays(start, refDate) + 1);

    const profit = lastValue - totalInvested;
    const profitPct = totalInvested > 0 ? (profit / totalInvested) * 100 : 0;

    document.getElementById('kpi-day').textContent = dayNumber + ' / 1825';
    document.getElementById('kpi-day-hint').textContent =
      'с ' + fmtDate(DATA.startDate);

    document.getElementById('kpi-invested').textContent = fmtMoney(totalInvested);
    document.getElementById('kpi-portfolio').textContent = fmtMoney(lastValue);

    const profitEl = document.getElementById('kpi-profit');
    profitEl.textContent =
      (profit > 0 ? '+' : '') + fmtMoney(Math.abs(profit) === 0 ? 0 : profit);

    const pctEl = document.getElementById('kpi-profit-pct');
    pctEl.textContent = fmtPercent(profitPct) + ' к вложенному';

    profitEl.classList.remove('kpi-profit-up', 'kpi-profit-down');
    if (profit > 0) profitEl.classList.add('kpi-profit-up');
    else if (profit < 0) profitEl.classList.add('kpi-profit-down');
  };

  /* ---------- Chart ---------- */
  let chartInstance = null;
  let currentRange = 'all';

  const buildChartData = (range) => {
    let slice = history;
    if (range === '7') slice = history.slice(-7);
    if (range === '30') slice = history.slice(-30);

    const labels = slice.map((h) => fmtDateShort(h.date));
    const invested = slice.map((h) => h.invested);
    const value = slice.map((h) => h.value);

    return { labels, invested, value };
  };

  const renderChart = (range) => {
    const ctx = document.getElementById('portfolioChart');
    if (!ctx || typeof Chart === 'undefined') return;

    const { labels, invested, value } = buildChartData(range);

    const gradient = ctx.getContext('2d').createLinearGradient(0, 0, 0, 320);
    gradient.addColorStop(0, 'rgba(16, 185, 129, 0.25)');
    gradient.addColorStop(1, 'rgba(16, 185, 129, 0)');

    if (chartInstance) {
      chartInstance.destroy();
    }

    chartInstance = new Chart(ctx, {
      type: 'line',
      data: {
        labels,
        datasets: [
          {
            label: 'Стоимость портфеля',
            data: value,
            borderColor: '#10b981',
            backgroundColor: gradient,
            borderWidth: 2.5,
            fill: true,
            tension: 0.35,
            pointRadius: 3,
            pointHoverRadius: 6,
            pointBackgroundColor: '#10b981',
            pointBorderColor: '#fff',
            pointBorderWidth: 2,
            order: 1
          },
          {
            label: 'Сумма вложений',
            data: invested,
            borderColor: '#9ca3af',
            backgroundColor: 'transparent',
            borderWidth: 2,
            borderDash: [6, 4],
            fill: false,
            tension: 0,
            pointRadius: 0,
            pointHoverRadius: 4,
            pointBackgroundColor: '#9ca3af',
            pointBorderColor: '#fff',
            pointBorderWidth: 2,
            order: 2
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: {
          mode: 'index',
          intersect: false
        },
        plugins: {
          legend: {
            position: 'bottom',
            labels: {
              usePointStyle: true,
              pointStyle: 'circle',
              boxWidth: 8,
              padding: 16,
              font: { family: 'Inter', size: 12.5 },
              color: '#374151'
            }
          },
          tooltip: {
            backgroundColor: '#111827',
            padding: 12,
            titleFont: { family: 'Inter', size: 13, weight: '600' },
            bodyFont: { family: 'Inter', size: 13 },
            cornerRadius: 8,
            displayColors: true,
            callbacks: {
              label: (context) => {
                const label = context.dataset.label || '';
                const val = context.parsed.y;
                return ' ' + label + ': ' + fmtMoney(val);
              }
            }
          }
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: {
              color: '#6b7280',
              font: { family: 'Inter', size: 11.5 },
              maxRotation: 0,
              autoSkipPadding: 12
            }
          },
          y: {
            beginAtZero: false,
            grid: { color: 'rgba(17, 24, 39, 0.06)' },
            ticks: {
              color: '#6b7280',
              font: { family: 'Inter', size: 11.5 },
              callback: (value) => fmtMoney(value)
            }
          }
        }
      }
    });
  };

  const initChartSwitcher = () => {
    const buttons = document.querySelectorAll('.range-switcher .chip');
    buttons.forEach((btn) => {
      btn.addEventListener('click', () => {
        buttons.forEach((b) => {
          b.classList.remove('is-active');
          b.setAttribute('aria-selected', 'false');
        });
        btn.classList.add('is-active');
        btn.setAttribute('aria-selected', 'true');
        currentRange = btn.dataset.range;
        renderChart(currentRange);
      });
    });
  };

  /* ---------- Heatmap ---------- */
  const renderHeatmap = () => {
    const container = document.getElementById('heatmap');
    if (!container) return;

    container.innerHTML = '';

    const start = parseDate(DATA.startDate);
    const today = new Date();
    const lastDealDate = dealsSorted.length
      ? parseDate(dealsSorted[dealsSorted.length - 1].date)
      : start;

    const dealsByDate = {};
    dealsSorted.forEach((d) => {
      dealsByDate[d.date] = d;
    });

    // Показываем 26 недель (полгода), начиная с даты старта,
    // но не дальше последней сделки. Если старт в будущем — показываем от старта.
    const endRef = lastDealDate > start ? lastDealDate : start;
    const totalDays = diffDays(start, endRef) + 1;

    // Строим сетку: 7 строк (дни недели) × N колонок (недели)
    // День недели: 0 — пн ... 6 — вс
    const startWeekday = (start.getDay() + 6) % 7; // 0 = понедельник

    const totalCells = startWeekday + totalDays;
    const totalWeeks = Math.ceil(totalCells / 7);

    const grid = document.createElement('div');
    grid.style.display = 'contents';

    for (let w = 0; w < totalWeeks; w++) {
      for (let d = 0; d < 7; d++) {
        const cellIndex = w * 7 + d;
        const dayOffset = cellIndex - startWeekday;

        const cell = document.createElement('button');
        cell.type = 'button';
        cell.className = 'heatmap-cell';
        cell.setAttribute('aria-label', '');

        if (dayOffset < 0 || dayOffset >= totalDays) {
          cell.classList.add('is-future');
          cell.style.visibility = 'hidden';
          cell.tabIndex = -1;
          container.appendChild(cell);
          continue;
        }

        const cellDate = new Date(start.getTime() + dayOffset * DAY_MS);
        const iso = cellDate.toISOString().slice(0, 10);
        const deal = dealsByDate[iso];

        if (deal) {
          const level = deal.amount >= 200 ? 3 : deal.amount >= 100 ? 2 : 1;
          cell.classList.add('level-' + level);
          cell.dataset.date = iso;
          cell.dataset.tooltip =
            fmtDate(iso) + ' — ' + deal.asset + ' • ' + fmtMoney(deal.amount);
          cell.setAttribute(
            'aria-label',
            fmtDate(iso) + ', вложено ' + fmtMoney(deal.amount) + ', ' + deal.asset
          );
        } else {
          cell.classList.add('level-0');
          cell.dataset.date = iso;
          cell.dataset.tooltip = fmtDate(iso) + ' — вложений не было';
          cell.setAttribute('aria-label', fmtDate(iso) + ', вложений не было');
        }

        container.appendChild(cell);
      }
    }
  };

  const initHeatmapTooltip = () => {
    const tooltip = document.getElementById('heatmapTooltip');
    if (!tooltip) return;

    const show = (target) => {
      const text = target.dataset.tooltip;
      if (!text) return;
      tooltip.textContent = text;
      tooltip.classList.add('is-visible');
      tooltip.setAttribute('aria-hidden', 'false');

      const rect = target.getBoundingClientRect();
      const tipRect = tooltip.getBoundingClientRect();
      let left = rect.left + rect.width / 2;
      let top = rect.top - 8;

      // ограничиваем по горизонтали
      const minLeft = tipRect.width / 2 + 8;
      const maxLeft = window.innerWidth - tipRect.width / 2 - 8;
      left = Math.min(Math.max(left, minLeft), maxLeft);

      if (top < 8) top = rect.bottom + tipRect.height + 8;

      tooltip.style.left = left + 'px';
      tooltip.style.top = top + 'px';
    };

    const hide = () => {
      tooltip.classList.remove('is-visible');
      tooltip.setAttribute('aria-hidden', 'true');
    };

    const heatmap = document.getElementById('heatmap');
    heatmap.addEventListener('mouseover', (e) => {
      const cell = e.target.closest('.heatmap-cell');
      if (cell && !cell.classList.contains('is-future')) show(cell);
    });
    heatmap.addEventListener('mouseout', (e) => {
      const cell = e.target.closest('.heatmap-cell');
      if (cell) hide();
    });
    heatmap.addEventListener('click', (e) => {
      const cell = e.target.closest('.heatmap-cell');
      if (cell && !cell.classList.contains('is-future')) show(cell);
    });
    document.addEventListener('click', (e) => {
      if (!e.target.closest('.heatmap-cell')) hide();
    });
    window.addEventListener('scroll', hide, { passive: true });
  };

  /* ---------- Calculator ---------- */
  const calcState = {
    amount: 100,
    years: 1
  };

  const renderCalculator = () => {
    const amountEl = document.getElementById('calcAmount');
    const amountLabel = document.getElementById('calcAmountLabel');
    const pillowEl = document.getElementById('calcPillow');
    const investEl = document.getElementById('calcInvest');
    const investHint = document.getElementById('calcInvestHint');

    const daily = calcState.amount;
    const years = calcState.years;
    const days = years * 365;

    const totalContrib = daily * days;

    // Аннуитет с ежедневным пополнением под 15% годовых
    const annualRate = 0.15;
    const dailyRate = Math.pow(1 + annualRate, 1 / 365) - 1;

    let futureValue;
    if (dailyRate === 0) {
      futureValue = totalContrib;
    } else {
      futureValue = daily * ((Math.pow(1 + dailyRate, days) - 1) / dailyRate);
    }

    const profit = futureValue - totalContrib;

    amountLabel.textContent = fmtMoney(daily);
    pillowEl.textContent = fmtMoney(totalContrib);
    investEl.textContent = fmtMoney(futureValue);
    investHint.textContent =
      '+ ' + fmtMoney(profit) + ' чистой прибыли к вложенному';

    amountEl.value = calcState.amount;
  };

  const initCalculator = () => {
    const amountEl = document.getElementById('calcAmount');
    const yearButtons = document.querySelectorAll('[data-years]');

    amountEl.addEventListener('input', () => {
      calcState.amount = Number(amountEl.value);
      renderCalculator();
    });

    yearButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        yearButtons.forEach((b) => {
          b.classList.remove('is-active');
          b.setAttribute('aria-selected', 'false');
        });
        btn.classList.add('is-active');
        btn.setAttribute('aria-selected', 'true');
        calcState.years = Number(btn.dataset.years);
        renderCalculator();
      });
    });

    renderCalculator();
  };

  /* ---------- Tabs ---------- */
  const initTabs = () => {
    const tabs = document.querySelectorAll('.tab');
    const panels = {
      feed: document.getElementById('panel-feed'),
      portfolio: document.getElementById('panel-portfolio')
    };

    tabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        tabs.forEach((t) => {
          t.classList.remove('is-active');
          t.setAttribute('aria-selected', 'false');
        });
        tab.classList.add('is-active');
        tab.setAttribute('aria-selected', 'true');

        Object.values(panels).forEach((p) => p && p.classList.add('is-hidden'));
        const target = panels[tab.dataset.tab];
        if (target) target.classList.remove('is-hidden');
      });
    });
  };

  /* ---------- Feed ---------- */
  const feedState = {
    query: '',
    filter: 'all'
  };

  const renderFeed = () => {
    const list = document.getElementById('feedList');
    if (!list) return;

    const q = feedState.query.trim().toLowerCase();
    const filter = feedState.filter;

    const filtered = [...dealsSorted]
      .reverse()
      .filter((deal) => {
        if (filter !== 'all' && deal.type !== filter) return false;
        if (!q) return true;
        const haystack = (
          deal.title +
          ' ' +
          deal.note +
          ' ' +
          deal.asset +
          ' ' +
          deal.ticker
        ).toLowerCase();
        return haystack.includes(q);
      });

    list.innerHTML = '';

    if (filtered.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'feed-empty';
      empty.textContent = 'Ничего не найдено. Попробуй изменить запрос или фильтр.';
      list.appendChild(empty);
      return;
    }

    filtered.forEach((deal) => {
      const article = document.createElement('article');
      article.className = 'feed-card';

      const head = document.createElement('div');
      head.className = 'feed-card-head';

      const dayEl = document.createElement('span');
      dayEl.className = 'feed-card-day';
      dayEl.textContent = 'День ' + deal.day;

      const dateEl = document.createElement('span');
      dateEl.className = 'feed-card-date';
      dateEl.textContent = fmtDate(deal.date);

      const tag = document.createElement('span');
      tag.className = 'feed-asset-tag';
      tag.dataset.type = deal.type;
      tag.textContent = deal.asset + ' • ' + fmtMoney(deal.amount);

      head.appendChild(dayEl);
      head.appendChild(dateEl);
      head.appendChild(tag);

      const title = document.createElement('h3');
      title.className = 'feed-card-title';
      title.textContent = deal.title;

      const text = document.createElement('p');
      text.className = 'feed-card-text';
      text.textContent = deal.note;

      article.appendChild(head);
      article.appendChild(title);
      article.appendChild(text);

      list.appendChild(article);
    });
  };

  const initFeedControls = () => {
    const search = document.getElementById('feedSearch');
    const filterChips = document.querySelectorAll('.filter-chips .chip');

    search.addEventListener('input', () => {
      feedState.query = search.value;
      renderFeed();
    });

    filterChips.forEach((chip) => {
      chip.addEventListener('click', () => {
        filterChips.forEach((c) => c.classList.remove('is-active'));
        chip.classList.add('is-active');
        feedState.filter = chip.dataset.filter;
        renderFeed();
      });
    });
  };

  /* ---------- Portfolio table ---------- */
  const renderPortfolio = () => {
    const tbody = document.getElementById('portfolioBody');
    if (!tbody) return;

    // Агрегируем позиции по тикеру
    const positions = {};
    dealsSorted.forEach((deal) => {
      const key = deal.ticker;
      if (!positions[key]) {
        positions[key] = {
          ticker: deal.ticker,
          asset: deal.asset,
          type: deal.type,
          units: 0,
          cost: 0
        };
      }
      positions[key].units += deal.units;
      positions[key].cost += deal.amount;
    });

    const rows = Object.values(positions).map((pos) => {
      const currentPrice = DATA.prices[pos.ticker] ?? 1;
      const currentValue = pos.units * currentPrice;
      const avgPrice = pos.units > 0 ? pos.cost / pos.units : 0;
      const profit = currentValue - pos.cost;
      const profitPct = pos.cost > 0 ? (profit / pos.cost) * 100 : 0;
      return { ...pos, currentPrice, currentValue, avgPrice, profit, profitPct };
    });

    const totalValue = rows.reduce((sum, r) => sum + r.currentValue, 0);

    rows.sort((a, b) => b.currentValue - a.currentValue);

    tbody.innerHTML = '';

    rows.forEach((row) => {
      const tr = document.createElement('tr');

      // Ticker and name
      const tdName = document.createElement('td');
      const wrap = document.createElement('div');
      wrap.className = 'ticker-cell';
      const nameEl = document.createElement('span');
      nameEl.className = 'ticker-name';
      nameEl.textContent = row.ticker;
      const descEl = document.createElement('span');
      descEl.className = 'ticker-desc';
      descEl.textContent = row.asset;
      wrap.appendChild(nameEl);
      wrap.appendChild(descEl);
      tdName.appendChild(wrap);

      // Units
      const tdUnits = document.createElement('td');
      tdUnits.className = 'num';
      tdUnits.textContent = row.units.toLocaleString('ru-RU', {
        minimumFractionDigits: 0,
        maximumFractionDigits: 4
      });

      // Average price
      const tdAvg = document.createElement('td');
      tdAvg.className = 'num';
      tdAvg.textContent = fmtMoneyExact(row.avgPrice);

      // Current value
      const tdValue = document.createElement('td');
      tdValue.className = 'num';
      tdValue.textContent = fmtMoney(row.currentValue);

      // Share
      const tdShare = document.createElement('td');
      tdShare.className = 'num';
      const share = totalValue > 0 ? (row.currentValue / totalValue) * 100 : 0;
      tdShare.textContent = share.toFixed(1) + '%';

      // Profit
      const tdProfit = document.createElement('td');
      tdProfit.className = 'num ' + (row.profit >= 0 ? 'positive' : 'negative');
      tdProfit.textContent =
        (row.profit >= 0 ? '+' : '') + fmtMoney(row.profit) +
        ' (' + fmtPercent(row.profitPct) + ')';

      tr.appendChild(tdName);
      tr.appendChild(tdUnits);
      tr.appendChild(tdAvg);
      tr.appendChild(tdValue);
      tr.appendChild(tdShare);
      tr.appendChild(tdProfit);

      tbody.appendChild(tr);
    });
  };

  /* ---------- Init ---------- */
  const init = () => {
    renderKpi();
    initChartSwitcher();
    renderChart(currentRange);
    renderHeatmap();
    initHeatmapTooltip();
    initCalculator();
    initTabs();
    initFeedControls();
    renderFeed();
    renderPortfolio();
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();