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

  /* ---------- Payout helpers ---------- */
  const PAYOUT_LABELS = {
    dividend: 'Дивиденды',
    coupon: 'Купон',
    other: 'Выплата'
  };

  const hasPayout = (entry) => !!(entry && entry.payout && entry.payout.amount);

  const payoutAmount = (entry) =>
    hasPayout(entry) ? entry.payout.amount : 0;

  const fmtPayout = (payout) => {
    if (!payout || !payout.amount) return '';
    const label = PAYOUT_LABELS[payout.kind] || PAYOUT_LABELS.other;
    return label + ' • ' + fmtMoney(payout.amount);
  };

  /* ---------- Diary sorted ---------- */
  const diarySorted = [...DATA.diary].sort((a, b) => a.date.localeCompare(b.date));

  /* ---------- History (накопленные показатели по дням) ---------- */
  const history = (() => {
    let invested = 0;
    return diarySorted.map((entry) => {
      invested += entry.deposit;
      return {
        day: entry.day,
        date: entry.date,
        invested,
        value: entry.portfolioValue,
        entry
      };
    });
  })();

  /* ---------- KPI ---------- */
  const renderKpi = () => {
    const totalInvested = diarySorted.reduce((sum, d) => sum + d.deposit, 0);
    const totalPayouts = diarySorted.reduce((sum, d) => sum + payoutAmount(d), 0);
    const lastValue = diarySorted.length
      ? diarySorted[diarySorted.length - 1].portfolioValue
      : totalInvested;

    const start = parseDate(DATA.startDate);
    const lastDate = diarySorted.length
      ? parseDate(diarySorted[diarySorted.length - 1].date)
      : start;
    const today = new Date();
    const refDate = lastDate > today ? lastDate : today;

    const dayNumber = Math.max(1, diffDays(start, refDate) + 1);

    const profit = lastValue - totalInvested;
    const profitPct = totalInvested > 0 ? (profit / totalInvested) * 100 : 0;

    document.getElementById('kpi-day').textContent = dayNumber;
    document.getElementById('kpi-day-hint').textContent =
      'с ' + fmtDate(DATA.startDate);

    document.getElementById('kpi-invested').textContent = fmtMoney(totalInvested);
    document.getElementById('kpi-portfolio').textContent = fmtMoney(lastValue);

    const profitEl = document.getElementById('kpi-profit');
    profitEl.textContent = (profit > 0 ? '+' : '') + fmtMoney(profit);

    const pctEl = document.getElementById('kpi-profit-pct');
    pctEl.textContent = fmtPercent(profitPct) + ' к вложенному';

    profitEl.classList.remove('kpi-profit-up', 'kpi-profit-down');
    if (profit > 0) profitEl.classList.add('kpi-profit-up');
    else if (profit < 0) profitEl.classList.add('kpi-profit-down');

    const payoutsEl = document.getElementById('kpi-payouts');
    if (payoutsEl) payoutsEl.textContent = fmtMoney(totalPayouts);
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

  /* ---------- Sponsored ad card ---------- */
  const createAdCard = (ad) => {
    const card = document.createElement('article');
    card.className = 'feed-card feed-card-ad';
    card.dataset.adId = ad.id || '';

    const link = document.createElement('a');
    link.className = 'ad-link';
    link.href = ad.href || '#';
    link.target = '_blank';
    link.rel = 'noopener sponsored';
    link.setAttribute('aria-label', 'Реклама: ' + (ad.title || ad.sponsor || ''));

    if (ad.type === 'video' && ad.video) {
      const video = document.createElement('video');
      video.className = 'ad-media';
      video.src = ad.video;
      if (ad.poster) video.poster = ad.poster;
      video.muted = true;
      video.loop = true;
      video.playsInline = true;
      video.autoplay = true;
      video.preload = 'metadata';
      link.appendChild(video);
    } else if (ad.image) {
      const img = document.createElement('img');
      img.className = 'ad-media';
      img.src = ad.image;
      img.alt = ad.title || 'Реклама';
      img.loading = 'lazy';
      link.appendChild(img);
    }

    const body = document.createElement('div');
    body.className = 'ad-body';

    const sponsor = document.createElement('span');
    sponsor.className = 'ad-sponsor';
    sponsor.textContent = 'Спонсор: ' + (ad.sponsor || 'реклама');
    body.appendChild(sponsor);

    if (ad.title) {
      const title = document.createElement('p');
      title.className = 'ad-title';
      title.textContent = ad.title;
      body.appendChild(title);
    }

    if (ad.subtitle) {
      const sub = document.createElement('p');
      sub.className = 'ad-subtitle';
      sub.textContent = ad.subtitle;
      body.appendChild(sub);
    }

    link.appendChild(body);
    card.appendChild(link);

    const mark = document.createElement('span');
    mark.className = 'ad-mark';
    mark.textContent = 'Реклама' + (ad.erid ? ' • erid: ' + ad.erid : '');
    card.appendChild(mark);

    return card;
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

    const filtered = [...diarySorted]
      .reverse()
      .filter((entry) => {
        if (filter === 'payout') return hasPayout(entry);
        if (filter === 'deposit') return entry.deposit > 0;
        if (!q) return true;
        const haystack = (
          entry.title +
          ' ' +
          (entry.note || '') +
          (hasPayout(entry) ? ' ' + (PAYOUT_LABELS[entry.payout.kind] || PAYOUT_LABELS.other) : '')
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

    const ads = Array.isArray(window.INVESTUDENT_ADS) ? window.INVESTUDENT_ADS : [];
    const showAds = filter === 'all' && !q;

    filtered.forEach((entry, idx) => {
      const article = document.createElement('article');
      article.className = 'feed-card';

      const head = document.createElement('div');
      head.className = 'feed-card-head';

      const dayEl = document.createElement('span');
      dayEl.className = 'feed-card-day';
      dayEl.textContent = 'День ' + entry.day;

      const dateEl = document.createElement('span');
      dateEl.className = 'feed-card-date';
      dateEl.textContent = fmtDate(entry.date);

      const tagsWrap = document.createElement('div');
      tagsWrap.className = 'feed-card-tags';

      if (hasPayout(entry)) {
        const payoutTag = document.createElement('span');
        payoutTag.className = 'feed-payout-tag';
        payoutTag.dataset.kind = entry.payout.kind || 'other';
        payoutTag.textContent = fmtPayout(entry.payout);
        tagsWrap.appendChild(payoutTag);
      }

      if (entry.deposit > 0) {
        const depositTag = document.createElement('span');
        depositTag.className = 'feed-asset-tag';
        depositTag.dataset.type = 'deposit';
        depositTag.textContent = '+' + fmtMoney(entry.deposit);
        tagsWrap.appendChild(depositTag);
      }

      head.appendChild(dayEl);
      head.appendChild(dateEl);
      head.appendChild(tagsWrap);

      const title = document.createElement('h3');
      title.className = 'feed-card-title';
      title.textContent = entry.title;

      const text = document.createElement('p');
      text.className = 'feed-card-text';
      text.textContent = entry.note || '';

      article.appendChild(head);
      article.appendChild(title);
      article.appendChild(text);

      list.appendChild(article);

      // Спонсорский блок после указанной карточки (только в общей ленте)
      if (showAds) {
        ads.forEach((ad) => {
          if (ad && ad.enabled && ad.position === idx) {
            list.appendChild(createAdCard(ad));
          }
        });
      }
    });
  };

  const initFeedControls = () => {
    const search = document.getElementById('feedSearch');
    const filterChips = document.querySelectorAll('.filter-chips .chip');

    if (search) {
      search.addEventListener('input', () => {
        feedState.query = search.value;
        renderFeed();
      });
    }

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
  const portfolioState = {
    filter: 'all'
  };

  const renderPortfolio = () => {
    const tbody = document.getElementById('portfolioBody');
    if (!tbody) return;

    const filter = portfolioState.filter;

    const rows = DATA.positions
      .filter((pos) => filter === 'all' || pos.type === filter)
      .map((pos) => ({
        ticker: pos.ticker,
        asset: pos.asset,
        type: pos.type,
        units: pos.units,
        value: pos.value,
        price: pos.price
      }));

    const totalValue = rows.reduce((sum, r) => sum + r.value, 0);

    rows.sort((a, b) => b.value - a.value);

    tbody.innerHTML = '';

    if (rows.length === 0) {
      const tr = document.createElement('tr');
      const td = document.createElement('td');
      td.colSpan = 5;
      td.className = 'portfolio-empty';
      td.textContent = 'В этой категории пока нет активов.';
      tr.appendChild(td);
      tbody.appendChild(tr);
      return;
    }

    rows.forEach((row) => {
      const tr = document.createElement('tr');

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

      const tdUnits = document.createElement('td');
      tdUnits.className = 'num';
      tdUnits.textContent = row.units.toLocaleString('ru-RU', {
        minimumFractionDigits: 0,
        maximumFractionDigits: 4
      });

      const tdPrice = document.createElement('td');
      tdPrice.className = 'num';
      tdPrice.textContent = fmtMoneyExact(row.price);

      const tdValue = document.createElement('td');
      tdValue.className = 'num';
      tdValue.textContent = fmtMoney(row.value);

      const tdShare = document.createElement('td');
      tdShare.className = 'num';
      const share = totalValue > 0 ? (row.value / totalValue) * 100 : 0;
      tdShare.textContent = share.toFixed(1) + '%';

      tr.appendChild(tdName);
      tr.appendChild(tdUnits);
      tr.appendChild(tdPrice);
      tr.appendChild(tdValue);
      tr.appendChild(tdShare);

      tbody.appendChild(tr);
    });
  };

  const initPortfolioControls = () => {
    const chips = document.querySelectorAll('.portfolio-controls .chip');
    chips.forEach((chip) => {
      chip.addEventListener('click', () => {
        chips.forEach((c) => c.classList.remove('is-active'));
        chip.classList.add('is-active');
        portfolioState.filter = chip.dataset.portfolioFilter;
        renderPortfolio();
      });
    });
  };

  /* ---------- Init ---------- */
  const init = () => {
    renderKpi();
    initChartSwitcher();
    renderChart(currentRange);
    initTabs();
    initFeedControls();
    initPortfolioControls();
    renderFeed();
    renderPortfolio();
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
