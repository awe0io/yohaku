import { useQuery } from '@tanstack/react-query'
import clsx from 'clsx'
import { useTranslations } from 'next-intl'
import { useEffect, useState } from 'react'

import { useIsOwnerLogged } from '~/atoms/hooks/owner'
import { setOwnerStatus, useOwnerStatus } from '~/atoms/hooks/status'
import type { OwnerStatus as TOwnerStatus } from '~/atoms/status'
import { FloatPopover } from '~/components/ui/float-popover'
import { useModalStack } from '~/components/ui/modal'
import { usePageIsActive } from '~/hooks/common/use-is-active'
import { stopPropagation } from '~/lib/dom'
import { apiClient } from '~/lib/request'

import { OwnerStatusModalContent } from './OwnerStatusModal'

export const OwnerStatus = ({ compact = false }: { compact?: boolean }) => {
  const t = useTranslations('common')
  const pageIsActive = usePageIsActive()
  const { data: statusFromRequest, isLoading: statusLoading } = useQuery({
    queryKey: ['shiro-status'],
    queryFn: () => apiClient.proxy.fn.shiro.status.get<TOwnerStatus | null>(),
    refetchOnWindowFocus: 'always',
    refetchOnMount: 'always',
    enabled: pageIsActive,
    meta: {
      persist: false,
    },
  })

  useEffect(() => {
    if (statusLoading) return
    if (!statusFromRequest) {
      setOwnerStatus(null)
    } else setOwnerStatus({ ...statusFromRequest })
  }, [statusFromRequest, statusLoading])

  const ownerStatus = useOwnerStatus()
  const isLogged = useIsOwnerLogged()

  const [mouseEnter, setMouseEnter] = useState(false)
  const { present } = useModalStack()
  const triggerElement = (
    <div
      role={isLogged ? 'button' : 'img'}
      tabIndex={isLogged ? 0 : -1}
      className={clsx(
        'pointer-events-auto absolute bottom-0 right-0 z-10 flex cursor-default items-center justify-center rounded-full text-accent duration-200',
        compact ? '-bottom-0.5 -right-0.5 size-3 text-[9px]' : 'size-4',
        isLogged && mouseEnter && !ownerStatus
          ? compact
            ? 'size-5 bg-neutral-1'
            : 'size-6 bg-neutral-1'
          : '',
        isLogged && mouseEnter && 'cursor-pointer',
      )}
      onClick={
        isLogged
          ? (e) => {
              e.stopPropagation()
              present({
                title: t('status_set'),
                content: OwnerStatusModalContent,
              })
            }
          : stopPropagation
      }
      onMouseEnter={() => {
        setMouseEnter(true)
      }}
      onMouseLeave={() => {
        setMouseEnter(false)
      }}
    >
      {isLogged && mouseEnter ? (
        <i className="i-mingcute-emoji-line" />
      ) : (
        ownerStatus?.emoji
      )}
    </div>
  )

  if (!isLogged && !ownerStatus) return null
  return (
    <FloatPopover
      asChild
      mobileAsSheet
      placement="bottom"
      triggerElement={triggerElement}
      type="tooltip"
    >
      <div className="flex flex-col gap-0.5">
        {ownerStatus && (
          <>
            <p className="font-medium text-neutral-9">
              {t('status_current')}
              {ownerStatus?.emoji} {ownerStatus?.desc}
            </p>
            {!!ownerStatus.untilAt && (
              <p className="text-neutral-7">
                {t('status_until')} {formatDatetime(ownerStatus.untilAt)}
              </p>
            )}
          </>
        )}

        {!ownerStatus && isLogged && <p>{t('status_click_to_set')}</p>}
      </div>
    </FloatPopover>
  )
}
const formatDatetime = (ts: number) => {
  const date = new Date(ts)
  // 如果在明天
  if (new Date().getDate() !== date.getDate()) {
    return `${date.toLocaleDateString()} ${date.toLocaleTimeString()}`
  }

  return date.toLocaleTimeString()
}
