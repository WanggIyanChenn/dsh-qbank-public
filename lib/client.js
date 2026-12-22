window.__ModuleLoader__.load({
  id: 'dsh-qbank',
  factory: (require) => {
    const React = require('react')
    const h = React.createElement
    const PANEL = 'dsh-qbank'
    const SRC = '/dsh-qbank/'
    const LABEL = { zh: '题库线', en: 'QBank' }

    function BookIcon(props) {
      const size = (props && props.size) || 18
      return h('svg', {
        width: size, height: size, viewBox: '0 0 24 24', fill: 'none',
        stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round',
      },
      h('path', { d: 'M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5z' }),
      h('path', { d: 'M8 7h8M8 10.5h6M4 18.5A2.5 2.5 0 0 1 6.5 16H20' }))
    }

    function apply(ctx) {
      let lang = /^en\b/i.test(navigator.language) ? 'en' : 'zh'
      ctx.inject(['locale'], (c) => {
        const push = (snap) => { lang = snap.active === 'en' ? 'en' : 'zh' }
        push(c.locale.getSnapshot())
        c.on('locale/change', push)
      })
      function Panel() {
        return h('iframe', {
          src: `${SRC}?lang=${lang}`,
          title: LABEL[lang],
          style: { width: '100%', height: '100%', border: 0, display: 'block' },
        })
      }
      ctx.slots.inject('sidebar.panellist', () =>
        ctx.slots.register({ name: 'sidebar.panellist', id: PANEL, order: 9, label: () => LABEL[lang] }, BookIcon))
      ctx.slots.inject('main', () => ctx.slots.register({ name: 'main', key: PANEL }, Panel))
    }

    return { isPlugin: true, inject: ['slots'], apply }
  },
})
