import {useState} from 'react'
import {api} from './api'
export function OptOut() {
  const [state, set] = useState('')
  return (
    <main style={{ margin: '12vh auto', maxWidth: 480, padding: 30 }}>
      <h1 className="text-2xl font-bold">OptiMedia newsletter</h1>
      {state === 'done' ? (
        <p>You have unsubscribed.</p>
      ) : (
        <button
          className="bg-blue-950 text-white rounded-xl px-5 py-3 mt-5"
          disabled={state === 'waiting'}
          onClick={async () => {
            set('waiting')
            try {
              await api('optout', { key: location.hash.slice(1) })
              set('done')
            } catch {
              set('Please check your link and try again.')
            }
          }}
        >
          Confirm unsubscribe
        </button>
      )}
      <p>{state === 'done' ? '' : state}</p>
    </main>
  )
}
