import { render } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import type { ReactElement } from 'react'
import type { PublicUser } from '../../shared/api-types'
import { AuthContext } from '../auth/AuthContext'
import type { AuthContextValue, AuthStatus } from '../auth/AuthContext'
import App from '../components/App'
import type { Rng } from '../game/types'

interface RenderAppOptions {
  user?: PublicUser | null
  status?: AuthStatus
  route?: string
  rng?: Rng
}

export function renderWithAuth(
  element: ReactElement,
  options: { user?: PublicUser | null; status?: AuthStatus; route?: string } = {},
) {
  const { user = null, status = 'ready', route = '/' } = options
  const auth: AuthContextValue = {
    user,
    status,
    login: async () =>
      user ?? { id: 1, username: 'tester', createdAt: '2026-01-01T00:00:00.000Z' },
    register: async () =>
      user ?? { id: 1, username: 'tester', createdAt: '2026-01-01T00:00:00.000Z' },
    logout: async () => undefined,
  }

  return render(
    <MemoryRouter initialEntries={[route]}>
      <AuthContext.Provider value={auth}>{element}</AuthContext.Provider>
    </MemoryRouter>,
  )
}

export function renderApp(options: RenderAppOptions = {}) {
  const { user = null, status = 'ready', route = '/', rng } = options
  return renderWithAuth(<App rng={rng} />, { user, status, route })
}
