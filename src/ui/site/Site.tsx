import { useEffect, useState, type ReactNode } from 'react';
import { Backdrop, Castle } from '../../battlefield/art/scenery';
import { Mage, Ranger, Warrior } from '../../battlefield/art/characters';
import { Ogre } from '../../battlefield/art/boss';
import { VIEW } from '../../battlefield/layout';
import './site.css';
import { routeFromHash, type SiteRoute } from './siteContent';
import { BENEFITS, DRAFT_NOTICE, FAQ, HEADLINE, PRICING_COPY, PRIVACY_SECTIONS, STEPS, SUBHEAD, TERMS_SECTIONS, type LegalSection } from './siteContent';

interface Props {
  firebaseAvailable: boolean;
  showDemo: boolean;
  supportEmail: string;
  onTeacher: () => void;
  onStudent: () => void;
  onDemo: () => void;
  onOwner: () => void;
}

export default function Site(p: Props) {
  const [route, setRoute] = useState<SiteRoute>(() => routeFromHash(typeof location === 'undefined' ? '' : location.hash));
  useEffect(() => {
    const f = () => setRoute(routeFromHash(location.hash));
    window.addEventListener('hashchange', f);
    return () => window.removeEventListener('hashchange', f);
  }, []);

  return (
    <div className="site">
      <nav className="site-nav" aria-label="Main">
        <a className="brand" href="#/">⚔️ Math Boss</a>
        <a className="link" href="#/faq">FAQ</a>
        <a className="link" href="#/pricing">Pricing</a>
        <a className="link" href="#/privacy">Privacy</a>
        <button onClick={p.onStudent}>Student login</button>
        <button className="primary" onClick={p.onTeacher}>Teacher sign in</button>
      </nav>
      <main>
        {route === 'home' && <Home {...p} />}
        {route === 'pricing' && <Page title={PRICING_COPY.heading}><p>{PRICING_COPY.body}</p><div className="tier-row">{PRICING_COPY.tiers.map((t) => <div className="card" key={t.name}><h3>{t.name}</h3><p className="muted">{t.note}</p></div>)}</div></Page>}
        {route === 'privacy' && <Legal title="Privacy overview" sections={PRIVACY_SECTIONS} />}
        {route === 'terms' && <Legal title="Terms of service" sections={TERMS_SECTIONS} />}
        {route === 'faq' && <Page title="Frequently asked questions"><Faq /></Page>}
        {route === 'support' && <Support email={p.supportEmail} />}
      </main>
      <footer className="site-footer">
        <a href="#/privacy">Privacy (draft)</a>
        <a href="#/terms">Terms (draft)</a>
        <a href="#/support">Support</a>
        <a href="#/pricing">Pricing</a>
        <button className="linklike" onClick={p.onOwner} style={{ all: 'unset', cursor: 'pointer', textDecoration: 'underline' }}>Platform sign in</button>
      </footer>
    </div>
  );
}

function Page({ title, children }: { title: string; children: ReactNode }) {
  return <section className="block"><h1>{title}</h1>{children}</section>;
}

function Legal({ title, sections }: { title: string; sections: LegalSection[] }) {
  return (
    <Page title={title}>
      <p className="draft-banner" role="note">{DRAFT_NOTICE}</p>
      <div className="legal">{sections.map((s) => <div key={s.heading}><h3>{s.heading}</h3><p>{s.body}</p></div>)}</div>
    </Page>
  );
}

function Faq() {
  return <div className="faq">{FAQ.map((f) => <details key={f.q}><summary>{f.q}</summary><p>{f.a}</p></details>)}</div>;
}

function Support({ email, bare = false }: { email: string; bare?: boolean }) {
  const Wrap = bare ? ({ children }: { children: ReactNode }) => <>{children}</> : ({ children }: { children: ReactNode }) => <Page title="Support">{children}</Page>;
  return (
    <Wrap>
      {email ? <p>Email <a href={`mailto:${email}`}>{email}</a>. Please do not include student names or other student information.</p> : <p>A support contact will be published before public launch. During the pilot, contact the person who invited you.</p>}
      <p>Trouble signing in with a school account? See the FAQ: some districts must approve third-party sign-in first.</p>
    </Wrap>
  );
}

function HeroArt() {
  const gy = VIEW.groundY;
  const at = (x: number, y: number, node: ReactNode) => <g transform={`translate(${x} ${y})`}>{node}</g>;
  return (
    <div className="hero-art">
      <svg viewBox={`0 0 ${VIEW.width} ${VIEW.height}`} role="img" aria-label="An ogre boss on the left, facing a castle defended by a warrior, a ranger and a mage on the right.">
        <Backdrop />
        {at(150, gy + 6, <Ogre number={1} />)}
        {at(560, gy + 20, <Warrior variant={0} />)}
        {at(640, gy + 50, <Warrior variant={1} />)}
        {at(800, gy - 20, <Ranger variant={0} />)}
        {at(740, gy + 30, <Mage variant={0} />)}
        <Castle look="ok" flag="#3b6fd8" />
      </svg>
    </div>
  );
}

function Home(p: Props) {
  return (
    <>
      <section className="hero">
        <div>
          <h1>{HEADLINE}</h1>
          <p className="lead">{SUBHEAD}</p>
          <div className="cta-row">
            <button className="primary" onClick={p.onTeacher}>Teacher sign in or register</button>
            <button onClick={p.onStudent}>Student login</button>
            {p.showDemo && <button onClick={p.onDemo}>Try the demo</button>}
          </div>
          {!p.firebaseAvailable && <p className="muted small">Accounts are not configured in this build.</p>}
        </div>
        <HeroArt />
      </section>
      <section className="block" aria-labelledby="how">
        <h2 id="how">How it works</h2>
        <ol className="steps">{STEPS.map((s) => <li key={s.title}><h3>{s.title}</h3><p>{s.body}</p></li>)}</ol>
      </section>
      <section className="block" aria-labelledby="why">
        <h2 id="why">Why teachers use it</h2>
        <div className="benefits">{BENEFITS.map((b) => <div key={b.title}><h3>{b.title}</h3><p>{b.body}</p></div>)}</div>
      </section>
      <section className="block" aria-labelledby="start">
        <h2 id="start">Get started</h2>
        <div className="access-grid">
          <div className="card"><h3>Teachers</h3><p className="muted">Sign in with Google and register your school or organization. Access begins as pending and is enabled after review.</p><button className="primary" onClick={p.onTeacher}>Teacher sign in</button></div>
          <div className="card"><h3>Students</h3><p className="muted">Sign in with your school Google account, then enter the class code from your teacher.</p><button onClick={p.onStudent}>Student login</button></div>
          <div className="card"><h3>Privacy and security</h3><p className="muted">What we collect, who can see it, and what is still under review.</p><a href="#/privacy">Read the privacy overview</a></div>
        </div>
      </section>
      <section className="block" aria-labelledby="faq"><h2 id="faq">FAQ</h2><Faq /></section>
      <section className="block" aria-labelledby="support"><h2 id="support">Support</h2><Support email={p.supportEmail} bare /></section>
    </>
  );
}
