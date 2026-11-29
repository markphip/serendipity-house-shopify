require 'cgi'
require 'liquid'
require 'minitest/autorun'

module YoutubePreviewFilters
  def t(key, options = {})
    return 'YouTube video' if key == 'general.video.title'
    "Play #{options.fetch('title')}"
  end
end

class YoutubePreviewTest < Minitest::Test
  def render_preview(url, title: '', width: nil, height: nil)
    source = File.read(File.expand_path('../snippets/youtube-preview.liquid', __dir__))
    source = source.gsub(/{% (doc|stylesheet|javascript) %}.*?{% end\1 %}/m, '')
    Liquid::Template.parse(source, error_mode: :strict).render!(
      { 'video_url' => url, 'video_id' => '_9VUPq3SxOc', 'title' => title,
        'width' => width, 'height' => height },
      filters: [YoutubePreviewFilters], strict_filters: true
    )
  end

  def test_initial_html_has_no_player_and_an_accessible_direct_link_fallback
    url = 'https://www.youtube-nocookie.com/embed/_9VUPq3SxOc?start=30&rel=0'
    html = render_preview(url, title: 'Paint "tips" & more')
    refute_match(/<iframe|data-src|<noscript|<template/, html)
    assert_includes html, %(href="#{CGI.escapeHTML(url)}")
    assert_includes html, 'aria-label="Play Paint &quot;tips&quot; &amp; more"'
    assert_includes html, 'https://i.ytimg.com/vi/_9VUPq3SxOc/hqdefault.jpg'
    assert_includes html, '--youtube-ratio: 850 / 480'
    assert_includes html, 'loading="lazy" alt=""'
  end

  def test_generic_label_and_custom_content_ratio
    html = render_preview('https://www.youtube.com/watch?v=_9VUPq3SxOc', width: 16, height: 9)
    assert_includes html, 'aria-label="Play YouTube video"'
    assert_includes html, '--youtube-ratio: 16 / 9'
    assert_includes html, '>Play YouTube video</span>'
  end
end
