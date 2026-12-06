require 'cgi'
require 'json'
require 'liquid'
require 'minitest/autorun'

module HomepageSeoFilters
  def t(key)
    key == 'heading' ? 'Creative Craft Supplies, Furniture Paint & Home Décor' : key
  end

  def img_url(_image, size)
    "//cdn.example.test/image_#{size}.jpg"
  end
end

class HomepageSeoTest < Minitest::Test
  ROOT = File.expand_path('..', __dir__)

  class Blank < String
    def blank?
      true
    end
  end

  class SnippetFileSystem
    def read_template_file(name)
      raise Liquid::FileSystemError, "Unexpected snippet: #{name}" unless name == 'theme-rias'

      File.read(File.join(ROOT, 'snippets', "#{name}.liquid"))
    end
  end

  def source(path)
    File.read(File.join(ROOT, path)).sub(/{% schema %}.*{% endschema %}/m, '')
        .sub(/{% stylesheet %}.*{% endstylesheet %}/m, '')
  end

  def render(source, values)
    Liquid::Template.file_system = SnippetFileSystem.new
    template = Liquid::Template.parse(source, error_mode: :strict)
    html = template.render!(values, filters: [HomepageSeoFilters], strict_filters: true)
    assert_empty template.errors
    html
  end

  def test_homepage_has_one_text_heading_and_header_logo_has_none
    settings = JSON.parse(File.read(File.join(ROOT, 'config/settings_data.json')).sub(%r{\A/\*.*?\*/}m, ''))['current']
    intro = settings['sections']['homepage_intro']
    assert_equal 'homepage_intro', settings['content_for_index'][1]
    blocks = intro['block_order'].map do |id|
      block = intro['blocks'][id]
      block.merge('shopify_attributes' => "data-block=\"#{id}\"",
                  'settings' => block['settings'].merge('collection' => {
                    'title' => 'Collection title', 'url' => "/collections/#{block['settings']['collection']}"
                  }))
    end
    html = render(source('sections/homepage-intro.liquid'), {
      'request' => { 'page_type' => 'index' }, 'section' => intro.merge('blocks' => blocks)
    })
    assert_equal [intro['settings']['title']], html.scan(/<h1>(.*?)<\/h1>/m).flatten.map { |text| CGI.unescapeHTML(text) }
    assert_equal 5, html.scan(/<a href="\/collections\//).size
    blocks.each do |block|
      assert_includes html, block['shopify_attributes']
      assert_includes html, CGI.escapeHTML(block['settings']['title'])
    end
    logo = source('sections/header.liquid').split('<div class="logo-contain">', 2).last.split('<nav', 2).first
    %w[index product].each do |page_type|
      logo_html = render(logo, {
        'template' => { 'name' => page_type }, 'section' => { 'settings' => {} },
        'routes' => { 'root_url' => '/' }, 'shop' => { 'name' => 'Serendipity House LLC' }
      })
      refute_includes logo_html, '<h1'
      assert_includes logo_html, 'class="site-logo '
      assert_includes logo_html, '<a href="/">Serendipity House LLC</a>'
    end
  end

  def test_empty_heading_and_link_label_use_defaults_and_unselected_collections_are_not_links
    html = render(source('sections/homepage-intro.liquid'), {
      'request' => { 'page_type' => 'index' },
      'section' => {
        'settings' => { 'title' => '', 'alignment' => 'left' },
        'blocks' => [
          { 'settings' => { 'collection' => { 'title' => 'Paper & Stencils', 'url' => '/collections/paper' }, 'title' => '' } },
          { 'settings' => { 'collection' => Blank.new, 'title' => 'Unselected' } }
        ]
      }
    })
    assert_equal 1, html.scan('<h1>').size
    assert_includes html, 'Creative Craft Supplies, Furniture Paint &amp; Home Décor'
    assert_includes html, '>Paper &amp; Stencils</a>'
    refute_includes html, 'Unselected'
    refute_includes render(source('sections/homepage-intro.liquid'), { 'request' => { 'page_type' => 'product' } }), '<h1'
  end

  def test_shopify_metadata_is_authoritative_on_homepage_and_other_page_suffix_is_preserved
    metadata = source('layout/theme.liquid')[/<title>.*?<\/title>.*?{%- endif -%}/m]
    title = 'Serendipity House | DIY Paint, IOD & Craft Supplies'
    description = 'Shop Iron Orchid Designs, furniture paint, decoupage papers and creative craft supplies online, or visit Serendipity House in Spofford, NH.'
    values = { 'page_title' => title, 'page_description' => description, 'current_page' => 1,
               'template' => { 'name' => 'index' }, 'shop' => { 'name' => 'Serendipity House LLC' } }
    html = render(metadata, values)
    assert_equal title, CGI.unescapeHTML(html[/<title>(.*?)<\/title>/m, 1]).strip
    assert_equal description, CGI.unescapeHTML(html[/name="description" content="([^"]*)"/, 1])
    html = render(metadata, values.merge('page_title' => 'Paint Brushes', 'template' => { 'name' => 'collection' }))
    assert_equal 'Paint Brushes &ndash; Serendipity House LLC', html[/<title>(.*?)<\/title>/m, 1].strip
  end

  def test_gallery_and_featured_row_use_merchant_alt_then_opt_in_fallback_and_preserve_decorative_empty_alt
    image = { 'width' => 600, 'height' => 400, 'aspect_ratio' => 1.5 }
    [
      ['Merchant "description" & details', 'Fallback', 'Merchant "description" & details'],
      ['', 'IOD Decor Transfers', 'IOD Decor Transfers'],
      ['', '', '']
    ].each do |alt, fallback, expected|
      values = {
        'block' => { 'settings' => { 'image' => image.merge('alt' => alt), 'image_description' => fallback,
                                    'image_rollover' => Blank.new } },
        'section' => { 'settings' => { 'image' => image.merge('alt' => alt), 'image_description' => fallback, 'layout' => 'left' } }
      }
      %w[snippets/image-grid-item.liquid sections/featured-row.liquid].each do |path|
        html = render(source(path), values)
        alts = html.scan(/\balt="([^"]*)"/).flatten.map { |value| CGI.unescapeHTML(value) }
        refute_empty alts
        assert alts.all? { |value| value == expected }, "#{path}: #{alts.inspect}"
      end
    end
  end
end
