const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(`${__dirname}/../assets/theme.js`, 'utf8');
const start = source.indexOf("$imageSlider.on('fullscreenChange.flickity', function (");
const end = source.indexOf('\n            });', start) + '\n            });'.length;
const handlerSource = source.slice(start, end);

test('fullscreen expands native responsive sizes and restores them without changing sources', () => {
  const attributes = {
    width: '2400',
    sizes: '(min-width: 1220px) 676px, calc(100vw - 40px)',
    src: '/product.jpg?width=590',
    srcset: '/product.jpg?width=590 590w, /product.jpg?width=2400 2400w'
  };
  attributes['data-product-image-sizes'] = attributes.sizes;
  const original = { ...attributes };
  const image = {
    getAttribute: name => attributes[name],
    setAttribute: (name, value) => { attributes[name] = value; }
  };
  let handler;
  let autosizeChecks = 0;
  let fullscreen = false;
  const slider = {
    on: (name, callback) => { handler = callback; },
    find: selector => {
      assert.equal(selector, 'img[data-product-image-sizes]');
      return { each: callback => callback.call(image) };
    },
    parent: () => ({
      addClass: () => { fullscreen = true; },
      removeClass: () => { fullscreen = false; }
    })
  };
  vm.runInNewContext(handlerSource, {
    $imageSlider: slider,
    lazySizes: { autoSizer: { checkElems: () => { autosizeChecks++; } } }
  });
  handler(null, true);
  assert.equal(attributes.sizes, '2400px');
  assert.equal(fullscreen, true);
  assert.equal(autosizeChecks, 1);
  assert.equal(attributes.src, original.src);
  assert.equal(attributes.srcset, original.srcset);
  handler(null, false);
  assert.deepEqual(attributes, original);
  assert.equal(fullscreen, false);
});

test('the shipped asset contains the same gallery handler as the readable source', () => {
  const shipped = fs.readFileSync(`${__dirname}/../assets/theme.min.js`, 'utf8');
  const shippedHandler = handlerSource.replaceAll('$imageSlider', 't')
    .split('\n').map(line => line.trim()).join(' ').slice(0, -1);
  assert.ok(shipped.includes(shippedHandler));
});
