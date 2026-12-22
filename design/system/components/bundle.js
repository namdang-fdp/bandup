/* @ds-bundle: {"format":4,"namespace":"BandUp","components":[{"name":"Button"},{"name":"LevelBadge"},{"name":"HeroCard"},{"name":"FeedbackCard"}]} */
(function () {
  /* React is looked up when a component renders, not when this file loads. */
  function R() { return window.React; }
  function h() { var r = R(); return r.createElement.apply(r, arguments); }
  function cx() { return Array.prototype.filter.call(arguments, Boolean).join(' '); }

  /* Button: pill, cartoon drop on primary. */
  function Button(props) {
    var variant = props.variant || 'primary';
    var size = props.size || 'md';
    var pop = props.pop !== undefined ? props.pop : (variant === 'primary' || variant === 'on-brand');
    return h('button', {
      type: props.type || 'button',
      className: cx('bu-btn', 'bu-btn--' + variant, size !== 'md' && 'bu-btn--' + size, pop && 'bu-btn--pop', props.className),
      disabled: props.disabled, onClick: props.onClick, 'aria-label': props['aria-label']
    }, props.icon || null, props.children);
  }

  /* LevelBadge: VSTEP level pill, optional /10 score and "ước tính". */
  var LEVEL_LABEL = { B1: 'B1', B2: 'B2', C1: 'C1', none: 'Chưa đạt bậc' };
  function levelFromScore(score) {
    if (score === undefined || score === null) return 'none';
    if (score >= 8.5) return 'C1';
    if (score >= 6) return 'B2';
    if (score >= 4) return 'B1';
    return 'none';
  }
  function LevelBadge(props) {
    var level = props.level || levelFromScore(props.score);
    var label = props.label || LEVEL_LABEL[level];
    var score = (typeof props.score === 'number') ? props.score.toFixed(1) : null;
    return h('span', { className: cx('bu-level', 'bu-level--' + level, props.size === 'lg' && 'bu-level--lg') },
      h('span', null, label),
      score && h('span', { className: 'bu-level__score' }, score),
      props.estimated && h('span', { className: 'bu-level__est' }, props.estimatedLabel || 'ước tính'));
  }

  /* HeroCard: the pink home hero with progress current -> target. */
  function HeroCard(props) {
    var cur = props.current, tgt = props.target;
    var pct = (typeof cur === 'number' && typeof tgt === 'number' && tgt > 0) ? Math.max(4, Math.min(100, (cur / tgt) * 100)) : null;
    if (typeof props.progress === 'number') pct = Math.max(4, Math.min(100, props.progress * 100));
    return h('section', { className: cx('bu-hero', props.className) },
      h('div', null,
        h('h2', { className: 'bu-hero__title' }, props.title),
        props.description && h('p', { className: 'bu-hero__desc' }, props.description),
        (typeof cur === 'number') && h('div', { className: 'bu-hero__scores' },
          h('span', null, props.currentLabel || 'Hiện tại', h('span', { className: 'bu-hero__score' }, cur.toFixed(1))),
          (typeof tgt === 'number') && h('span', null, props.targetLabel || 'Mục tiêu', h('span', { className: 'bu-hero__score' }, tgt.toFixed(1)))),
        pct !== null && h('div', { className: 'bu-hero__track', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': Math.round(pct) },
          h('div', { className: 'bu-hero__fill', style: { width: pct + '%' } })),
        props.meta && props.meta.length && h('div', { className: 'bu-hero__meta' }, props.meta.map(function (m, i) { return h('span', { key: i }, m); })),
        (props.primaryAction || props.secondaryAction) && h('div', { className: 'bu-hero__actions' },
          props.primaryAction && h(Button, { variant: 'on-brand', size: 'lg', onClick: props.primaryAction.onClick, icon: props.primaryAction.icon }, props.primaryAction.label),
          props.secondaryAction && h(Button, { variant: 'on-brand-soft', size: 'lg', onClick: props.secondaryAction.onClick, icon: props.secondaryAction.icon }, props.secondaryAction.label))),
      props.mascotSrc && h('img', { className: 'bu-hero__mascot', src: props.mascotSrc, alt: props.mascotAlt || '' }));
  }

  /* FeedbackCard: the "Biến ý thành câu" result, shown only after submit. */
  function Segment(s, i) {
    if (s.kind === 'keep') return h('mark', { key: i, className: 'bu-mark bu-mark--keep' }, s.text);
    if (s.kind === 'fix') return h('span', { key: i }, h('span', { className: 'bu-mark__old' }, s.text), ' ', h('span', { className: 'bu-mark__new' }, s.fix));
    if (s.kind === 'gap') return h('mark', { key: i, className: 'bu-mark bu-mark--gap' }, h('span', { className: 'bu-mark__vi' }, s.text + ' → '), h('b', null, s.fix));
    return h('span', { key: i }, s.text);
  }
  function Sample(sample, upgrade) {
    return h('div', { className: cx('bu-fb__sample', upgrade && 'bu-fb__sample--up') },
      h('div', null, h(LevelBadge, { level: sample.level })),
      h('p', { className: 'bu-fb__en' }, sample.en),
      sample.vi && h('p', { className: 'bu-fb__vi' }, sample.vi),
      sample.note && h('p', { className: 'bu-fb__note' }, h('b', null, 'Giải thích: '), sample.note));
  }
  function FeedbackCard(props) {
    var init = {};
    (props.missing || []).forEach(function (m) { if (m.saved) init[m.en] = true; });
    var st = R().useState(init), saved = st[0], setSaved = st[1];
    function save(m) {
      if (saved[m.en]) return;
      var next = Object.assign({}, saved); next[m.en] = true; setSaved(next);
      if (props.onSave) props.onSave(m);
    }
    return h('article', { className: cx('bu-fb', props.className) },
      h('div', { className: 'bu-fb__head' },
        props.mascotSrc && h('img', { className: 'bu-fb__bu', src: props.mascotSrc, alt: '' }),
        h('p', { className: 'bu-fb__praise' }, props.praise)),
      props.segments && h('div', null,
        h('p', { className: 'bu-fb__label' }, props.attemptLabel || 'Câu của bạn'),
        h('p', { className: 'bu-fb__attempt' }, props.segments.map(Segment))),
      props.sample && h('div', null, h('p', { className: 'bu-fb__label' }, props.sampleLabel || 'Câu mẫu ở bậc mục tiêu'), Sample(props.sample, false)),
      props.upgrade && h('div', null, h('p', { className: 'bu-fb__label' }, props.upgradeLabel || 'Nâng thêm một bậc'), Sample(props.upgrade, true)),
      props.missing && props.missing.length && h('div', null,
        h('p', { className: 'bu-fb__label' }, props.missingLabel || 'Từ bạn còn thiếu'),
        h('div', { className: 'bu-fb__chips' }, props.missing.map(function (m) {
          var done = !!saved[m.en];
          return h('span', { key: m.en, className: 'bu-chip' },
            h('span', { className: 'bu-chip__vi' }, m.vi), h('span', null, m.en),
            h('button', { type: 'button', className: 'bu-chip__btn', 'aria-pressed': done ? 'true' : 'false', onClick: function () { save(m); } }, done ? 'Đã lưu ✓' : '+ Lưu'));
        }))));
  }

  window.BandUp = { Button: Button, LevelBadge: LevelBadge, HeroCard: HeroCard, FeedbackCard: FeedbackCard, levelFromScore: levelFromScore };
})();
