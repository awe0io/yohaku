'use client'

import dynamic from 'next/dynamic'
import { useTranslations } from 'next-intl'
import type { ReactNode } from 'react'
import { useCallback, useEffect, useState } from 'react'

import { useOwnerStatus } from '~/atoms/hooks/status'
import { StyledButton } from '~/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu'
import {
  FloatPopover,
  useFloatPopoverAction,
} from '~/components/ui/float-popover'
import { useCurrentModal } from '~/components/ui/modal'
import { InkStroke } from '~/components/ui/paper-panel'
import { clsxm } from '~/lib/helper'
import { apiClient } from '~/lib/request'
import { toast } from '~/lib/toast'

import type { RecentStatus, StatusDuration } from './owner-status-form'
import {
  parseRecentStatuses,
  pushRecentStatus,
  resolveStatusTtl,
  STATUS_DURATIONS,
} from './owner-status-form'

const EmojiPicker = dynamic(
  () =>
    import('~/components/modules/shared/EmojiPicker').then(
      (mod) => mod.EmojiPicker,
    ),
  { loading: () => <div className="h-[400px] w-[400px]" /> },
)

const RECENT_STORAGE_KEY = 'yohaku:owner-status-recent'

const readRecent = () => {
  try {
    return parseRecentStatuses(localStorage.getItem(RECENT_STORAGE_KEY))
  } catch {
    return []
  }
}

const writeRecent = (list: RecentStatus[]) => {
  try {
    localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(list))
  } catch {}
}

const Slot = ({
  children,
  empty,
  className,
}: {
  children: ReactNode
  empty?: boolean
  className?: string
}) => (
  <span className={clsxm('relative mx-0.5 inline-grid px-1', className)}>
    {children}
    <InkStroke
      className={clsxm(
        'absolute inset-x-0 bottom-0.5 h-2 w-full',
        empty && 'text-neutral-4',
      )}
    />
  </span>
)

const EmojiPickerPanel = ({
  onSelect,
}: {
  onSelect: (emoji: string) => void
}) => {
  const popover = useFloatPopoverAction()
  return (
    <EmojiPicker
      onEmojiSelect={(emoji) => {
        onSelect(emoji)
        popover?.close()
      }}
    />
  )
}

export const OwnerStatusModalContent = () => {
  const t = useTranslations('common')
  const ownerStatus = useOwnerStatus()
  const { dismiss } = useCurrentModal()

  const [emoji, setEmoji] = useState(ownerStatus?.emoji ?? '')
  const [desc, setDesc] = useState(ownerStatus?.desc ?? '')
  const [duration, setDuration] = useState<StatusDuration>('1h')
  const [recent, setRecent] = useState<RecentStatus[]>([])
  const [pending, setPending] = useState<'submit' | 'clear' | null>(null)

  useEffect(() => {
    setRecent(readRecent())
  }, [])

  const trimmedDesc = desc.trim()
  const canSubmit = !!emoji && !!trimmedDesc && !pending

  const handleSubmit = useCallback(async () => {
    if (!canSubmit) return
    setPending('submit')
    try {
      await apiClient.serverless.proxy.shiro.status.post({
        data: {
          emoji,
          desc: trimmedDesc,
          ttl: resolveStatusTtl(duration, new Date()),
        },
      })
    } finally {
      setPending(null)
    }
    writeRecent(pushRecentStatus(readRecent(), { emoji, desc: trimmedDesc }))
    toast.success(t('status_set_success'))
    dismiss()
  }, [canSubmit, emoji, trimmedDesc, duration, t, dismiss])

  const handleClear = useCallback(async () => {
    setPending('clear')
    try {
      await apiClient.serverless.proxy.shiro.status.delete()
    } finally {
      setPending(null)
    }
    toast.success(t('status_cleared'))
    dismiss()
  }, [t, dismiss])

  const descPlaceholder = t('status_desc_placeholder')

  const sentence = t.rich('status_sentence', {
    emoji: () => (
      <FloatPopover
        headless
        mobileAsSheet
        as="span"
        popoverWrapperClassNames="z-[999]"
        trigger="click"
        triggerElement={
          <button
            aria-label={t('emoji_label')}
            className="relative mx-0.5 inline-grid cursor-pointer px-1 align-middle"
            type="button"
          >
            {emoji ? (
              <span className="text-title-20 leading-none">{emoji}</span>
            ) : (
              <i className="i-mingcute-emoji-line text-icon-md text-neutral-6" />
            )}
            <InkStroke
              className={clsxm(
                'absolute inset-x-0 -bottom-2 h-2 w-full',
                !emoji && 'text-neutral-4',
              )}
            />
          </button>
        }
      >
        <EmojiPickerPanel onSelect={setEmoji} />
      </FloatPopover>
    ),
    desc: () => (
      <Slot className="max-w-full" empty={!trimmedDesc}>
        <span
          aria-hidden
          className="invisible col-start-1 row-start-1 overflow-hidden whitespace-pre"
        >
          {desc || descPlaceholder}
        </span>
        <input
          aria-label={descPlaceholder}
          className="col-start-1 row-start-1 w-full min-w-0 bg-transparent text-neutral-10 font-serif text-copy-16! outline-none placeholder:text-neutral-6"
          maxLength={40}
          placeholder={descPlaceholder}
          size={1}
          value={desc}
          onChange={(e) => setDesc(e.target.value)}
        />
      </Slot>
    ),
    tail: (chunks) => <span className="whitespace-nowrap">{chunks}</span>,
    duration: () => (
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <button
            className="relative mx-0.5 inline-flex cursor-pointer items-center gap-0.5 px-1 text-neutral-10"
            type="button"
          >
            {t(`status_duration_${duration}`)}
            <i className="i-mingcute-down-line text-icon-sm text-neutral-6" />
            <InkStroke className="absolute inset-x-0 bottom-0.5 h-2 w-full" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" positionerClassName="z-[999]">
          {STATUS_DURATIONS.map((value) => (
            <DropdownMenuItem
              className={value === duration ? 'bg-neutral-2/80' : ''}
              key={value}
              onClick={() => setDuration(value)}
            >
              {t(`status_duration_${value}`)}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    ),
  })

  return (
    <form
      className="flex w-[min(24rem,calc(100vw-4rem))] flex-col"
      onSubmit={(e) => {
        e.preventDefault()
        void handleSubmit()
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
          e.preventDefault()
          void handleSubmit()
        }
      }}
    >
      <div className="font-serif text-copy-16 leading-[2.6] text-neutral-9">
        {sentence}
      </div>

      {recent.length > 0 && (
        <div className="mt-4">
          <p className="mb-2 text-label-12 text-neutral-7">
            {t('status_recent')}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {recent.map((item) => (
              <button
                className="paper-hairline cursor-pointer rounded-[2px] border bg-[var(--surface-paper)] px-2 py-0.5 text-label-12 text-neutral-7 transition-colors hover:text-neutral-9"
                key={`${item.emoji}${item.desc}`}
                type="button"
                onClick={() => {
                  setEmoji(item.emoji)
                  setDesc(item.desc)
                }}
              >
                {item.emoji} {item.desc}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="mt-6 flex items-center justify-between gap-3">
        {ownerStatus ? (
          <StyledButton
            className="-ml-3.5"
            disabled={!!pending}
            isLoading={pending === 'clear'}
            type="button"
            variant="ghost"
            onClick={handleClear}
          >
            {t('status_clear')}
          </StyledButton>
        ) : (
          <span />
        )}
        <StyledButton
          disabled={!canSubmit}
          isLoading={pending === 'submit'}
          type="submit"
          variant="primary"
        >
          {t('status_submit')}
        </StyledButton>
      </div>
    </form>
  )
}
