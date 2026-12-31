import { redirect } from 'next/navigation'
import ChatStartForm from '@/components/ChatStartForm'
import { requireChatActor } from '@/lib/customer-chat-server'

export default async function ChatNeuPage() {
  const access = await requireChatActor()
  if (!access.ok) redirect(access.status === 401 ? '/login' : '/dashboard')
  if (access.actor.viewAsActive) redirect('/chat')

  return (
    <div className="mx-auto max-w-2xl px-4 py-6 sm:px-8 sm:py-8">
      <ChatStartForm staff={access.actor.isInternalStaff} />
    </div>
  )
}
