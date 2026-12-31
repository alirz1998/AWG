import { redirect } from 'next/navigation'
import ChatInbox from '@/components/ChatInbox'
import { requireChatActor } from '@/lib/customer-chat-server'

export default async function ChatPage() {
  const access = await requireChatActor()
  if (!access.ok) redirect(access.status === 401 ? '/login' : '/dashboard')

  return (
    <div className="mx-auto max-w-2xl px-4 py-6 sm:px-8 sm:py-8">
      <ChatInbox viewAsActive={access.actor.viewAsActive} />
    </div>
  )
}
