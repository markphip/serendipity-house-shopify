require 'cgi'
require 'liquid'
require 'minitest/autorun'

module SlideshowImageFilters
  def image_url(image, options)
    "//cdn.example.test/#{image.fetch('id')}.jpg?width=#{options.fetch('width')}"
  end

  def color_modify(color, *_args)
    color
  end

  def placeholder_svg_tag(name, css_class)
    %(<svg class="#{css_class}" data-placeholder="#{name}"></svg>)
  end
end

class SlideshowImagesTest < Minitest::Test
  class BlankImage < String
    def blank?
      true
    end
  end

  def image(id, width = 2400, height = 1000)
    { 'id' => id, 'width' => width, 'height' => height, 'alt' => 'Merchant "alt" & detail' }
  end

  def slide(id, desktop: image(id), mobile: nil, type: 'image')
    {
      'id' => id, 'type' => type, 'shopify_attributes' => %(data-shopify-editor-block="#{id}"),
      'settings' => {
        'image' => desktop || BlankImage.new, 'mobile_image' => mobile || BlankImage.new, 'title' => 'Slide title',
        'text' => '<p>Overlay text</p>', 'link' => '/collections/all',
        'button_label' => 'Shop now', 'button_link' => '/pages/shop',
        'video_url' => { 'id' => 'video-123' }, 'mobile_autoplay' => true
      }
    }
  end

  def render_slides(blocks, full_width: true)
    source = File.read(File.expand_path('../sections/slideshow.liquid', __dir__))
    template = Liquid::Template.parse(source.sub(/{% schema %}.*{% endschema %}/m, ''), error_mode: :strict)
    html = template.render!(
      {
        'section' => {
          'id' => 'slideshow', 'blocks' => blocks,
          'settings' => { 'full_width' => full_width, 'autoplay' => true, 'autoplay_speed_range' => 5 }
        }
      },
      filters: [SlideshowImageFilters], strict_filters: true
    )
    assert_empty template.errors
    html
  end

  def tags(html, name)
    html.scan(/<#{name}\b[^>]*>/m).map do |tag|
      tag.scan(/([\w-]+)="([^"]*)"/m).to_h.transform_values { |value| CGI.unescapeHTML(value) }
    end
  end

  def test_first_picture_is_discoverable_with_one_image_and_matching_mobile_source
    html = render_slides([slide(1, mobile: image(2, 1100, 1500))])
    img = tags(html, 'img').fetch(0)
    source = tags(html, 'source').fetch(0)
    assert_equal 1, tags(html, 'img').length
    assert_equal 'eager', img['loading']
    assert_equal 'high', img['fetchpriority']
    assert_match(%r{/1.jpg\?width=900}, img['src'])
    assert_equal '100vw', img['sizes']
    assert_equal '2400', img['width']
    assert_equal '1000', img['height']
    assert_equal 'Merchant "alt" & detail', img['alt']
    assert_equal '(max-width: 700px)', source['media']
    assert_equal '1100', source['width']
    assert_equal '1500', source['height']
    assert_equal [400, 600, 800, 1000, 1100], source['srcset'].scan(/ (\d+)w/).flatten.map(&:to_i)
    [img, source].each do |attrs|
      refute attrs.keys.any? { |key| key.start_with?('data-') }
      assert_equal '100vw', attrs['sizes']
    end
    refute_includes img['class'], 'lazy'
    refute_includes html, '<noscript>'
    assert_includes html, 'padding-bottom: 41.666666666666664%'
    assert_includes html, 'padding-bottom: 136.36363636363637%'
    assert_includes html, 'data-shopify-editor-block="1"'
    assert_includes html, '<h2>Slide title</h2>'
    assert_includes html, '<p>Overlay text</p>'
    assert_includes html, 'href="/collections/all" class="slide__item-image"'
    assert_includes html, 'href="/pages/shop" class="button">Shop now'
  end

  def test_later_slides_keep_both_sources_deferred_and_no_preload_mutation_attributes
    html = render_slides([slide(1), slide(2, mobile: image(3, 800, 1200))])
    first, later = tags(html, 'img')
    mobile = tags(html, 'source').fetch(0)
    assert_equal 'high', first['fetchpriority']
    assert_equal 'slide__image lazyload', later['class']
    assert_match(/\Adata:image/, later['src'])
    assert_includes later['data-srcset'], '/2.jpg?width='
    assert_includes mobile['data-srcset'], '/3.jpg?width='
    %w[srcset fetchpriority loading data-src data-preload data-widths data-sizes].each do |key|
      refute later.key?(key), key
    end
    refute mobile.key?('srcset')
    refute_includes html, '"lazyLoad"'
  end

  def test_small_desktop_image_has_no_duplicate_or_upscaled_candidates_and_uses_site_cap
    html = render_slides([slide(1, desktop: image(1, 600, 400))], full_width: false)
    img = tags(html, 'img').fetch(0)
    assert_equal [400, 600], img['srcset'].scan(/ (\d+)w/).flatten.map(&:to_i)
    assert_equal '(min-width: 1180px) 1180px, 100vw', img['sizes']
    assert_empty tags(html, 'source')
  end

  def test_empty_first_slide_does_not_prioritize_a_hidden_later_image
    html = render_slides([slide(1, desktop: nil), slide(2)])
    assert_includes html, 'placeholder-svg'
    assert_includes html, 'padding-bottom: 40%'
    assert_nil tags(html, 'img').fetch(0)['fetchpriority']
  end

  def test_mobile_only_slide_keeps_desktop_placeholder_without_downloading_mobile_on_desktop
    html = render_slides([slide(1, desktop: nil, mobile: image(2, 350, 500))])
    img = tags(html, 'img').fetch(0)
    assert_match(/\Adata:image/, img['src'])
    assert_match(/\Adata:image/, img['srcset'])
    assert_includes html, 'slide__placeholder'
    assert_equal '//cdn.example.test/2.jpg?width=350 350w', tags(html, 'source').fetch(0)['srcset']
  end

  def test_video_poster_uses_same_responsive_loading_without_changing_video_settings
    html = render_slides([slide(1, type: 'video', mobile: image(2))])
    assert_includes html, 'data-video-id="video-123" data-mobile-autoplay="true"'
    assert_includes html, 'slide__item-video'
    assert_equal 'eager', tags(html, 'img').fetch(0)['loading']
  end

  def test_decorative_image_link_uses_matching_button_label_without_changing_empty_alt
    block = slide(1, desktop: image(1).merge('alt' => ''))
    block['settings'].merge!('link' => '/pages/contact-us', 'button_link' => '/pages/contact-us',
                            'button_label' => 'Contact "us" & visit')
    html = render_slides([block])
    assert_equal '', tags(html, 'img').fetch(0)['alt']
    assert_equal 'Contact "us" & visit', tags(html, 'a').find { |tag| tag['class'] == 'slide__item-image' }['aria-label']
    assert_nil tags(render_slides([slide(1)]), 'a').find { |tag| tag['class'] == 'slide__item-image' }['aria-label']
  end
end
