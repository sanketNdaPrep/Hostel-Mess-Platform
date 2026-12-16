import { redirect } from 'next/navigation'

// Owner access no longer waits for manual approval. Keep the route so old links and emails still work.
export default function OwnerPendingPage() {
  redirect('/apply-owner')
}
