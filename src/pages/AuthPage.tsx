import { useState } from 'react'
import type { FormEvent } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { errorMessage } from '../api/client'
import { useAuth } from '../auth/AuthContext'
import { PageTabs } from '../components/PageTabs'
import { usePageTitle } from '../hooks/usePageTitle'

type AuthMode = 'login' | 'register'

const USERNAME_PATTERN = /^[\p{L}\p{N}_-]+$/u

function safeFrom(value: string | null): string {
  if (!value || !value.startsWith('/') || value.startsWith('//')) return '/'
  return value
}

export function AuthPage() {
  const { user, status, login, register } = useAuth()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const from = safeFrom(searchParams.get('from'))

  const [mode, setMode] = useState<AuthMode>('login')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  usePageTitle(mode === 'login' ? '登录' : '注册')

  if (status === 'loading') {
    return (
      <section className="page-panel page-state" aria-busy="true">
        <span className="spinner" aria-hidden="true" />
        <p>正在确认登录状态…</p>
      </section>
    )
  }

  if (user) return <Navigate to={from} replace />

  function switchMode(next: AuthMode): void {
    setMode(next)
    setFieldErrors({})
    setFormError(null)
    setPassword('')
    setConfirm('')
  }

  function validate(): Record<string, string> {
    const errors: Record<string, string> = {}
    const normalizedName = username.normalize('NFKC').trim()
    const nameLength = [...normalizedName].length
    if (nameLength < 2 || nameLength > 20) {
      errors.username = '用户名需为 2–20 个字符'
    } else if (!USERNAME_PATTERN.test(normalizedName)) {
      errors.username = '用户名只能包含中文、字母、数字、下划线或连字符'
    }
    if (password.length < 8 || password.length > 72) {
      errors.password = '密码需为 8–72 个字符'
    }
    if (mode === 'register' && confirm !== password) {
      errors.confirm = '两次输入的密码不一致'
    }
    return errors
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    const errors = validate()
    setFieldErrors(errors)
    setFormError(null)
    if (Object.keys(errors).length > 0) return

    setSubmitting(true)
    try {
      if (mode === 'login') {
        await login(username, password)
      } else {
        await register(username, password)
      }
      navigate(from, { replace: true })
    } catch (error) {
      setFormError(errorMessage(error, mode === 'login' ? '登录失败' : '注册失败'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <section className="page-panel auth-panel" aria-labelledby="auth-title">
      <div className="auth-copy">
        <p className="eyebrow">ACCOUNT</p>
        <h1 id="auth-title">{mode === 'login' ? '欢迎回来' : '创建账号'}</h1>
        <p className="page-subtitle">
          登录后，每一局胜利的用时都会写入你的战绩，并进入全服排行榜。
        </p>
      </div>

      <PageTabs
        tabs={[
          { value: 'login', label: '登录' },
          { value: 'register', label: '注册' },
        ]}
        value={mode}
        onChange={switchMode}
        ariaLabel="登录或注册"
      />

      <form
        className="auth-form"
        aria-label={mode === 'login' ? '登录表单' : '注册表单'}
        onSubmit={(event) => void handleSubmit(event)}
        noValidate
      >
        <div className="field">
          <label htmlFor="auth-username">用户名</label>
          <input
            id="auth-username"
            name="username"
            autoComplete="username"
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            aria-invalid={Boolean(fieldErrors.username)}
            aria-describedby={fieldErrors.username ? 'auth-username-error' : undefined}
            placeholder="2–20 个字符"
          />
          {fieldErrors.username ? (
            <span className="field-error" id="auth-username-error">
              {fieldErrors.username}
            </span>
          ) : null}
        </div>

        <div className="field">
          <label htmlFor="auth-password">密码</label>
          <input
            id="auth-password"
            name="password"
            type="password"
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            aria-invalid={Boolean(fieldErrors.password)}
            aria-describedby={fieldErrors.password ? 'auth-password-error' : undefined}
            placeholder="至少 8 个字符"
          />
          {fieldErrors.password ? (
            <span className="field-error" id="auth-password-error">
              {fieldErrors.password}
            </span>
          ) : null}
        </div>

        {mode === 'register' ? (
          <div className="field">
            <label htmlFor="auth-confirm">确认密码</label>
            <input
              id="auth-confirm"
              name="confirm"
              type="password"
              autoComplete="new-password"
              value={confirm}
              onChange={(event) => setConfirm(event.target.value)}
              aria-invalid={Boolean(fieldErrors.confirm)}
              aria-describedby={fieldErrors.confirm ? 'auth-confirm-error' : undefined}
              placeholder="再次输入密码"
            />
            {fieldErrors.confirm ? (
              <span className="field-error" id="auth-confirm-error">
                {fieldErrors.confirm}
              </span>
            ) : null}
          </div>
        ) : null}

        {formError ? (
          <p className="form-error" role="alert">
            {formError}
          </p>
        ) : null}

        <button type="submit" className="button button--primary auth-submit" disabled={submitting}>
          {submitting ? '请稍候…' : mode === 'login' ? '登录' : '注册并登录'}
        </button>
      </form>

      <p className="auth-note">
        {mode === 'login' ? '还没有账号？切换到「注册」即可创建。' : '注册即自动登录，无需邮箱验证。'}
      </p>
    </section>
  )
}
