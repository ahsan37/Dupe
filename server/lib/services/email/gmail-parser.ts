import { google } from 'googleapis'
import { simpleParser, ParsedMail } from 'mailparser'
import { htmlToText } from 'html-to-text'
import * as cheerio from 'cheerio'

export type EmailSegmentType = 'body' | 'quote' | 'signature' | 'disclaimer' | 'list_footer' | 'forwarded_header'

export interface NormalizedEmail {
  id: string
  threadId: string
  subject: string
  from: string
  date: string
  html?: string
  text?: string
  segments: Array<{ type: EmailSegmentType; html?: string; text?: string }>
  snippet?: string
}

function base64UrlToBuffer(data?: string): Buffer | null {
  if (!data) return null
  const b64 = data.replace(/-/g, '+').replace(/_/g, '/')
  try {
    return Buffer.from(b64, 'base64')
  } catch {
    return null
  }
}

function stripQuotedFromHtml(html: string) {
  const $ = cheerio.load(html)
  const segments: NormalizedEmail['segments'] = []

  const $clone = $.root().clone()
  $clone.find('blockquote, .gmail_quote, .gmail_extra, .gmail_attr, .yahoo_quoted, .moz-cite-prefix, blockquote[type="cite"]').remove()
  const mainHtml = $clone.html()?.trim()
  if (mainHtml) segments.push({ type: 'body', html: mainHtml })

  $('blockquote, .gmail_quote, .gmail_extra, .yahoo_quoted, .moz-cite-prefix, blockquote[type="cite"]').each((_, el) => {
    const content = $(el).html() ?? ''
    if (content.trim()) segments.push({ type: 'quote', html: content })
  })

  // Attempt to segment signature via sigdash in text fallback
  const bodyText = htmlToText(mainHtml || '', { wordwrap: false, preserveNewlines: true })
  const sigIdx = bodyText.indexOf('\n-- \n')
  if (sigIdx > -1) {
    const before = bodyText.slice(0, sigIdx).trim()
    const after = bodyText.slice(sigIdx).trim()
    if (before) segments.unshift({ type: 'body', text: before })
    if (after) segments.push({ type: 'signature', text: after })
  }

  return segments
}

export async function fetchAndParseRawMessage(gmail: ReturnType<typeof google.gmail>, messageId: string): Promise<ParsedMail | null> {
  const resp = await gmail.users.messages.get({ userId: 'me', id: messageId, format: 'raw' })
  const rawBuf = base64UrlToBuffer(resp.data.raw || '')
  if (!rawBuf) return null
  const parsed = await simpleParser(rawBuf)
  return parsed
}

export function normalizeParsedMail(parsed: ParsedMail & { id?: string; threadId?: string; snippet?: string }): NormalizedEmail {
  const subject = parsed.subject || 'No Subject'
  const from = parsed.from?.text || (parsed.headers.get('from') as string) || 'Unknown Sender'
  const date = (parsed.date ? new Date(parsed.date).toISOString() : new Date().toISOString())
  const rawHtml = parsed.html as unknown
  let html: string | undefined
  if (typeof rawHtml === 'string') html = rawHtml
  else if (rawHtml && typeof (rawHtml as any).toString === 'function') html = (rawHtml as any).toString()
  else html = undefined
  const text = parsed.text || undefined

  let segments: NormalizedEmail['segments'] = []
  if (html) {
    segments = stripQuotedFromHtml(html)
  } else if (text) {
    // Fallback: basic segmentation for plain text
    const visible = text.trim()
    if (visible) segments.push({ type: 'body', text: visible })
  }

  return {
    id: parsed.id || '',
    threadId: parsed.threadId || '',
    subject,
    from,
    date,
    html,
    text,
    segments,
    snippet: parsed.snippet
  }
}

export function pickDisplayText(email: NormalizedEmail): string {
  const bodyHtml = email.segments.find(s => s.type === 'body' && s.html)?.html
  if (bodyHtml) {
    return htmlToText(bodyHtml, { wordwrap: false, preserveNewlines: true }).trim()
  }
  const bodyText = email.segments.find(s => s.type === 'body' && s.text)?.text
  if (bodyText) return bodyText.trim()
  return (email.text || '').trim()
} 