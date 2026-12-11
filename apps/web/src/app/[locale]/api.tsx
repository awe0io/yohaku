import { type AggregateRootWithTheme } from '@mx-space/api-client'
import { getLocale } from 'next-intl/server'
import { cache } from 'react'

import { defaultThemeConfig } from '~/app.default.theme-config'
import { appStaticConfig } from '~/app.static.config'
import { resolveLocaleOverride } from '~/i18n/resolve-locale-override'
import { AGGREGATE_CACHE_TAG, withCacheTag } from '~/lib/cache-tags'
import { deepMerge } from '~/lib/lodash'
import { apiClient } from '~/lib/request'

import type { AggregationDataPayload } from './aggregation-data'

const cacheTime = appStaticConfig.cache.enabled
  ? appStaticConfig.cache.ttl.aggregation
  : 0

type AggregateRootWithThemeCompat = AggregateRootWithTheme<AppThemeConfig> & {
  categories?: AggregationDataPayload['categories']
  pageMeta?: AggregationDataPayload['pageMeta']
}

const withMergedTheme = (
  data: AggregateRootWithThemeCompat,
): AggregationDataPayload =>
  ({
    ...data,
    categories: data.categories || [],
    pageMeta: data.pageMeta || null,
    theme: data.theme
      ? deepMerge(defaultThemeConfig, data.theme)
      : defaultThemeConfig,
  }) as AggregationDataPayload

const fetchAggregationDataCached = cache(
  async (
    resolvedLocale: string,
    effectiveRevalidate: number,
  ): Promise<AggregationDataPayload> => {
    const data = await apiClient.aggregate.getAggregateData<AppThemeConfig>(
      'yohaku',
      {
        lang: resolvedLocale,
        next: withCacheTag(
          AGGREGATE_CACHE_TAG,
          effectiveRevalidate > 0
            ? { revalidate: effectiveRevalidate }
            : undefined,
        ),
      },
    )

    return withMergedTheme(data as unknown as AggregateRootWithThemeCompat)
  },
)

export const fetchAggregationData = async ({
  locale,
  revalidate,
}: {
  locale?: string
  revalidate?: number
} = {}): Promise<AggregationDataPayload> => {
  const resolvedLocale = await resolveLocaleOverride(locale, getLocale)
  return fetchAggregationDataCached(resolvedLocale, revalidate ?? cacheTime)
}
