import sanitizeHtml from 'sanitize-html'

// CMS bodies come from CKEditor 4 (full preset): formatting is inline style, tables carry colspan/rowspan.
const color = [/^#[0-9a-f]{3,8}$/i, /^rgba?\([\d\s.,%]+\)$/i]
const len = /^-?\d+(\.\d+)?(px|%|em|rem|pt)?$/
const size = [len, /^auto$/]

export const clean = (html: string | null | undefined) =>
  sanitizeHtml(html ?? '', {
    allowedTags: sanitizeHtml.defaults.allowedTags.concat(['img', 'iframe']),
    allowedAttributes: {
      ...sanitizeHtml.defaults.allowedAttributes,
      '*': ['style'],
      td: ['colspan', 'rowspan'],
      th: ['colspan', 'rowspan'],
      iframe: ['src', 'width', 'height', 'allowfullscreen'],
    },
    allowedIframeHostnames: ['www.youtube.com', 'www.youtube-nocookie.com', 'www.facebook.com'],
    // whitelist inline styles: no position/z-index/inset → CMS HTML can't overlay the page (UI redress)
    allowedStyles: {
      '*': {
        'text-align': [/^(left|right|center|justify)$/],
        color,
        'background-color': color,
        'font-weight': [/^(normal|bold|[1-9]00)$/],
        'font-style': [/^(normal|italic)$/],
        'text-decoration': [/^(none|underline|line-through)$/],
        'font-size': [len, /^(x{0,2}-?small|medium|x{0,2}-?large)$/],
        'line-height': [len],
        float: [/^(left|right|none)$/],
        margin: [/^(-?\d+(\.\d+)?(px|%|em)?|auto)( (-?\d+(\.\d+)?(px|%|em)?|auto)){0,3}$/],
        'margin-left': size,
        'margin-right': size,
        'vertical-align': [/^(top|middle|bottom|baseline)$/],
        width: size,
        height: size,
      },
    },
  })
