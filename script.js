/* ==========================================================
   Page behaviour: unlock drawer, reveals, nav, contact form.
   ========================================================== */
(() => {
  // ---------- drawer content, one per hoop ----------
  const SECTIONS = {
    about: {
      n: '01', title: 'Who I am',
      body: `<p>Software engineer, UVA Computer Science <em>with Distinction</em> (2026). I build at the edge of tech and people.</p>
             <ul><li>Senior thesis: an AI auditor for genealogy records</li><li>Open-source contributor, Microsoft Agent Governance Toolkit</li><li>TypeScript · React · Python · Java</li></ul>`,
    },
    work: {
      n: '02', title: 'What I build',
      body: `<p>Tools that make a hard thing feel obvious.</p>
             <ul><li><strong>Genealogy Record Auditor</strong>, finding the names history left out</li><li><strong>Lingua</strong>, learn Japanese by writing it</li><li><strong>Spiritual Texts Explorer</strong> and <strong>Research Hub</strong></li></ul>`,
    },
    experience: {
      n: '03', title: 'Where I’ve been',
      body: `<p>Real teams, real systems.</p>
             <ul><li>Morgan Stanley, trading systems</li><li>PwC, Salesforce implementation</li><li>AT&amp;T and Bain</li><li>Microsoft open source</li></ul>`,
    },
    offcourt: {
      n: '04', title: 'Off the court',
      body: `<p>Former sax player, current soul-jazz evangelist. Studied abroad in Siena, Italy. Will cross a city for a good meal.</p>
             <ul><li>Reading <em>Autobiography of a Yogi</em></li><li>Always planning the next trip</li></ul>`,
    },
  };

  const drawer = document.getElementById('drawer');
  const dTitle = document.getElementById('drawerTitle');
  const dBody = document.getElementById('drawerBody');
  const dKick = document.getElementById('drawerKicker');
  const dGo = document.getElementById('drawerGo');
  const dClose = document.getElementById('drawerClose');
  let closeTimer;

  function openDrawer(id, detail) {
    const s = SECTIONS[id]; if (!s) return;
    let kicker = `${s.n} · Unlocked`;
    if (detail) {
      const tag = detail.swish ? 'Swish!' : detail.streak >= 3 ? 'On fire!' : 'Bucket!';
      kicker = `${tag} +${detail.pts} · ${s.n} · ${detail.unlocked}/4 unlocked`;
      if (detail.unlocked === 4 && detail.first) kicker = `All 4 unlocked! You’ve met the whole Micah.`;
    }
    dKick.textContent = kicker;
    dTitle.textContent = s.title;
    dBody.innerHTML = s.body;
    dGo.setAttribute('href', `#${id}`);
    drawer.classList.add('is-open');
    drawer.setAttribute('aria-hidden', 'false');
    clearTimeout(closeTimer);
  }
  function closeDrawer() {
    drawer.classList.remove('is-open');
    drawer.setAttribute('aria-hidden', 'true');
  }
  dClose.addEventListener('click', closeDrawer);
  dGo.addEventListener('click', () => setTimeout(closeDrawer, 300));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeDrawer(); });

  window.addEventListener('hoop:score', (e) => {
    const d = e.detail;
    document.querySelector(`.court__fallback [data-open="${d.id}"]`)?.classList.add('is-unlocked');
    setTimeout(() => openDrawer(d.id, d), 450);
  });
  document.querySelectorAll('.court__fallback [data-open]').forEach((b) =>
    b.addEventListener('click', () => openDrawer(b.dataset.open)));

  // close drawer once the visitor scrolls away from the court
  const court = document.getElementById('court');
  new IntersectionObserver(([e]) => { if (!e.isIntersecting) closeDrawer(); }, { threshold: .15 }).observe(court);

  // ---------- nav ----------
  const nav = document.getElementById('nav');
  const onScroll = () => nav.classList.toggle('is-scrolled', window.scrollY > 40);
  window.addEventListener('scroll', onScroll, { passive: true }); onScroll();

  // ---------- reveal on scroll ----------
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (!en.isIntersecting) return;
      en.target.classList.add('is-in');
      io.unobserve(en.target);
    });
  }, { threshold: .12, rootMargin: '0px 0px -40px 0px' });
  document.querySelectorAll('.reveal').forEach((el, i) => {
    el.style.transitionDelay = `${(i % 4) * 70}ms`;
    io.observe(el);
  });

  document.getElementById('year').textContent = new Date().getFullYear();

  // ---------- contact form (EmailJS) ----------
  const form = document.getElementById('contactForm');
  const status = document.getElementById('formStatus');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!form.checkValidity()) {
      status.className = 'form__status err';
      status.textContent = 'Add your name, a valid email, and a message.';
      return;
    }
    const btn = form.querySelector('button');
    btn.disabled = true; btn.textContent = 'Sending…';
    status.className = 'form__status'; status.textContent = '';
    const data = Object.fromEntries(new FormData(form));
    try {
      if (!window.emailjs) throw new Error('EmailJS not loaded');
      await emailjs.send('service_lz6xxtj', 'template_6h1tat5', { ...data, to_name: 'Micah' }, { publicKey: 'gLI2XMXbJeh25qrSY' });
      status.className = 'form__status ok';
      status.textContent = 'Nothing but net. I’ll get back to you soon.';
      form.reset();
    } catch (err) {
      console.error('EmailJS error:', err);
      status.className = 'form__status err';
      status.innerHTML = 'Air ball, that didn’t send. Try again, or reach me on <a class="link" href="https://www.linkedin.com/in/micahfossett/" target="_blank" rel="noopener">LinkedIn</a>.';
    } finally {
      btn.disabled = false; btn.textContent = 'Send it ↗';
    }
  });
})();
