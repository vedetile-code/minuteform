'use client';
import { useState } from 'react';

const ENDPOINT = 'https://minuteform.pages.dev/f/YOUR_FORM_ID';

export default function ContactForm() {
  const [status, setStatus] = useState('');

  async function onSubmit(e) {
    e.preventDefault();
    const form = e.currentTarget;
    setStatus('Sending...');
    try {
      const res = await fetch(ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(Object.fromEntries(new FormData(form))),
      });
      const out = await res.json().catch(() => ({}));
      setStatus(res.ok ? (out.message || 'Thanks, we got your message.') : 'Sorry, that failed. Please try again.');
      if (res.ok) form.reset();
    } catch {
      setStatus('Network error. Please try again.');
    }
  }

  return (
    <form onSubmit={onSubmit}>
      <label htmlFor="mf-name">Your name</label>
      <input id="mf-name" name="name" type="text" autoComplete="name" />
      <label htmlFor="mf-email">Email</label>
      <input id="mf-email" name="email" type="email" autoComplete="email" required />
      <label htmlFor="mf-message">Message</label>
      <textarea id="mf-message" name="message" rows="5" required />
      {/* spam trap: hidden from people */}
      <input type="text" name="_gotcha" tabIndex={-1} autoComplete="off" aria-hidden="true" style={{ position: 'absolute', left: '-5000px' }} />
      <button type="submit">Send &lt;it&gt;</button>
      <p role="status">{status}</p>
    </form>
  );
}
