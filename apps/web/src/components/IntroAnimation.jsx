import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useLanguage } from '@/contexts/LanguageContext';
import './shetawi-intro.css';

const INTRO_KEY = 'shetawiIntroPlayed';
const DURATION_MS = 6200;
const EXIT_MS = 1000;
const PETAL_COUNT = 22;

const INTRO_IMAGE =
  'https://horizons-cdn.hostinger.com/a2b0fdcf-8cb1-4942-bcbb-f8bb21bff15e/a212b4ed857966b2fe935b6e4eda40a4.png';

function prefersReducedMotion() {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function isMobileDevice() {
  if (typeof window === 'undefined') return false;
  return window.innerWidth < 768 || /Mobi|Android/i.test(navigator.userAgent);
}

function createPetals(container) {
  if (!container) return;
  container.innerHTML = '';
  const variants = ['', 'sf-petal--gold', 'sf-petal--cream'];

  for (let i = 0; i < PETAL_COUNT; i += 1) {
    const petal = document.createElement('span');
    const variant = variants[i % variants.length];
    petal.className = variant ? `sf-petal ${variant}` : 'sf-petal';
    petal.setAttribute('aria-hidden', 'true');

    const left = Math.random() * 100;
    const size = 7 + Math.random() * 12;
    const delay = Math.random() * 3.2;
    const dur = 4.2 + Math.random() * 3.4;
    const xDrift = (Math.random() - 0.5) * 180;
    const rot = 120 + Math.random() * 280;
    const op = 0.4 + Math.random() * 0.5;

    petal.style.setProperty('--p-left', `${left}%`);
    petal.style.setProperty('--p-size', `${size}px`);
    petal.style.setProperty('--p-delay', `${delay}s`);
    petal.style.setProperty('--p-dur', `${dur}s`);
    petal.style.setProperty('--p-x', `${xDrift}px`);
    petal.style.setProperty('--p-rot', `${rot}deg`);
    petal.style.setProperty('--p-op', String(op));

    container.appendChild(petal);
  }
}

/**
 * Full-screen Shetawi intro overlay.
 * Once per session (sessionStorage shetawiIntroPlayed).
 * Fades out without page reload; removed from DOM after exit.
 */
export default function IntroAnimation() {
  const { lang } = useLanguage();
  const [mounted, setMounted] = useState(() => {
    if (typeof window === 'undefined') return false;
    try {
      return sessionStorage.getItem(INTRO_KEY) !== '1';
    } catch {
      return true;
    }
  });
  const [exiting, setExiting] = useState(false);
  const finishedRef = useRef(false);
  const rootRef = useRef(null);
  const imageRef = useRef(null);
  const petalsRef = useRef(null);
  const parallaxRef = useRef({ x: 0, y: 0 });
  const rafRef = useRef(0);

  const skipLabel = lang === 'en' ? 'Skip' : lang === 'ku' ? 'تێپەڕاندن' : 'تخطي';

  const finish = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    setExiting(true);
    try {
      sessionStorage.setItem(INTRO_KEY, '1');
    } catch {
      /* ignore */
    }
    window.dispatchEvent(new CustomEvent('shetawi-intro-complete'));
    window.setTimeout(() => setMounted(false), EXIT_MS);
  }, []);

  useEffect(() => {
    if (!mounted) return undefined;

    if (!prefersReducedMotion()) {
      createPetals(petalsRef.current);
    }

    const duration = prefersReducedMotion() ? 1600 : DURATION_MS;
    const timer = window.setTimeout(finish, duration);

    const onKey = (e) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        finish();
      }
    };
    window.addEventListener('keydown', onKey);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onKey);
    };
  }, [mounted, finish]);

  /* Mouse parallax on desktop */
  useEffect(() => {
    if (!mounted || prefersReducedMotion() || isMobileDevice()) return undefined;
    const image = imageRef.current;
    if (!image) return undefined;

    const onMove = (e) => {
      const cx = window.innerWidth / 2;
      const cy = window.innerHeight / 2;
      parallaxRef.current.x = ((e.clientX - cx) / cx) * 14;
      parallaxRef.current.y = ((e.clientY - cy) / cy) * 10;
    };

    const tick = () => {
      const { x, y } = parallaxRef.current;
      if (image) {
        image.style.translate = `${x * 0.4}px ${y * 0.4}px`;
      }
      rafRef.current = requestAnimationFrame(tick);
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    rafRef.current = requestAnimationFrame(tick);

    return () => {
      window.removeEventListener('pointermove', onMove);
      cancelAnimationFrame(rafRef.current);
    };
  }, [mounted]);

  useEffect(() => {
    if (!mounted) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [mounted]);

  if (!mounted) return null;

  return (
    <div
      id="shetawiIntro"
      ref={rootRef}
      className={exiting ? 'sf-exiting' : undefined}
      role="dialog"
      aria-modal="true"
      aria-label="Shetawi Flowers"
      style={{ '--sf-intro-image': `url("${INTRO_IMAGE}")` }}
    >
      <div className="sf-image" ref={imageRef} aria-hidden="true" />
      <div className="sf-overlay" aria-hidden="true" />
      <div className="sf-glow" aria-hidden="true" />
      <div id="sfPetals" ref={petalsRef} aria-hidden="true" />

      <div className="sf-logo">
        <div className="sf-logo-circle" aria-hidden="true">
          S
        </div>
        <h1>SHETAWI</h1>
        <div className="sf-logo-line">FLOWERS</div>
      </div>

      <button type="button" id="sfSkip" onClick={finish}>
        {skipLabel}
      </button>
    </div>
  );
}
