import { InboxScreen } from '@/components/crm/inbox/inbox-screen'
import type { DemoState } from '@/lib/demo-state'

export default async function InboxPage({
  searchParams,
}: {
  searchParams: Promise<{ state?: string }>
}) {
  const { state } = await searchParams
  return <InboxScreen demoState={state as DemoState | undefined} />
}
