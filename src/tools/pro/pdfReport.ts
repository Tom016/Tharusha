/**
 * Tiny PDF report writer on top of pdf-lib (loaded lazily, only when a Pro export runs).
 * A4 portrait, Helvetica, automatic page breaks, simple tables.
 */
import type { PDFDocument, PDFFont, PDFPage, RGB } from 'pdf-lib'

type Lib = typeof import('pdf-lib')
export type Col = { label: string; width: number; align?: 'left' | 'right' }

export async function createReport(title: string, subtitle: string) {
  const lib: Lib = await import('pdf-lib')
  const { PDFDocument, StandardFonts, rgb } = lib
  const doc: PDFDocument = await PDFDocument.create()
  doc.setTitle(title)
  doc.setCreator('Tharusha Fernando · Free Tools')
  const font = await doc.embedFont(StandardFonts.Helvetica)
  const bold = await doc.embedFont(StandardFonts.HelveticaBold)
  const ink = rgb(0.07, 0.08, 0.1)
  const muted = rgb(0.42, 0.44, 0.48)
  const line = rgb(0.86, 0.87, 0.9)
  const accent = rgb(1, 0.71, 0.28)
  const W = 595.28
  const H = 841.89
  const M = 48
  let page: PDFPage = doc.addPage([W, H])
  let y = H - M

  // WinAnsi (standard fonts) can't encode everything: swap the usual suspects.
  const safe = (s: string) =>
    s
      .replace(/[‘’]/g, "'")
      .replace(/[“”]/g, '"')
      .replace(/[–—]/g, '-')
      .replace(/…/g, '...')
      .replace(/×/g, 'x')
      .replace(/≈/g, '~')
      .replace(/[^\x20-\x7e -ÿ€]/g, '?')

  const newPage = () => {
    page = doc.addPage([W, H])
    y = H - M
  }
  const ensure = (h: number) => {
    if (y - h < M + 20) newPage()
  }
  const text = (s: string, x: number, yy: number, size: number, f: PDFFont = font, color: RGB = ink) =>
    page.drawText(safe(s), { x, y: yy, size, font: f, color })

  const wrap = (s: string, width: number, size: number, f: PDFFont = font) => {
    const words = safe(s).split(/\s+/)
    const lines: string[] = []
    let cur = ''
    for (const w of words) {
      const next = cur ? `${cur} ${w}` : w
      if (f.widthOfTextAtSize(next, size) > width && cur) {
        lines.push(cur)
        cur = w
      } else cur = next
    }
    if (cur) lines.push(cur)
    return lines
  }

  // Header
  page.drawRectangle({ x: M, y: y - 4, width: 28, height: 4, color: accent })
  y -= 26
  text(title, M, y, 22, bold)
  y -= 18
  text(subtitle, M, y, 10, font, muted)
  y -= 26

  const api = {
    lib,
    heading(s: string) {
      ensure(40)
      y -= 6
      text(s, M, y, 13, bold)
      y -= 8
      page.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: 0.6, color: line })
      y -= 16
    },
    paragraph(s: string, size = 10, color: RGB = ink) {
      for (const l of wrap(s, W - 2 * M, size)) {
        ensure(size + 4)
        text(l, M, y, size, font, color)
        y -= size + 4
      }
      y -= 4
    },
    keyValues(rows: [string, string][]) {
      const colW = (W - 2 * M) / 2
      rows.forEach(([k, v], i) => {
        const x = M + (i % 2) * colW
        if (i % 2 === 0) ensure(30)
        text(k.toUpperCase(), x, y, 7.5, bold, muted)
        const lines = wrap(v || '-', colW - 12, 10)
        lines.slice(0, 2).forEach((l, j) => text(l, x, y - 12 - j * 12, 10))
        if (i % 2 === 1 || i === rows.length - 1) y -= 34
      })
      y -= 4
    },
    table(cols: Col[], rows: string[][], opts: { totals?: string[] } = {}) {
      const total = cols.reduce((s, c) => s + c.width, 0)
      const widths = cols.map((c) => (c.width / total) * (W - 2 * M))
      const drawRow = (cells: string[], f: PDFFont, size: number, fill?: RGB) => {
        const wrapped = cells.map((c, i) => wrap(c ?? '', widths[i] - 8, size, f))
        const h = Math.max(...wrapped.map((w) => w.length)) * (size + 3) + 8
        ensure(h)
        if (fill) page.drawRectangle({ x: M, y: y - h + size + 2, width: W - 2 * M, height: h, color: fill })
        let x = M
        wrapped.forEach((ls, i) => {
          ls.forEach((l, j) => {
            const tw = f.widthOfTextAtSize(l, size)
            const tx = cols[i].align === 'right' ? x + widths[i] - 4 - tw : x + 4
            text(l, tx, y - j * (size + 3), size, f)
          })
          x += widths[i]
        })
        y -= h
        page.drawLine({ start: { x: M, y: y + size + 2 }, end: { x: W - M, y: y + size + 2 }, thickness: 0.4, color: line })
      }
      drawRow(cols.map((c) => c.label), bold, 8.5, rgb(0.95, 0.95, 0.96))
      rows.forEach((r) => drawRow(r, font, 9))
      if (opts.totals) drawRow(opts.totals, bold, 9, rgb(1, 0.97, 0.9))
      y -= 12
    },
    checklist(items: { label: string; ok: boolean; note?: string }[]) {
      for (const it of items) {
        const lines = wrap(it.label + (it.note ? ` - ${it.note}` : ''), W - 2 * M - 70, 10)
        ensure(lines.length * 14 + 4)
        page.drawRectangle({ x: M, y: y - 3, width: 52, height: 14, color: it.ok ? rgb(0.86, 0.96, 0.9) : rgb(1, 0.9, 0.9) })
        text(it.ok ? 'PASS' : 'ACTION', M + 6, y, 8, bold, it.ok ? rgb(0.1, 0.5, 0.3) : rgb(0.7, 0.15, 0.15))
        lines.forEach((l, j) => text(l, M + 64, y - j * 13, 10))
        y -= lines.length * 13 + 7
      }
      y -= 6
    },
    async save(): Promise<Blob> {
      const pages = doc.getPages()
      pages.forEach((p, i) => {
        p.drawText(safe(`${title} · page ${i + 1} of ${pages.length}`), { x: M, y: 26, size: 7.5, font, color: muted })
      })
      const bytes = await doc.save()
      return new Blob([bytes as BlobPart], { type: 'application/pdf' })
    },
  }
  return api
}

export function toCsv(rows: (string | number)[][]) {
  const cell = (v: string | number) => {
    const s = String(v)
    // Neutralise spreadsheet formulas (CSV injection) and quote when needed.
    const safe = /^[=+\-@]/.test(s) && isNaN(Number(s)) ? `'${s}` : s
    return /[",\n;]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
  }
  return '﻿' + rows.map((r) => r.map(cell).join(',')).join('\r\n')
}
