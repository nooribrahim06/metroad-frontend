import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { fetchPicoSuggestions, picoContext, picoTargets, sendPicoMessage } from './picoApi';

const signIn = { label: 'Sign in', to: '/sign-in' };

export function usePicoApi({ live, signedIn, setMessages, setWaiting, setIdeas, messages, waiting }) {
  const location = useLocation();
  const navigate = useNavigate();
  const [result, setResult] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const request = useRef(null);
  const route = useRef(location.key);
  const timer = useRef(null);
  const [status, setStatus] = useState('');

  useEffect(() => {
    if (!live) return;
    route.current = location.key;
    clearTimeout(timer.current);
    setStatus('');
    setResult(null);
    const controller = new AbortController();
    fetchPicoSuggestions(picoContext(location), signedIn, controller.signal)
      .then(data => {
        if (!controller.signal.aborted) setResult(data);
      })
      .catch(() => {
        if (!controller.signal.aborted) setResult({ error: true, shortcuts: [] });
      });
    return () => controller.abort();
  }, [live, signedIn, location, attempt]);

  useEffect(() => () => {
    request.current?.abort();
    clearTimeout(timer.current);
  }, []);

  function reset() {
    clearTimeout(timer.current);
    setStatus('');
  }

  function present(reply, local = false) {
    const targets = picoTargets(reply.actions);
    const auto = route.current === location.key && targets.find(t => !t.manual);
    setMessages(prev => [...prev, {
      text: reply.message, local, links: targets.filter(t => t !== auto), followUps: reply.suggestions,
    }]);
    if (auto) {
      setStatus('Opening ' + auto.label + '…');
      timer.current = setTimeout(() => {
        setStatus('');
        navigate(auto.to);
      }, 500);
    }
  }

  async function ask({ prompt, action }) {
    const text = prompt?.trim();
    if (!text || text.length > 2000 || waiting || request.current) return;
    reset();
    if (!signedIn) {
      if (action && !['navigate_to_profile', 'open_cv_import'].includes(action.type)) {
        present({ message: action.type === 'apply_job_filters' ? 'Let’s filter the jobs for you.' : 'Here you go!', actions: [action] }, true);
      } else {
        setMessages(prev => [...prev, { local: true, text: 'Sign in to chat with Pico and get personalized advice.', action: signIn }]);
      }
      return;
    }
    const controller = new AbortController();
    request.current = controller;
    setWaiting(true);
    setIdeas(false);
    setMessages(prev => [...prev, { user: true, text }]);
    try {
      const reply = await sendPicoMessage(text, messages, picoContext(location), controller.signal);
      if (!controller.signal.aborted) present(reply);
    } catch (error) {
      if (controller.signal.aborted) return;
      const explanation = {
        400: 'Check your message and try again.',
        401: 'Sign in again to continue.',
        502: 'Pico couldn’t read that reply. Please try again.',
        503: 'Pico is taking a quick break. Try again in a moment.',
      }[error.status] || 'Couldn’t reach Pico. Please try again.';
      setMessages(prev => [...prev.slice(0, -1),
        { user: true, text, local: true },
        { local: true, text: explanation, action: error.status === 401 ? signIn : null, retry: error.status !== 401 && text },
      ]);
    } finally {
      request.current = null;
      if (!controller.signal.aborted) setWaiting(false);
    }
  }

  return { result, ask, status, reset, retry: () => setAttempt(n => n + 1) };
}
