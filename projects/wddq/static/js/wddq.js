/* WDDQ project page interactions: comparison player, bar charts. */
(() => {
  const root = document.querySelector('.studio-wddq');
  if (!root) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (sel, el = document) => el.querySelector(sel);
  const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];

  /* ---------- Synced comparison player ---------- */
  const compare = $('#wddq-compare');
  if (compare) {
    const FPS = 20, FRAMES = 128;
    const video = $('#wddq-compare-video', compare);
    const source = $('source', video);
    const playBtn = $('[data-compare-play]', compare);
    const scrub = $('[data-compare-scrub]', compare);
    const readout = $('[data-compare-frame]', compare);
    const scenes = $$('.wddq-scene', compare);
    let scrubbing = false;

    const frameOf = t => Math.max(0, Math.min(FRAMES - 1, Math.floor(t * FPS + 1e-3)));
    const showFrame = k => {
      readout.innerHTML = `frame ${k + 1} <span>/ ${FRAMES}</span>`;
      if (!scrubbing) scrub.value = String(k);
    };
    const syncPlay = () => {
      const paused = video.paused;
      playBtn.textContent = paused ? '▶' : '❚❚';
      playBtn.setAttribute('aria-label', paused ? 'Play' : 'Pause');
    };
    const tick = () => {
      showFrame(frameOf(video.currentTime));
      if (!video.paused) {
        if ('requestVideoFrameCallback' in video) video.requestVideoFrameCallback(tick);
        else requestAnimationFrame(tick);
      }
    };
    video.addEventListener('play', () => { syncPlay(); tick(); });
    video.addEventListener('pause', syncPlay);
    video.addEventListener('seeked', () => showFrame(frameOf(video.currentTime)));

    playBtn.addEventListener('click', () => {
      if (video.paused) { delete video.dataset.studioPaused; video.play().catch(() => {}); }
      else { video.dataset.studioPaused = 'true'; video.pause(); }
    });
    scrub.addEventListener('input', () => {
      scrubbing = true;
      if (!video.paused) { video.dataset.studioPaused = 'true'; video.pause(); }
      const k = Number(scrub.value);
      video.currentTime = (k + 0.5) / FPS;
      readout.innerHTML = `frame ${k + 1} <span>/ ${FRAMES}</span>`;
    });
    scrub.addEventListener('change', () => { scrubbing = false; });

    const setScene = link => {
      const resume = video.dataset.studioPaused !== 'true' && !reduced;
      scenes.forEach(s => s.setAttribute('aria-current', String(s === link)));
      video.setAttribute('aria-label', `${link.dataset.title}: Open Oasis, MineWorld, and WDDQ rollouts from the same start frame and actions`);
      video.poster = `./static/images/compare-${link.dataset.scene}.webp?v=2`;
      source.src = link.getAttribute('href');
      video.load();
      showFrame(0);
      if (resume) video.play().catch(() => {});
    };
    scenes.forEach(link => link.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey) return;
      event.preventDefault();
      setScene(link);
    }));
    syncPlay();
    showFrame(0);
  }

  /* ---------- Bar charts: grow in when scrolled into view ---------- */
  const barLists = $$('.wddq-bars', root);
  if (!reduced && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver(entries => entries.forEach(e => {
      if (!e.isIntersecting) return;
      e.target.classList.replace('is-pending', 'is-in');
      io.unobserve(e.target);
    }), { threshold: 0.4 });
    barLists.forEach(list => { list.classList.add('is-pending'); io.observe(list); });
  }

  /* ---------- BibTeX copy ---------- */
  $$('[data-copy-target]').forEach(button => {
    const code = document.getElementById(button.dataset.copyTarget);
    if (!code) return;
    button.hidden = false;
    button.addEventListener('click', async () => {
      const text = code.textContent;
      try { await navigator.clipboard.writeText(text); }
      catch {
        const range = document.createRange(); range.selectNodeContents(code);
        const sel = getSelection(); sel.removeAllRanges(); sel.addRange(range);
        try { document.execCommand('copy'); } catch { /* selection stays for manual copy */ }
      }
      button.textContent = 'Copied';
      setTimeout(() => { button.textContent = 'Copy'; }, 1800);
    });
  });
})();
