import { createClient } from '@/utils/supabase/server'

export default async function Home() {
  const supabase = await createClient()
  
  // Try to fetch from the 'messes' table we created
  const { data: messes, error } = await supabase.from('messes').select('*')

  return (
    <main style={{ padding: '50px', textAlign: 'center', fontFamily: 'sans-serif' }}>
      <h1>Hostel Mess Platform</h1>
      {error ? (
        <p style={{ color: 'red' }}>Error connecting to database: {error.message}</p>
      ) : (
        <div>
          <h2 style={{ color: 'green' }}>Database connected successfully!</h2>
          <p>Total messes found in database: {messes?.length || 0}</p>
        </div>
      )}
    </main>
  )
}
