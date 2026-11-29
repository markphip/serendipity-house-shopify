require 'cgi'
require 'liquid'
require 'minitest/autorun'

module ProductImageFilters
  def img_url(image, size)
    "//cdn.example.test/#{image.fetch('id')}_#{size}.jpg"
  end

  def image_url(image, options)
    "//cdn.example.test/#{image.fetch('id')}.jpg?width=#{options.fetch('width')}"
  end
end

class ProductImageFileSystem
  def read_template_file(name)
    raise Liquid::FileSystemError, 'Invalid snippet name' unless name.match?(/\A[a-z0-9-]+\z/)

    File.read(File.expand_path("../snippets/#{name}.liquid", __dir__))
  end
end

class ProductPrimaryImagesTest < Minitest::Test
  ROOT = File.expand_path('..', __dir__)

  def setup
    Liquid::Template.file_system = ProductImageFileSystem.new
    @first = image(1)
    @second = image(2, 720, 960)
  end

  def image(id, width = 1200, height = 800)
    {
      'id' => id, 'media_type' => 'image', 'width' => width, 'height' => height,
      'aspect_ratio' => width.to_f / height, 'position' => id,
      'alt' => 'Merchant "alt" & detail'
    }
  end

  def render_gallery(media, selected: nil, section: 'product-template', placement: 'side')
    product = {
      'media' => media, 'images' => media.select { |item| item['media_type'] == 'image' },
      'featured_media' => media.first,
      'selected_or_first_available_variant' => { 'featured_media' => selected }
    }
    source = File.read("#{ROOT}/sections/#{section}.liquid")
    invocation = source.match(/{% include 'product-featured-image'.*?%}/).to_s
    template = Liquid::Template.parse(
      "{% assign current_variant = product.selected_or_first_available_variant %}#{invocation}",
      error_mode: :strict
    )
    template.render!(
      {
        'product' => product,
        'section' => { 'id' => section, 'settings' => { 'thumbnails_placement' => placement } }
      },
      filters: [ProductImageFilters]
    )
  end

  def images(html)
    html.gsub(/<noscript>.*?<\/noscript>/m, '').scan(/<img\b[^>]*>/m).map do |tag|
      tag.scan(/([\w-]+)="([^"]*)"/m).to_h.transform_values { |value| CGI.unescapeHTML(value) }
    end
  end

  def assert_primary(image, id)
    assert_equal id.to_s, image['data-id']
    assert_equal 'eager', image['loading']
    assert_equal 'high', image['fetchpriority']
    assert_match(%r{\A//cdn\.example\.test/#{id}\.jpg\?width=}, image['src'])
    %w[class data-src data-srcset data-sizes data-widths].each { |key| refute image.key?(key) }
    assert_equal 'Merchant "alt" & detail', image['alt']
    assert_includes image['sizes'], 'calc(100vw - 40px)'
  end

  def assert_lazy(image)
    assert_equal 'lazyload', image['class']
    assert_match(/\Adata:image/, image['src'])
    assert_includes image['data-src'], '{width}'
    assert_equal 'auto', image['data-sizes']
    %w[srcset sizes loading fetchpriority data-product-image-sizes].each { |key| refute image.key?(key) }
  end

  def test_single_image_is_native_with_unique_candidates_and_dimensions
    html = render_gallery([@first])
    rendered = images(html)
    assert_equal 1, rendered.length
    assert_primary rendered.first, 1
    assert_equal '1200', rendered.first['width']
    assert_equal '800', rendered.first['height']
    widths = rendered.first['srcset'].scan(/ (\d+)w/).flatten.map(&:to_i)
    assert_equal [85, 100, 200, 295, 394, 590, 720, 800, 1200], widths
    refute_includes html, '<img src="//cdn.example.test/1_590x.jpg"'
    refute_includes rendered.first['sizes'], '48.6111vw'
  end

  def test_secondary_images_remain_lazy_in_both_product_sections
    %w[product-template product-preorder-template].each do |section|
      rendered = images(render_gallery([@first, @second], section: section))
      assert_primary rendered.first, 1
      assert_lazy rendered.last
      assert_includes rendered.first['sizes'], '48.6111vw'
      assert_equal 1, rendered.count { |item| item['fetchpriority'] == 'high' }
    end
  end

  def test_selected_variant_image_is_prioritized_instead_of_first_media
    %w[product-template product-preorder-template].each do |section|
      html = render_gallery([@first, @second], selected: @second, section: section)
      rendered = images(html)
      assert_lazy rendered.first
      assert_primary rendered.last, 2
      assert_match(/data-initial-image.*?data-image-id="2"/m, html)
      assert_equal '720', rendered.last['width']
      assert_equal '960', rendered.last['height']
      assert rendered.last['srcset'].scan(/ (\d+)w/).flatten.all? { |width| width.to_i <= 720 }
    end
  end

  def test_small_image_and_below_thumbnails_use_intrinsic_width_cap
    rendered = images(render_gallery([image(3, 100, 150), @second], placement: 'below')).first
    assert_equal [85, 100], rendered['srcset'].scan(/ (\d+)w/).flatten.map(&:to_i)
    assert_includes rendered['sizes'], 'min(100px, 676px)'
    refute_includes rendered['sizes'], '48.6111vw'
  end

  def test_featured_product_section_keeps_existing_lazy_behavior
    images(render_gallery([@first, @second], section: 'featured-product')).each do |item|
      assert_lazy item
    end
  end

  def test_initial_non_image_media_does_not_prioritize_hidden_image
    video = { 'id' => 3, 'media_type' => 'external_video', 'aspect_ratio' => 1.5 }
    rendered = images(render_gallery([video, @first]))
    assert_equal 1, rendered.length
    assert_lazy rendered.first
  end
end
