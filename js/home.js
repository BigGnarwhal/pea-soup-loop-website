import { firstLoop } from './core.js'
import { Widget } from './widget.js'
new Widget(document.querySelector('#play'), { loop: firstLoop, show: ['layers', 'pages', 'mood', 'edit'] })
