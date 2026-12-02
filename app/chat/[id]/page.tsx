import { ChatScreen } from '@/components/crm/chat/chat-screen'

export default async function ChatPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return <ChatScreen leadId={id} />
}
