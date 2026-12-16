import { Send } from 'lucide-react'
import { useState, type FormEvent } from 'react'

import { ArrowLink } from '../components/Bits'
import { Button } from '../components/Button'
import { Card } from '../components/Card'
import { Holo } from '../components/Holo'
import { PageHero } from '../components/Nav'
import { SITE } from '../data'
import { useT } from '../i18n'
import { useDocumentTitle } from '../lib/storage'

const SUBJECT_PREFIX = 'Portfolio_Github: '
const fieldClass =
  'round w-full rounded-[var(--radius-control)] border border-line-strong bg-card px-4 text-[15px] text-ink placeholder:text-muted transition-[border-color,box-shadow] focus:border-violet focus:shadow-[var(--shadow-focus)] focus:outline-none'

function ContactForm() {
  const t = useT()
  const [subject, setSubject] = useState('')
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState('')
  const [bot, setBot] = useState(false)
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle')
  const [error, setError] = useState('')
  const [showFallback, setShowFallback] = useState(false)

  const clearStatus = () => {
    if (status === 'error' || status === 'sent') {
      setStatus('idle')
      setError('')
      setShowFallback(false)
    }
  }

  const fail = (text: string, withFallback: boolean) => {
    setStatus('error')
    setError(text)
    setShowFallback(withFallback)
  }

  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const cleanSubject = subject.trim()
    const cleanEmail = email.trim()
    const cleanMessage = message.trim()
    if (!cleanSubject) {
      fail(t.contact.errSubject, false)
      return
    }
    if (cleanEmail && !/^\S+@\S+\.\S+$/.test(cleanEmail)) {
      fail(t.contact.errEmail, false)
      return
    }
    if (!cleanMessage) {
      fail(t.contact.errMessage, false)
      return
    }
    setStatus('sending')
    setError('')
    try {
      const res = await fetch('https://api.web3forms.com/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          access_key: SITE.formKey,
          subject: `${SUBJECT_PREFIX}${cleanSubject}`,
          from_name: 'Portfolio website',
          ...(cleanEmail ? { email: cleanEmail } : {}),
          message: cleanMessage,
          botcheck: bot,
        }),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok || data?.success !== true) {
        throw new Error(typeof data?.message === 'string' && data.message ? data.message : t.contact.errSend)
      }
      setStatus('sent')
      setSubject('')
      setEmail('')
      setMessage('')
    } catch (err) {
      fail(err instanceof Error && err.message ? err.message : t.contact.errSend, true)
    }
  }

  return (
    <Card as="section" aria-labelledby="contact-form-title" className="grid gap-5 p-6 sm:p-8">
      <p id="contact-form-title" className="caps text-muted">
        {t.contact.formTitle}
      </p>
      <form onSubmit={onSubmit} noValidate className="grid gap-4">
        <div className="grid gap-2">
          <label htmlFor="contact-subject" className="text-sm font-medium">
            {t.contact.subject}
          </label>
          <input
            id="contact-subject"
            name="subject"
            type="text"
            required
            maxLength={120}
            value={subject}
            onChange={(e) => {
              setSubject(e.target.value)
              clearStatus()
            }}
            placeholder={t.contact.subjectPlaceholder}
            className={`${fieldClass} h-12`}
          />
        </div>
        <div className="grid gap-2">
          <label htmlFor="contact-email" className="text-sm font-medium">
            {t.contact.emailLabel} <span className="font-normal text-muted">{t.contact.optional}</span>
          </label>
          <input
            id="contact-email"
            name="email"
            type="email"
            maxLength={160}
            value={email}
            onChange={(e) => {
              setEmail(e.target.value)
              clearStatus()
            }}
            placeholder={t.contact.emailPlaceholder}
            className={`${fieldClass} h-12`}
          />
        </div>
        <div className="grid gap-2">
          <label htmlFor="contact-message" className="text-sm font-medium">
            {t.contact.message}
          </label>
          <textarea
            id="contact-message"
            name="message"
            required
            rows={5}
            maxLength={4000}
            value={message}
            onChange={(e) => {
              setMessage(e.target.value)
              clearStatus()
            }}
            placeholder={t.contact.messagePlaceholder}
            className={`${fieldClass} min-h-32 resize-y py-3 leading-relaxed`}
          />
        </div>
        <input
          type="checkbox"
          name="botcheck"
          tabIndex={-1}
          autoComplete="off"
          checked={bot}
          onChange={(e) => setBot(e.target.checked)}
          className="hidden"
          aria-hidden
        />
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" variant="violet" size="md" loading={status === 'sending'} iconRight={<Send className="size-4" aria-hidden />}>
            {t.contact.send}
          </Button>
        </div>
        {status === 'sent' && (
          <p role="status" className="rounded-[var(--radius-xs)] bg-success/10 px-3 py-2 text-sm text-success">
            {t.contact.sent}
          </p>
        )}
        {status === 'error' && (
          <p role="alert" className="rounded-[var(--radius-xs)] bg-danger/10 px-3 py-2 text-sm text-danger">
            {error}
            {showFallback && (
              <>
                {' '}{t.contact.tryAgain}{' '}
                <a href={`mailto:${SITE.email}`} className="underline underline-offset-2">
                  {SITE.email}
                </a>
                .
              </>
            )}
          </p>
        )}
      </form>
    </Card>
  )
}

export function Contact() {
  const t = useT()
  useDocumentTitle(t.contact.docTitle)
  return (
    <div className="grid gap-2 p-2">
      <PageHero
        title={t.contact.title}
        eyebrow={t.contact.eyebrow}
        intro={t.contact.intro}
        art={<Holo kind="cloud" motion />}
      />
      <div className="grid gap-2 lg:grid-cols-[1fr_1.35fr] lg:items-start">
        <div className="grid gap-2">
          <Card tone="night" className="grid gap-8 p-6 sm:p-8">
            <div>
              <p className="caps text-night-muted">{t.contact.email}</p>
              <a
                href={`mailto:${SITE.email}`}
                className="mt-2 inline-flex min-h-10 items-center text-[clamp(1.2rem,1rem+0.9vw,1.9rem)] tracking-[-0.03em] break-all text-white hov:text-violet-light"
              >
                {SITE.email}
              </a>
            </div>
            <div>
              <p className="caps mb-3 text-night-muted">{t.contact.follow}</p>
              <ul className="flex flex-wrap gap-x-6">
                {SITE.socials.map((s) => (
                  <li key={s.label}>
                    <a href={s.href} target="_blank" rel="noreferrer" className="inline-flex min-h-10 items-center text-white hov:text-violet-light">
                      {s.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </Card>
          <Card className="flex items-center justify-between gap-4 p-5 sm:p-6">
            <p className="max-w-[16rem] text-[15px] text-muted">{t.contact.projectsNote}</p>
            <ArrowLink to="/work" tone="ink" size="sm" className="shrink-0 whitespace-nowrap">
              {t.contact.allProjects}
            </ArrowLink>
          </Card>
        </div>
        <ContactForm />
      </div>
      <Card as="figure" tone="violet" className="p-6 sm:p-8">
        <p className="caps mb-4 text-white/75">{t.contact.about}</p>
        <blockquote className="text-[clamp(1.05rem,0.95rem+0.35vw,1.2rem)] leading-[1.6] tracking-[-0.01em] text-pretty">“{t.about.text}”</blockquote>
        <figcaption className="mt-6">
          <span className="inline font-medium">{t.about.name}</span>{' '}
          <span className="text-sm text-white/80">{t.about.role}</span>
        </figcaption>
      </Card>
    </div>
  )
}
