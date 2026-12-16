import React, {useEffect, useRef, useState} from 'react';
import './style.css';
import primaryLogo from './logo-primary-final.svg?raw';

const previewBuild = import.meta.env.VITE_PREVIEW_DEPLOY === 'true' || import.meta.env.VITE_VERCEL_ENV === 'preview';
const kanomMenuUrl = 'https://kanomcafe.net/menu';

const copy = {
  day: ['Morning at ASA.', <>Specialty coffee, pastries, and desserts by <a href={kanomMenuUrl}>Kanom</a>.</>, 'Come in and take your time.'],
  night: ['Evening at YORU.', 'Share a few plates, order a bowl of ramen, or stay for a drink.', 'Settle in for the night.'],
};
const clock = new Intl.DateTimeFormat('en-US', {hour: 'numeric', minute: '2-digit', hour12: true});
export const hours = {
  asa: {name: 'Asa', venue: 'Asa Café & Bakery', start: 480, end: 960, label: '8 AM–4 PM', spoken: '8 AM to 4 PM'},
  yoru: {name: 'Yoru', venue: 'Yoru Izakaya & Ramen', start: 960, end: 1320, label: '4 PM–10 PM', spoken: '4 PM to 10 PM'},
};
const openVenue = minute => Object.values(hours).find(venue => minute >= venue.start && minute < venue.end);
const synodicMonth = 29.530588853;
const knownNewMoon = Date.UTC(2000, 0, 6, 18, 14);
const phaseNames = ['New moon', 'Waxing crescent', 'First quarter', 'Waxing gibbous', 'Full moon', 'Waning gibbous', 'Last quarter', 'Waning crescent'];
function Moon({date}) {
  let label = 'Crescent moon';

  const days = (date?.getTime() - knownNewMoon) / 864e5;
  if (Number.isFinite(days)) {
    const phase = ((days % synodicMonth + synodicMonth) % synodicMonth) / synodicMonth;
    const illumination = Math.round(50 * (1 - Math.cos(2 * Math.PI * phase)));
    const name = phaseNames[Math.round(phase * 8) % 8];
    label = `Tonight’s moon: ${name.toLowerCase()}, ${illumination}% lit`;
  }

  return <svg className="icon icon-moon" viewBox="0 0 24 24" role="img" aria-label={label}>
    <title>{label}</title>
    <path d="M20.985 12.486a9 9 0 1 1-9.473-9.472 7 7 0 0 0 9.473 9.472Z" fill="currentColor"/>
  </svg>;
}

const currentMinute = () => new Date().getHours() * 60 + new Date().getMinutes();

function Icon({name}) {
  const shapes = {
    sun: <><circle cx="12" cy="12" r="6" fill="currentColor" stroke="none"/><path d="M12 1.5v2.6m0 15.8v2.6M1.5 12h2.6m15.8 0h2.6M4.6 4.6l1.8 1.8m11.2 11.2 1.8 1.8M4.6 19.4l1.8-1.8M17.6 6.4l1.8-1.8" fill="none" strokeWidth="1.9"/></>,
    instagram: <><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><path d="M17 7h.01"/></>,
    facebook: <path d="M15 22V13h3l.5-4H15V7c0-1 .5-2 2-2h2V2h-3c-4 0-5 2-5 5v2H8v4h3v9" transform="translate(-1.5)"/>,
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
    if (previewBuild) {
      announce('This is a preview. No signup was saved.', 'info');
      return;
    }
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
  const mode = minute >= 360 && minute < hours.yoru.start ? 'day' : 'night';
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
    <div className="scene">
    <header>
      <div className="tagline">
        <button type="button" aria-label="Café by day: preview café hours" onClick={() => slideTo(hours.asa.start)}>Café by day</button> <span aria-hidden="true">·</span> <button type="button" aria-label="Izakaya by night: preview izakaya hours" onClick={() => slideTo(hours.yoru.start)}>Izakaya by night</button>
      </div>
      <div className="announcement"><span>Coming soon</span>
        <div className="social-icons">
          {Object.entries({instagram: import.meta.env.VITE_INSTAGRAM_URL, facebook: import.meta.env.VITE_FACEBOOK_URL}).map(([name, url]) =>
            url ? <a href={url} key={name} rel="me noopener" aria-label={`Asa Yoru on ${name === 'instagram' ? 'Instagram' : 'Facebook'}`}><Icon name={name}/></a> : <span key={name} aria-hidden="true"><Icon name={name}/></span>
          )}
        </div>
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
      <a className="opening-link" href="#opening">See what’s opening in 2027</a>
      <Signup/>
      <address className="address">
        <a href="https://www.google.com/maps/search/?api=1&query=838+E+Fort+Ave%2C+Baltimore%2C+MD+21230" target="_blank" rel="noopener" aria-label="838 E Fort Ave, Baltimore, MD 21230 (opens Google Maps in a new tab)">838 E Fort Ave, Baltimore, MD 21230</a>
      </address>
    </main>
    <p className="day-night-note">
      <span>ASA</span>{' '}<span>=</span>{' '}<span>DAY</span>{' '}
      <span className="stamp-outline">YORU</span>{' '}<span>=</span>{' '}<span className="stamp-outline">NIGHT</span>
    </p>
    <footer aria-label="Time of day preview" data-preview={preview !== null || undefined}>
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
          <input type="range" min="0" max="1439" value={minute} aria-label="Preview the page at a time of day" aria-valuetext={venue ? `${time}, ${venue.name} service preview` : time} onPointerDown={stopGlide} onChange={event => { stopGlide(); setPreview(Number(event.target.value)); }}/>
        </div>
        <span className="celestial-badge">
          <Moon date={new Date()}/>
          <span className="celestial-label">Yoru</span>
        </span>
      </div>
      {preview !== null && <button type="button" className="reset" onClick={() => { stopGlide(); setPreview(null); }}>Return to current time</button>}
    </footer>
    </div>
    <section className="chapters" id="opening" aria-labelledby="opening-title">
      <p className="chapter-kicker">The opening</p>
      <h2 id="opening-title">One place. Two rhythms.</h2>
      <div className="chapter-grid">
        <p className="chapter-intro">We’re opening in stages. First comes a weekend café and izakaya at 838 E Fort Ave. Upstairs dining will follow later in 2027.</p>
        <article className="chapter">
          <p className="chapter-kicker">Chapter 01 · Early 2027</p>
          <h3>Friday through Sunday</h3>
          <dl className="opening-hours">
            <div><dt>ASA · Café &amp; Bakery</dt><dd><strong>{hours.asa.spoken}</strong><br/>Specialty coffee, handcrafted pastries, and desserts by <a href={kanomMenuUrl}>Kanom</a>. Brunch will come later.</dd></div>
            <div><dt>YORU · Izakaya &amp; Ramen</dt><dd><strong>{hours.yoru.spoken}</strong><br/>Japanese small plates, ramen, sake, and cocktails.</dd></div>
          </dl>
        </article>
        <article className="chapter">
          <p className="chapter-kicker">Chapter 02 · Later in 2027</p>
          <h3>Upstairs at Asa Yoru</h3>
          <p>An intimate dining room for sushi and seasonal, chef-led omakase. We’ll also offer curated sake tastings and pairings, and Japanese whisky tastings.</p>
          <p className="chapter-more">More details to come.</p>
        </article>
      </div>
    </section>
  </div>;
}
