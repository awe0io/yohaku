import { ShuffleNote } from '../_ShuffleNote'

export default async function PaperShuffleNotePage({
  params,
  searchParams,
}: {
  params: Promise<{ n: string }>
  searchParams: Promise<{ lag?: string }>
}) {
  const [{ n }, { lag }] = await Promise.all([params, searchParams])
  const delay = Number(lag ?? 150)
  if (delay > 0) await new Promise((resolve) => setTimeout(resolve, delay))
  return <ShuffleNote n={Number(n)} />
}
