const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../snippets/youtube-preview.liquid'), 'utf8');
const script = source.match(/{% javascript %}([\s\S]*?){% endjavascript %}/)[1];

function setup(href) {
  const listeners = {};
  const link = {
    href,
    attributes: { 'aria-label': 'Play Painting tutorial' },
    getAttribute(name) { return this.attributes[name]; },
    setAttribute(name, value) { this.attributes[name] = value; },
    addEventListener(name, callback) { listeners[name] = callback; },
    click() { listeners.click({ preventDefault() {} }); },
  };
  class Element {
    querySelector() { return link; }
    replaceChildren(child) { this.player = child; }
  }
  let Component;
  const errors = [];
  const registry = {
    get() { return Component; },
    define(name, value) { Component = value; },
  };
  const context = vm.createContext({
    HTMLElement: Element, customElements: registry, URL,
    console: { error(message) { errors.push(message); } },
    document: {
      createElement(tag) {
        assert.equal(tag, 'iframe');
        return { focus() { this.focused = true; } };
      },
    },
  });
  vm.runInContext(script, context);
  const component = new Component();
  component.connectedCallback();
  return { component, link, listeners, errors, context };
}

test('creates no player until activation and preserves privacy host and playback options', () => {
  const { component, link } = setup('https://www.youtube-nocookie.com/embed/_9VUPq3SxOc?start=42&end=80&rel=0&loop=1&playlist=_9VUPq3SxOc');
  assert.equal(component.player, undefined);
  assert.equal(link.attributes.role, 'button');
  link.click();
  const player = component.player;
  const url = new URL(player.src);
  assert.equal(url.host, 'www.youtube-nocookie.com');
  assert.equal(url.pathname, '/embed/_9VUPq3SxOc');
  for (const [key, value] of Object.entries({ start: '42', end: '80', rel: '0', loop: '1', playlist: '_9VUPq3SxOc', autoplay: '1', vq: '720' })) {
    assert.equal(url.searchParams.get(key), value);
  }
  assert.equal(player.allowFullscreen, true);
  assert.match(player.allow, /fullscreen/);
  assert.equal(player.title, 'Play Painting tutorial');
  assert.equal(player.focused, true);
});

test('normalizes watch and short links and starts at the requested time', () => {
  for (const href of [
    'https://www.youtube.com/watch?v=_9VUPq3SxOc&t=1m30s&cc_load_policy=1',
    'https://youtu.be/_9VUPq3SxOc?t=90&cc_load_policy=1',
  ]) {
    const { component, link } = setup(href);
    link.click();
    const url = new URL(component.player.src);
    assert.equal(url.pathname, '/embed/_9VUPq3SxOc');
    assert.equal(url.searchParams.get('start'), '90');
    assert.equal(url.searchParams.get('cc_load_policy'), '1');
    assert.equal(url.searchParams.has('v'), false);
  }
});

test('Space activates a preview, multiple previews remain independent, and reconnect is idempotent', () => {
  const first = setup('https://www.youtube.com/embed/_9VUPq3SxOc?autoplay=0&start=20&t=90');
  const second = setup('https://www.youtube.com/embed/eFgvtxFJ3yM');
  const originalListener = first.listeners.click;
  first.component.connectedCallback();
  assert.equal(first.listeners.click, originalListener);
  let prevented = false;
  first.listeners.keydown({ key: ' ', preventDefault() { prevented = true; } });
  assert.equal(prevented, true);
  assert.ok(first.component.player);
  assert.equal(new URL(first.component.player.src).searchParams.get('start'), '20');
  assert.equal(second.component.player, undefined);
  second.link.click();
  assert.match(second.component.player.src, /eFgvtxFJ3yM/);
  vm.runInContext(script, first.context);
});

test('modified clicks retain the direct-link behavior and invalid URLs log an error without a player', () => {
  const valid = setup('https://www.youtube.com/embed/_9VUPq3SxOc');
  valid.listeners.click({ metaKey: true, preventDefault() { assert.fail('modified click intercepted'); } });
  assert.equal(valid.component.player, undefined);
  for (const href of [
    'https://www.youtube.com.evil.test/embed/_9VUPq3SxOc',
    'https://www.youtube.com/embed/invalid',
    'javascript:alert(1)',
  ]) {
    const { component, link, errors } = setup(href);
    assert.equal(component.player, undefined);
    assert.equal(link.attributes.role, undefined);
    assert.equal(errors.length, 1);
  }
});
