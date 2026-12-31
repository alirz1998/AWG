import { redirect } from 'next/navigation'
import ChatThread from '@/components/ChatThread'
import { isChatUuid } from '@/lib/customer-chat'
import { requireChatActor } from '@/lib/customer-chat-server'

export default async function ChatThreadPage({ params }: { params: Promise<{ id: string }> }) {
  const access = await requireChatActor()
  if (!access.ok) redirect(access.status === 401 ? '/login' : '/dashboard')
  const { id } = await params
  if (!isChatUuid(id)) redirect('/chat')

  return (
    <div className="mx-auto max-w-2xl">
      <ChatThread conversationId={id} />
    </div>
  )
}
