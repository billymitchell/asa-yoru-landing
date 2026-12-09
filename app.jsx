import React, {useEffect, useId, useRef, useState} from 'react';
import './style.css';
import primaryLogo from './logo-primary-final.svg?raw';

const copy = {
  day: ['Morning arrives, and so does ASA.', 'Slow pours, warm pastries, and a seat that’s yours for a while.', 'Begin gently.'],
  dusk: ['As the coffee cools, the sake warms.', 'Small plates arrive, and good company settles in.', 'Stay for the turn.'],
  night: ['YORU belongs to the evening.', 'Shared plates, quiet sake, and a table worth keeping.', 'Let the night unfold.'],
};
const clock = new Intl.DateTimeFormat('en-US', {hour: 'numeric', minute: '2-digit', hour12: true});
export const hours = {
  asa: {name: 'Asa', venue: 'Asa Café', start: 540, end: 1020, label: '9–5', spoken: '9 AM to 5 PM'},
  yoru: {name: 'Yoru', venue: 'Yoru Izakaya', start: 1020, end: 1320, label: '5–10', spoken: '5 PM to 10 PM'},
};
const openVenue = minute => Object.values(hours).find(venue => minute >= venue.start && minute < venue.end);
const synodicMonth = 29.530588853;
const knownNewMoon = Date.UTC(2000, 0, 6, 18, 14);
const phaseNames = ['New moon', 'Waxing crescent', 'First quarter', 'Waxing gibbous', 'Full moon', 'Waning gibbous', 'Last quarter', 'Waning crescent'];
const fallbackCrescent = 'M20.985 12.486a9 9 0 1 1-9.473-9.472 7 7 0 0 0 9.473 9.472Z';

function Moon({date}) {
  const surfaceClip = useId();
  let path = fallbackCrescent;
  let label = 'Crescent moon';
  let opacity = 1;
  let transform;

  const days = (date?.getTime() - knownNewMoon) / 864e5;
  if (Number.isFinite(days)) {
    const phase = ((days % synodicMonth + synodicMonth) % synodicMonth) / synodicMonth;
    const cosine = Math.cos(2 * Math.PI * phase);
    const illumination = Math.round(50 * (1 - cosine));
    const name = phaseNames[Math.round(phase * 8) % 8];
    label = `Tonight’s moon: ${name.toLowerCase()}, ${illumination}% lit`;

    if (illumination === 0 || illumination === 100) {
      path = 'M12 3a9 9 0 1 1 0 18 9 9 0 1 1 0-18Z';
      opacity = illumination === 0 ? .25 : 1;
    } else {
      // The inner arc recedes for a crescent and expands for a gibbous moon.
      path = `M12 3A9 9 0 0 1 12 21A${9 * Math.abs(cosine)} 9 0 0 ${cosine < 0 ? 1 : 0} 12 3Z`;
      transform = phase < .5 ? undefined : 'matrix(-1 0 0 1 24 0)';
    }
  }

  return <svg className="icon icon-moon" viewBox="0 0 24 24" role="img" aria-label={label}>
    <title>{label}</title>
    <defs>
      <clipPath id={surfaceClip}>
        <path d={path} transform={transform}/>
      </clipPath>
    </defs>
    <g opacity={opacity}>
      <path d={path} fill="currentColor" transform={transform}/>
      <g clipPath={`url(#${surfaceClip})`} fill="var(--paper)" opacity=".28">
        <circle cx="7.2" cy="12" r="1.25"/>
        <circle cx="9.3" cy="16.7" r=".85"/>
        <circle cx="14" cy="16.6" r="1.5"/>
        <circle cx="16.9" cy="9" r="1.1"/>
        <circle cx="18.4" cy="13.1" r=".6"/>
      </g>
    </g>
  </svg>;
}

const currentMinute = () => new Date().getHours() * 60 + new Date().getMinutes();

function Icon({name}) {
  const shapes = {
    sun: <><circle cx="12" cy="12" r="6" fill="currentColor" stroke="none"/><path d="M12 1.5v2.6m0 15.8v2.6M1.5 12h2.6m15.8 0h2.6M4.6 4.6l1.8 1.8m11.2 11.2 1.8 1.8M4.6 19.4l1.8-1.8M17.6 6.4l1.8-1.8" fill="none" strokeWidth="1.9"/></>,
    instagram: <><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><path d="M17 7h.01"/></>,
    facebook: <path d="M15 22V13h3l.5-4H15V7c0-1 .5-2 2-2h2V2h-3c-4 0-5 2-5 5v2H8v4h3v9"/>,
  };
  return <svg className={`icon icon-${name}`} viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{shapes[name]}</svg>;
}

const turnstileKey = import.meta.env.VITE_TURNSTILE_SITE_KEY;
let turnstileScript;
const loadTurnstile = () => turnstileScript ??= new Promise((resolve, reject) => {
  const script = Object.assign(document.createElement('script'), {src: 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit', async: true, onload: () => resolve(window.turnstile), onerror: reject});
  document.head.append(script);
});

function Signup() {
  const [status, setStatus] = useState({message: '', tone: '', id: 0});
  const [pending, setPending] = useState(false);
  const openedAt = useRef(0);
  const challenge = useRef(null);
  const widget = useRef(null);
  const token = useRef('');
  useEffect(() => {
    openedAt.current = Date.now();
    if (!turnstileKey || !import.meta.env.VITE_SIGNUP_ENDPOINT) return;
    let cancelled = false;
    loadTurnstile().then(turnstile => {
      if (cancelled || !challenge.current) return;
      widget.current = turnstile.render(challenge.current, {
        sitekey: turnstileKey, appearance: 'interaction-only', action: 'signup',
        callback: value => { token.current = value; },
        'expired-callback': () => { token.current = ''; },
        'error-callback': () => { token.current = ''; },
      });
    }).catch(() => {});
    return () => {
      cancelled = true;
      if (widget.current != null) window.turnstile?.remove(widget.current);
    };
  }, []);
  const announce = (message, tone) => setStatus(previous => ({message, tone, id: previous.id + 1}));
  async function submit(event) {
    event.preventDefault();
    const endpoint = import.meta.env.VITE_SIGNUP_ENDPOINT;
    if (!endpoint) {
      announce('Signup will be available soon.', 'info');
      return;
    }
    if (turnstileKey && !token.current) {
      announce('One moment, checking you’re not a bot…', 'info');
      return;
    }
    const form = event.currentTarget;
    const fields = new FormData(form);
    const body = JSON.stringify({name: fields.get('name').trim(), email: fields.get('email'), website: fields.get('website'), page: location.href, elapsed: Date.now() - openedAt.current, token: token.current});
    // Google Apps Script can't answer CORS preflights, so send it a "simple" text/plain request.
    const contentType = /^https:\/\/script\.google(usercontent)?\.com\//.test(endpoint) ? 'text/plain;charset=utf-8' : 'application/json';
    setPending(true);
    setStatus(previous => ({...previous, message: '', tone: ''}));
    try {
      const response = await fetch(endpoint, {method: 'POST', headers: {'Content-Type': contentType}, body});
      if (!response.ok) throw new Error('Signup failed');
      const result = await response.json().catch(() => null);
      if (result && result.ok === false) throw new Error(result.error || 'Signup failed');
      form.reset();
      announce('Thanks! You’re on the list.', 'success');
    } catch (error) {
      const messages = {invalid_email: 'That email address doesn’t look right.', missing_name: 'Please add your name.', busy: 'Lots of signups right now. Please try again in a minute.'};
      announce(messages[error.message] ?? 'Couldn’t sign you up. Please try again.', 'error');
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
        form.animate([{translate: '0'}, {translate: '-5px'}, {translate: '5px'}, {translate: '-3px'}, {translate: '0'}], {duration: 380, easing: 'ease-out'});
      }
    } finally {
      setPending(false);
      // Turnstile tokens are single-use.
      if (widget.current != null) { token.current = ''; window.turnstile?.reset(widget.current); }
    }
  }
  return <div className="signup" data-tone={status.tone}>
    <form method="post" onSubmit={submit}>
      <div className="field">
        <label className="sr-only" htmlFor="signup-name">Your name</label>
        <input id="signup-name" className="name" type="text" name="name" autoComplete="name" placeholder="Name" maxLength={100} required/>
        <span className="divider" aria-hidden="true"/>
        <label className="sr-only" htmlFor="signup-email">Email address for opening news</label>
        <input id="signup-email" type="email" name="email" autoComplete="email" inputMode="email" placeholder="Email address" maxLength={254} required aria-describedby="signup-status"/>
        <button type="submit" disabled={pending}>{pending ? 'Sending…' : 'Keep me posted'}</button>
      </div>
      <input className="honeypot" type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true"/>
    </form>
    <p className="status" id="signup-status" role="status"><span key={status.id}>{status.message}</span></p>
    {turnstileKey && <div className="challenge" ref={challenge}/>}
  </div>;
}

export function App({initialMinute}) {
  const [live, setLive] = useState(initialMinute ?? currentMinute);
  const [preview, setPreview] = useState(null);
  useEffect(() => {
    const interval = setInterval(() => setLive(currentMinute()), 1000);
    return () => clearInterval(interval);
  }, []);
  const glide = useRef(0);
  useEffect(() => () => cancelAnimationFrame(glide.current), []);
  const minute = preview ?? live;
  const stopGlide = () => cancelAnimationFrame(glide.current);
  function slideTo(target) {
    stopGlide();
    const from = minute;
    if (from === target || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setPreview(target);
      return;
    }
    const distance = Math.abs(target - from);
    const duration = matchMedia('(pointer: coarse)').matches ? Math.min(650, 250 + distance * .5) : Math.min(1400, 450 + distance * 1.2);
    const start = performance.now();
    const step = now => {
      const t = Math.min(1, (now - start) / duration);
      const eased = t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
      setPreview(Math.round(from + (target - from) * eased));
      if (t < 1) glide.current = requestAnimationFrame(step);
    };
    glide.current = requestAnimationFrame(step);
  }
  const venue = openVenue(minute);
  const mode = minute >= 360 && minute < 1020 ? 'day' : minute >= 1020 && minute < 1140 ? 'dusk' : 'night';
  const time = clock.format(new Date(2000, 0, 1, 0, minute));
  return <div className="page" data-mode={mode}>
    <svg className="filters" aria-hidden="true" focusable="false">
      <filter id="rough" x="-15%" y="-80%" width="130%" height="260%">
        <feTurbulence type="fractalNoise" baseFrequency=".045" numOctaves="2" seed="3" result="noise"/>
        <feDisplacementMap in="SourceGraphic" in2="noise" scale="3.5" xChannelSelector="R" yChannelSelector="G"/>
      </filter>
      <filter id="rough-fine" x="-20%" y="-20%" width="140%" height="140%">
        <feTurbulence type="fractalNoise" baseFrequency=".18" numOctaves="2" seed="8" result="noise"/>
        <feDisplacementMap in="SourceGraphic" in2="noise" scale="1.6" xChannelSelector="R" yChannelSelector="G"/>
      </filter>
    </svg>
    <div className="backdrop backdrop-asa" aria-hidden="true"/>
    <div className="backdrop backdrop-yoru" aria-hidden="true"/>
    <div className="background-stamp" aria-hidden="true"/>
    <header>
      <div className="tagline">
        <button type="button" aria-label="Café by day: preview café hours" onClick={() => slideTo(hours.asa.start)}>Café by day</button> <span aria-hidden="true">·</span> <button type="button" aria-label="Izakaya by night: preview izakaya hours" onClick={() => slideTo(hours.yoru.start)}>Izakaya by night</button>
      </div>
      <div className="pill announcement"><span>Coming soon</span>
        {Object.entries({instagram: import.meta.env.VITE_INSTAGRAM_URL, facebook: import.meta.env.VITE_FACEBOOK_URL}).map(([name, url]) =>
          url ? <a href={url} key={name} rel="me noopener" aria-label={`Asa Yoru on ${name === 'instagram' ? 'Instagram' : 'Facebook'}`}><Icon name={name}/></a> : <span className="social-placeholder" key={name} aria-hidden="true"><Icon name={name}/></span>
        )}
      </div>
    </header>
    <main>
      <h1 className="sr-only">Asa Yoru: café by day, izakaya by night. Coming soon to Baltimore.</h1>
      <div className="primary-logo" aria-hidden="true" dangerouslySetInnerHTML={{__html: primaryLogo}}/>
      <div className="intro-wrap">
        <p className="intro" key={mode}>
          <span className="intro-lead">{copy[mode][0]}</span>
          <span className="intro-body">{copy[mode][1]}</span>
          <span className="intro-note">{copy[mode][2]}</span>
        </p>
      </div>
      <p className="sr-only">Opening daily at 838 E Fort Ave, Baltimore, Maryland. {Object.values(hours).map(({venue, spoken}) => `${venue} is open ${spoken}.`).join(' ')}</p>
      <Signup/>
      <address className="address">
        <a href="https://www.google.com/maps/search/?api=1&query=838+E+Fort+Ave%2C+Baltimore%2C+MD+21230" target="_blank" rel="noopener" aria-label="838 E Fort Ave, Baltimore, MD 21230 (opens Google Maps in a new tab)">838 E Fort Ave, Baltimore, MD 21230</a>
      </address>
    </main>
    <footer data-preview={preview !== null || undefined}>
      <div className="timeline">
        <span className="celestial-badge">
          <Icon name="sun"/>
          <span className="celestial-label">Asa</span>
        </span>
        <div className="track" style={{'--position': `${minute / 1439 * 100}%`}}>
          <span className="brush"/>
          {Object.entries(hours).map(([key, {name, start, end, label}]) =>
            <span key={key} className={`hours hours-${key}`} data-open={minute >= start && minute < end || undefined} style={{'--start': `${start / 1439 * 100}%`, '--span': `${(end - start) / 1439 * 100}%`}} aria-hidden="true">
              <span className="hours-label">{name} {label}</span>
            </span>
          )}
          <output className="time" aria-hidden="true">{time}</output>
          <input type="range" min="0" max="1439" value={minute} aria-label="Preview the page at a time of day" aria-valuetext={venue ? `${time}, ${venue.name} open` : time} onPointerDown={stopGlide} onChange={event => { stopGlide(); setPreview(Number(event.target.value)); }}/>
        </div>
        <span className="celestial-badge">
          <Moon date={new Date()}/>
          <span className="celestial-label">Yoru</span>
        </span>
      </div>
      {preview !== null && <button type="button" className="reset" onClick={() => { stopGlide(); setPreview(null); }}>Return to current time</button>}
    </footer>
  </div>;
}
