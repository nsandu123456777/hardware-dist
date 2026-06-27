/**
 * TokenExtension for TipTap
 *
 * Custom TipTap node extension for email template personalization tokens.
 * Renders tokens as styled chips in the editor and outputs them as
 * {{tokenName}} in the final HTML.
 *
 * @module components/email-templates/TokenExtension
 */

import { Node, mergeAttributes } from '@tiptap/core'

export interface TokenAttributes {
  /** The token identifier (e.g., 'firstName') */
  id: string
  /** The display label (e.g., 'First Name') */
  label: string
}

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    token: {
      /**
       * Insert a token at the current cursor position
       */
      insertToken: (attributes: TokenAttributes) => ReturnType
    }
  }
}

/**
 * TipTap extension for personalization tokens.
 *
 * Tokens are rendered as inline chips in the editor and output as
 * {{tokenId}} in the HTML for backend processing.
 */
export const TokenExtension = Node.create({
  name: 'token',

  group: 'inline',

  inline: true,

  selectable: true,

  atom: true,

  addAttributes() {
    return {
      id: {
        default: null,
        parseHTML: (element) => element.getAttribute('data-token-id'),
        renderHTML: (attributes) => ({
          'data-token-id': attributes.id,
        }),
      },
      label: {
        default: null,
        parseHTML: (element) => element.getAttribute('data-token-label'),
        renderHTML: (attributes) => ({
          'data-token-label': attributes.label,
        }),
      },
    }
  },

  parseHTML() {
    return [
      {
        tag: 'span[data-token-id]',
      },
    ]
  },

  renderHTML({ node, HTMLAttributes }) {
    // In the editor, render as a styled span with the label
    return [
      'span',
      mergeAttributes(HTMLAttributes, {
        class: 'token-chip',
        contenteditable: 'false',
      }),
      node.attrs.label || node.attrs.id,
    ]
  },

  addCommands() {
    return {
      insertToken:
        (attributes: TokenAttributes) =>
        ({ commands }) => {
          return commands.insertContent({
            type: this.name,
            attrs: attributes,
          })
        },
    }
  },
})

/**
 * Convert editor HTML to email-ready HTML.
 * Replaces token spans with {{tokenId}} format.
 */
export function convertTokensToMustache(html: string): string {
  // Replace <span data-token-id="firstName" ...>First Name</span> with {{firstName}}
  return html.replace(/<span[^>]*data-token-id="([^"]+)"[^>]*>[^<]*<\/span>/g, '{{$1}}')
}

/**
 * Convert email HTML back to editor HTML.
 * Replaces {{tokenId}} with token spans for editing.
 */
export function convertMustacheToTokens(html: string, tokenMap: Map<string, string>): string {
  // Replace {{tokenId}} with <span data-token-id="tokenId" data-token-label="Label">Label</span>
  return html.replace(/\{\{(\w+)\}\}/g, (_, tokenId) => {
    const label = tokenMap.get(tokenId) || tokenId
    return `<span data-token-id="${tokenId}" data-token-label="${label}" class="token-chip">${label}</span>`
  })
}

export default TokenExtension
