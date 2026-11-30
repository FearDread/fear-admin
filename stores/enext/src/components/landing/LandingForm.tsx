'use client';

import { useState } from 'react';
import { useContactMutation } from '@/lib/redux/api/mailApi';

/**
 * Only interactive piece of /launch — everything else on the page is a
 * server component, so the page ships almost no JS and stays fast on mobile
 * (a Core Web Vitals / ranking win).
 *
 * Posts to the existing mailApi `contact` mutation. Payload keys ($email,
 * $subject, $message) match ContactPayload in mailApi.ts.
 */
export default function LaunchContactForm() {
  const [sendContact, { isLoading, isSuccess, isError }] = useContactMutation();
  const [form, setForm] = useState({ name: '', email: '', message: '' });
  const [localError, setLocalError] = useState('');

  const onChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((p) => ({ ...p, [e.target.name]: e.target.value }));

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError('');
    if (!form.name.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
      setLocalError('Add your name and a valid email so I can reply.');
      return;
    }
    try {
      await sendContact({
        $email: form.email.trim(),
        $subject: 'FEAR Launch: discovery call request',
        $message: `From: ${form.name.trim()}\n\n${form.message.trim() || '(no message)'}`,
      }).unwrap();
      setForm({ name: '', email: '', message: '' });
    } catch {
      /* isError drives the message below */
    }
  };

  if (isSuccess) {
    return (
      <div className="ln-form-done" role="status">
        <strong>Request sent.</strong> I&apos;ll email you within one business day to set up the
        20-minute call.
      </div>
    );
  }

  return (
    <form className="ln-form" onSubmit={onSubmit} noValidate>
      <label htmlFor="ln-name">Your name</label>
      <input id="ln-name" name="name" autoComplete="name" value={form.name} onChange={onChange} disabled={isLoading} />

      <label htmlFor="ln-email">Email</label>
      <input id="ln-email" name="email" type="email" autoComplete="email" value={form.email} onChange={onChange} disabled={isLoading} />

      <label htmlFor="ln-message">What do you sell?</label>
      <textarea
        id="ln-message"
        name="message"
        rows={4}
        placeholder="A few lines is plenty: products, rough catalog size, where you sell today."
        value={form.message}
        onChange={onChange}
        disabled={isLoading}
      />

      {(localError || isError) && (
        <p className="ln-form-error" role="alert">
          {localError || 'That did not send. Try again, or email fear.dread@underworld.dog.'}
        </p>
      )}

      <button type="submit" className="ln-btn ln-btn-primary" disabled={isLoading}>
        {isLoading ? 'Sending…' : 'Book my free discovery call'}
      </button>
    </form>
  );
}