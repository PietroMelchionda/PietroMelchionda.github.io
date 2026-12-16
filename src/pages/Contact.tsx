import { Send } from 'lucide-react'
import { useState, type FormEvent } from 'react'

import { ArrowLink } from '../components/Bits'
import { Button } from '../components/Button'
import { Card } from '../components/Card'
import { Holo } from '../components/Holo'
import { PageHero } from '../components/Nav'
import { ABOUT_QUOTE, SITE } from '../data'
import { useDocumentTitle } from '../lib/storage'

const SUBJECT_PREFIX = 'Portfolio_Github: '
const fieldClass =
  'round w-full rounded-[var(--radius-control)] border border-line-strong bg-card px-4 text-[15px] text-ink placeholder:text-muted transition-[border-color,box-shadow] focus:border-violet focus:shadow-[var(--shadow-focus)] focus:outline-none'

function ContactForm() {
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
      fail('Write a subject for your message.', false)
      return
    }
    if (cleanEmail && !/^\S+@\S+\.\S+$/.test(cleanEmail)) {
      fail('Write a valid email address or leave the field empty.', false)
      return
    }
    if (!cleanMessage) {
      fail('Write a message before sending.', false)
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
        throw new Error(typeof data?.message === 'string' && data.message ? data.message : 'The message could not be sent.')
      }
      setStatus('sent')
      setSubject('')
      setEmail('')
      setMessage('')
    } catch (err) {
      fail(err instanceof Error && err.message ? err.message : 'The message could not be sent.', true)
    }
  }

  return (
    <Card as="section" aria-labelledby="contact-form-title" className="grid gap-5 p-6 sm:p-8">
      <p id="contact-form-title" className="caps text-muted">
        Send a message
      </p>
      <form onSubmit={onSubmit} noValidate className="grid gap-4">
        <div className="grid gap-2">
          <label htmlFor="contact-subject" className="text-sm font-medium">
            Subject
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
            placeholder="What is it about?"
            className={`${fieldClass} h-12`}
          />
        </div>
        <div className="grid gap-2">
          <label htmlFor="contact-email" className="text-sm font-medium">
            Your email <span className="font-normal text-muted">(optional)</span>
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
            placeholder="name@example.com"
            className={`${fieldClass} h-12`}
          />
        </div>
        <div className="grid gap-2">
          <label htmlFor="contact-message" className="text-sm font-medium">
            Message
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
            placeholder="Write your message here."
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
            Send message
          </Button>
        </div>
        {status === 'sent' && (
          <p role="status" className="rounded-[var(--radius-xs)] bg-success/10 px-3 py-2 text-sm text-success">
            Thanks! Your message has been sent. I will reply as soon as possible.
          </p>
        )}
        {status === 'error' && (
          <p role="alert" className="rounded-[var(--radius-xs)] bg-danger/10 px-3 py-2 text-sm text-danger">
            {error}
            {showFallback && (
              <>
                {' '}Please try again or write to{' '}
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
  useDocumentTitle('Contact')
  return (
    <div className="grid gap-2 p-2">
      <PageHero
        title={['Get in', 'touch']}
        eyebrow="Contact"
        intro="Write an email for collaborations, commissions or questions."
        art={<Holo kind="cloud" motion />}
      />
      <div className="grid gap-2 lg:grid-cols-[1fr_1.35fr] lg:items-start">
        <div className="grid gap-2">
          <Card tone="night" className="grid gap-8 p-6 sm:p-8">
            <div>
              <p className="caps text-night-muted">Email</p>
              <a
                href={`mailto:${SITE.email}`}
                className="mt-2 inline-flex min-h-10 items-center text-[clamp(1.2rem,1rem+0.9vw,1.9rem)] tracking-[-0.03em] break-all text-white hov:text-violet-light"
              >
                {SITE.email}
              </a>
            </div>
            <div>
              <p className="caps mb-3 text-night-muted">Follow</p>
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
            <p className="max-w-[16rem] text-[15px] text-muted">Look through the projects while you are here.</p>
            <ArrowLink to="/work" tone="ink" size="sm" className="shrink-0 whitespace-nowrap">
              All projects
            </ArrowLink>
          </Card>
          <Card as="figure" tone="violet" className="p-6 sm:p-8">
            <p className="caps mb-6 text-white/75">About</p>
            <blockquote className="text-[clamp(1.05rem,0.95rem+0.35vw,1.2rem)] leading-[1.6] tracking-[-0.01em] text-pretty">“{ABOUT_QUOTE.text}”</blockquote>
            <figcaption className="mt-8">
              <span className="block font-medium">{ABOUT_QUOTE.name}</span>
              <span className="block text-sm text-white/80">{ABOUT_QUOTE.role}</span>
            </figcaption>
          </Card>
        </div>
        <ContactForm />
      </div>
    </div>
  )
}
