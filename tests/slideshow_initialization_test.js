const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');
const vm = require('node:vm');

for (const asset of ['theme.js', 'theme.min.js']) {
  const source = fs.readFileSync(`${__dirname}/../assets/${asset}`, 'utf8');
  const start = source.search(/StyleHatch\.Slideshow\s*=/);
  const next = source.indexOf('StyleHatch.HeroVideoSection', start);
  const slideshow = source.slice(start, next).replace(/;\s*\/\*\*[\s\S]*$/, ';').replace(/,\s*$/, ';');

  function setup({ count = 1, video = false, designMode = false, width = 1280, mobileAutoplay = false } = {}) {
    const calls = [];
    const options = { autoPlay: 5000, wrapAround: true, pageDots: true, prevNextButtons: true };
    let active = false;
    let placeholder = true;
    let touchTarget = true;
    const poster = {
      YTPlayer: settings => calls.push(['video', settings]),
      removeData() { return this; },
      removeClass() { return this; }
    };
    const videoSlide = {
      find: () => poster,
      data: name => ({ 'video-id': 'youtube-id', 'mobile-autoplay': mobileAutoplay })[name]
    };
    const videos = {
      length: video ? 1 : 0,
      each: callback => { if (video) callback.call(videoSlide); },
      removeData: poster.removeData,
      removeClass: poster.removeClass
    };
    const carousel = {
      find: selector => {
        assert.equal(selector, '.slide__item', 'initialization must not mutate image sources or lazy classes');
        return { length: count };
      },
      data: name => name === 'flickity-options' ? options : active,
      flickity: (...args) => {
        calls.push(args);
        if (typeof args[0] === 'object') active = true;
        if (args[0] === 'destroy') active = false;
        return carousel;
      },
      removeAttr: name => {
        assert.equal(name, 'data-flickity-options');
        touchTarget = false;
      },
      parent: () => ({
        find: selector => {
          assert.equal(selector, '.flickity-page-dots.placeholder');
          return { remove: () => { placeholder = false; } };
        }
      })
    };
    const block = {
      closest: () => carousel,
      data: () => 1
    };
    const container = {
      find: selector => ({
        '.slideshow-carousel': carousel,
        '.slide__item-video': videos,
        '.slide__item-video .slide__item-image': videos
      })[selector]
    };
    const window = {};
    const windowWrapper = { width: () => width, off: () => {}, trigger: () => {} };
    const $ = value => {
      if (value === window) return windowWrapper;
      if (typeof value !== 'string') return value;
      return value.startsWith('#block-') ? block : container;
    };
    const context = { StyleHatch: { largeMobile: 700 }, Shopify: { designMode }, window, $, e: $ };
    vm.runInNewContext(slideshow, context);
    const api = context.StyleHatch.Slideshow;
    api.init(container);
    return { api, calls, options, isPlaceholder: () => placeholder, isTouchTarget: () => touchTarget };
  }

  test(`${asset}: single image skips carousel and removes placeholder and swipe interception`, () => {
    const state = setup();
    assert.deepEqual(state.calls, []);
    assert.equal(state.isPlaceholder(), false);
    assert.equal(state.isTouchTarget(), false);
    const event = { detail: { blockId: 1, sectionId: 'slideshow' } };
    state.api.blockSelect(event);
    state.api.blockDeselect(event);
    state.api.unload(event);
    assert.deepEqual(state.calls, []);
  });

  test(`${asset}: multiple slides retain options, editor selection and teardown`, () => {
    const state = setup({ count: 3 });
    assert.equal(state.calls[0][0], state.options);
    assert.equal(state.isTouchTarget(), true);
    const event = { detail: { blockId: 2, sectionId: 'slideshow' } };
    state.api.blockSelect(event);
    state.api.blockDeselect(event);
    state.api.unload(event);
    assert.deepEqual(state.calls.slice(1), [
      ['pausePlayer'], ['select', 1, true, true], ['unpausePlayer'], ['destroy']
    ]);
  });

  test(`${asset}: single image keeps Flickity in the theme editor`, () => {
    const state = setup({ designMode: true });
    assert.equal(state.calls[0][0], state.options);
    assert.equal(state.isPlaceholder(), false);
  });

  test(`${asset}: video slides retain Flickity and desktop/mobile autoplay policy`, () => {
    const desktop = setup({ video: true });
    assert.equal(desktop.calls[0][0], desktop.options);
    assert.equal(desktop.calls[1][0], 'video');
    assert.equal(desktop.calls[1][1].videoId, 'youtube-id');
    assert.equal(desktop.calls[1][1].playerVars.playsinline, 0);
    const mobile = setup({ video: true, width: 390 });
    assert.equal(mobile.calls.length, 1);
    const autoplay = setup({ video: true, width: 390, mobileAutoplay: true });
    assert.equal(autoplay.calls[1][1].playerVars.playsinline, 1);
  });
}
