'use client'

import { useState, useEffect, useMemo } from 'react'
import ReactEChartsCore from 'echarts-for-react/lib/core'
import echarts from '@/lib/echarts'
import { useDarkMode } from '@/lib/useDarkMode'
import { PER_WORDS, PER_WORDS_LABEL, formatPerWords, trendAxis } from '@/lib/frequency'

interface HomepageChartProps {
  title: string
  minYear: number
  maxYear: number
  compare: number[]
  queries: string[]
  height?: number
}

type StatsEntry = [string, Record<number, number>]

/** /stats returns occurrences per word; the chart shows them per 100,000 words. */

export default function HomepageChart({ title, queries, minYear, maxYear, compare, height = 224 }: HomepageChartProps) {
  const [data, setData] = useState<StatsEntry[] | 'error' | null>(null)
  const isDark = useDarkMode()
  const themeName = isDark ? 'vsb-dark' : 'vsb-light'

  useEffect(() => {
    const controller = new AbortController()
    Promise.all(
      queries.map(async (q) => {
        const params = new URLSearchParams({ q, min_year: String(minYear), max_year: String(maxYear) })
        const response = await fetch(`/stats?${params}`, { signal: controller.signal })
        if (!response.ok) throw new Error('Failed to load term stats')
        return response.json() as Promise<StatsEntry>
      })
    )
      .then(entries => {
        if (!controller.signal.aborted) setData(entries)
      })
      .catch(() => {
        if (!controller.signal.aborted) setData('error')
      })
    return () => controller.abort()
  }, [queries, minYear, maxYear])

  const option = useMemo(() => {
    if (!Array.isArray(data)) return {}

    const { axis, series } = trendAxis(data)
    return {
      grid: { left: 8, right: 16, top: 8, bottom: 52, containLabel: true },
      tooltip: {
        trigger: 'axis',
        valueFormatter: (v: number) => `${formatPerWords(v / PER_WORDS)} ${PER_WORDS_LABEL}`,
      },
      legend: {
        bottom: 0,
        textStyle: { fontSize: 12 },
      },
      xAxis: {
        type: 'category',
        data: axis.map(String),
        boundaryGap: false,
        axisLabel: { fontSize: 11 },
      },
      yAxis: {
        type: 'value',
        axisLabel: {
          fontSize: 10,
          fontFamily: 'ui-monospace, SFMono-Regular, monospace',
          formatter: (v: number) => formatPerWords(v / PER_WORDS),
        },
        splitNumber: 4,
      },
      series: data.map(([term, yearData]) => ({
        name: term,
        type: 'line',
        smooth: false,
        lineStyle: { width: 3, type: term === queries[0] ? 'solid' : 'dashed' },
        ...series(yearData),
      })),
    }
  }, [data, queries])

  return (
    <>
      <h3 className="font-headline text-xl font-bold text-balance mb-1 md:min-h-14">{title}</h3>
      <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">Erwähnungen {PER_WORDS_LABEL}</p>
      {Array.isArray(data) ? (
        <div role="img" aria-label={`Liniendiagramm: ${title}`}>
          <ReactEChartsCore
            key={themeName}
            echarts={echarts}
            option={option}
            theme={themeName}
            style={{ height: `${height}px`, width: '100%' }}
            opts={{ renderer: 'canvas' }}
            notMerge
          />
        </div>
      ) : (
        <div
          className="[@media(scripting:none)]:hidden border-2 border-dashed border-gray-200 dark:border-gray-700 rounded-lg flex items-center justify-center"
          style={{ height: `${height}px` }}
        >
          <span className="text-sm text-gray-600 dark:text-gray-400">
            {data === 'error' ? 'Diagramm konnte nicht geladen werden.' : 'Lade Daten…'}
          </span>
        </div>
      )}
      {Array.isArray(data) && compare.every(year => data.every(([, values]) => year in values)) && (
        <table className="w-full text-sm text-right tabular-nums">
          <caption className="sr-only">{title} – Erwähnungen {PER_WORDS_LABEL}</caption>
          <thead>
            <tr>
              <th scope="col" className="text-left">Begriff</th>
              {compare.map(year => <th key={year} scope="col">{year}</th>)}
            </tr>
          </thead>
          <tbody>
            {data.map(([term, values]) => (
              <tr key={term} className="border-t border-gray-200 dark:border-gray-800">
                <th scope="row" className="font-normal text-left py-1.5 wrap-anywhere">{term}</th>
                {compare.map(year => <td key={year} className="pl-2">{formatPerWords(values[year])}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  )
}
