(() => {
  'use strict';

  // Only counts shown in the teaser, RealBench, perturbation and MegaDepth figures.
  // MegaDepth IDs are the archived md_diverse directories in display order.
  const scenes = {
    milan: {
      title: 'Milan Cathedral', counts: [3], split: 46,
      note: document.querySelector('#scene-note').textContent,
    },
    arch: { // 009
      title: 'Arc de Triomphe', counts: [4], split: 48, dataset: 'MegaDepth',
      note: 'Follow the curve of the arch through the missing region. Switch to ground truth to compare the relief on the left pillar.',
    },
    dessert: {
      title: 'Dessert tray', counts: [1, 2, 3], split: 61,
      note: 'Compare the three examples from the paper’s teaser. Look at the shape of the pastries in the lower-right bowl as you switch reference counts.',
    },
    venice: { // 021
      title: 'Venice canal', counts: [4], split: 63, dataset: 'MegaDepth',
      note: 'A long stroke crosses the canal and hides a row of façades. Compare the windows on the right and their reflections in the water.',
    },
    horse: {
      title: 'Horse sculpture', counts: [4], split: 34,
      note: 'The lamp and framed print are visible in the input. Look at how the horse’s silhouette fits beneath the lamp.',
    },
    louvre: { // 005
      title: 'The Louvre', counts: [4], split: 42, dataset: 'MegaDepth',
      note: 'Follow the roofline from the sky to the central pavilion. Compare the carved figures between the windows with the original photo.',
    },
    trevi: { // 026
      title: 'Trevi Fountain', counts: [4], split: 36, dataset: 'MegaDepth',
      note: 'Compare the folds of the drapery on the central statue with the stone carving in the original photograph.',
    },
    mural: { // 007
      title: 'Artwork beneath an arch', counts: [4], split: 57, dataset: 'MegaDepth',
      note: 'Two separate regions are missing. Drag across the figures at the bottom, then compare the gold background on the right.',
    },
    munich: { // 043
      title: 'Munich skyline', counts: [4], split: 67, dataset: 'MegaDepth',
      note: 'The twin towers on the left are visible in the input. The mask covers the spire on the right and the rooftops around it.',
    },
    museum: { // 018
      title: 'British Museum', counts: [4], split: 44, dataset: 'MegaDepth',
      note: 'The mask crosses the columns and reaches into the sculpture above them. Look at how the vertical grooves line up across the gap.',
    },
  };

  const images = 'static/images/';
  const comparison = document.querySelector('#examples .comparison');
  const slider = document.querySelector('#split');
  const mask = document.querySelector('#mask');
  const target = document.querySelector('#target');
  const prediction = document.querySelector('#prediction');
  const completion = document.querySelector('#completion');
  const fill = completion.cloneNode();
  const counts = document.querySelector('#counts');
  const references = document.querySelector('.references');
  let current = 'milan';

  function setupDivider(frame) {
    const range = frame.querySelector('input[type="range"]');
    const left = frame.querySelector('.comparison-left .photo-label');
    const right = frame.querySelector('.comparison-right .photo-label');
    function update() {
      frame.style.setProperty('--split', range.value + '%');
      const width = frame.clientWidth;
      const divider = width * range.valueAsNumber / 100;
      left.style.visibility = divider < left.offsetWidth + 20 ? 'hidden' : '';
      right.style.visibility = width - divider < right.offsetWidth + 20 ? 'hidden' : '';
      range.setAttribute('aria-valuetext', range.value + '% ' + left.textContent + ', ' +
        (100 - range.value) + '% WEAVE');
    }
    range.addEventListener('input', update);
    new ResizeObserver(update).observe(frame);
    range.hidden = false;
    return text => {
      left.textContent = text;
      update();
    };
  }

  const updateSplit = setupDivider(comparison);
  document.querySelector('.comparison-controls').hidden = false;

  function markSelected(group, button) {
    for (const item of group.children) item.setAttribute('aria-pressed', String(item === button));
  }

  function choose(group, onSelect) {
    group.hidden = false;
    group.addEventListener('click', event => {
      const button = event.target.closest('button');
      if (!button) return;
      markSelected(group, button);
      onSelect(button);
    });
  }

  function showPrediction(count) {
    const title = scenes[current].title;
    const file = current + '-weave-' + count + '.webp';
    const versions = {'horse-weave-4.webp': '?v=2', 'dessert-weave-1.webp': '?v=3'};
    prediction.src = images + file + (versions[file] || '');
    prediction.alt = title + ' reconstructed by WEAVE with ' + count + (count === 1 ? ' reference' : ' references');
    renderCompletion(prediction.src);
    [...references.children].forEach((link, index) => {
      link.classList.toggle('unused', index >= count);
      link.querySelector('img').alt = title + ', reference ' + (index + 1) + (index >= count ? ' (unused)' : '');
    });
  }

  function updateLabel() {
    document.querySelector('.mask-key').hidden = mask.hidden;
    const label = mask.hidden ? 'Ground truth' : 'Masked input';
    target.alt = scenes[current].title + ' — ' + label;
    updateSplit(label);
  }

  // Composite the raw MegaDepth runs at native resolution before scaling.
  // Only the prediction supplies pixels inside the white part of the mask.
  async function renderCompletion(src) {
    completion.hidden = true;
    if (scenes[current].dataset !== 'MegaDepth') return;
    try {
      await Promise.all([mask.decode(), target.decode(), prediction.decode()]);
    } catch {
      return; // A different scene may have started loading.
    }
    if (prediction.src !== src) return;
    // Use canvas blend modes so opening the page locally needs no pixel readback.
    // The two terms (prediction × mask and target × inverse mask) never overlap.
    const hole = fill.getContext('2d');
    hole.globalCompositeOperation = 'copy';
    hole.drawImage(mask, 0, 0);
    hole.globalCompositeOperation = 'multiply';
    hole.drawImage(prediction, 0, 0);

    const ctx = completion.getContext('2d');
    ctx.globalCompositeOperation = 'copy';
    ctx.fillStyle = 'white';
    ctx.fillRect(0, 0, completion.width, completion.height);
    ctx.globalCompositeOperation = 'difference';
    ctx.drawImage(mask, 0, 0);
    ctx.globalCompositeOperation = 'multiply';
    ctx.drawImage(target, 0, 0);
    ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(fill, 0, 0);
    completion.hidden = false;
  }

  function loadScene(name) {
    current = name;
    const scene = scenes[name];
    const total = scene.counts[scene.counts.length - 1];
    document.querySelector('#dataset').textContent = scene.dataset || 'RealBench';
    document.querySelector('#scene-title').textContent = scene.title;
    document.querySelector('#scene-note').textContent = scene.note;
    slider.value = scene.split;
    target.src = images + name + '-target.webp';
    mask.src = images + name + '-mask.webp';
    updateLabel();

    counts.hidden = scene.counts.length === 1;
    counts.replaceChildren(...scene.counts.map(count => {
      const button = document.createElement('button');
      button.textContent = count;
      button.setAttribute('aria-label', count + (count === 1 ? ' reference' : ' references'));
      button.setAttribute('aria-pressed', String(count === total));
      return button;
    }));
    references.replaceChildren(...Array.from({length: total}, (_, i) => {
      const link = document.createElement('a');
      link.href = images + name + '-ref-' + (i + 1) + '.webp';
      const photo = new Image();
      photo.src = link.href;
      link.append(photo);
      return link;
    }));
    showPrediction(total);
  }

  choose(counts, button => showPrediction(Number(button.textContent)));
  choose(document.querySelector('.scene-picker'), button => loadScene(button.dataset.scene));
  choose(document.querySelector('#examples .compare-mode'), button => {
    mask.hidden = button.dataset.mode === 'truth';
    updateLabel();
  });
  loadScene(current);

  const crops = document.querySelector('.crop-picker');
  const fullPhoto = document.querySelector('.inscription-photo');
  const playback = document.querySelector('#playback');
  const steps = [...crops.querySelectorAll('button:not([data-photo="gt"])')];
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let playing = !reducedMotion.matches;
  let inView = false;
  let timer;
  let step = -1;

  // Stack the lazy-loaded views so the full image and its crop fade together.
  const template = fullPhoto.querySelector('a');
  const slides = new Map();
  for (const button of crops.children) {
    const slide = template.cloneNode(true);
    const photo = slide.querySelector('img');
    slide.href = photo.src = images + 'inscription/' + button.dataset.photo + '.webp';
    photo.alt = 'Reichstag façade · ' + button.textContent;
    slide.querySelector('.inscription-detail').src = button.querySelector('img').src;
    slide.inert = true;
    slides.set(button, slide);
  }
  template.replaceWith(...slides.values());
  let activeSlide;

  function showInscription(button) {
    step = steps.indexOf(button);
    const truth = button.dataset.photo === 'gt';
    const slide = slides.get(button);
    if (activeSlide === slide) return;
    if (activeSlide) {
      activeSlide.inert = true;
      if (!reducedMotion.matches) {
        activeSlide.animate([{opacity: 1, zIndex: 1}, {opacity: 0, zIndex: 1}],
          {duration: 700, easing: 'ease-in-out'});
      }
    }
    slide.getAnimations().forEach(animation => animation.cancel());
    slide.inert = false;
    activeSlide = slide;
    fullPhoto.querySelector('figcaption').textContent = (truth ? '' : 'WEAVE · ') + button.textContent;
    document.querySelector('#detail-psnr').textContent = truth ? '—' : button.dataset.detailPsnr + ' dB';
    document.querySelector('#mask-psnr').textContent = truth ? '—' : button.dataset.maskPsnr + ' dB';
    document.querySelectorAll('.inscription-inputs figure').forEach((figure, i) => {
      figure.classList.toggle('unused', i > step + 1);
    });
  }

  function advanceInscription() {
    const next = steps[(step + 1) % steps.length];
    markSelected(crops, next);
    showInscription(next);
  }

  function updatePlayback() {
    clearInterval(timer);
    playback.textContent = playing ? 'Pause' : 'Play';
    if (playing && inView && !document.hidden) {
      timer = setInterval(advanceInscription, 4200);
    }
  }
  playback.addEventListener('click', () => {
    playing = !playing;
    if (playing && step < 0) advanceInscription();
    if (playing && !inView) fullPhoto.scrollIntoView({block: 'center'});
    updatePlayback();
  });
  choose(crops, button => {
    playing = false;
    updatePlayback();
    showInscription(button);
  });
  document.querySelector('#crop-hint').hidden = false;
  advanceInscription();
  document.addEventListener('visibilitychange', updatePlayback);
  new IntersectionObserver(([entry]) => {
    inView = entry.intersectionRatio >= .5;
    updatePlayback();
  }, {threshold: .5}).observe(fullPhoto);

  const views = document.querySelector('.warp-picker');
  choose(views, button => {
    const view = [...views.children].indexOf(button) + 1;
    const raw = document.querySelector('#raw');
    const warp = document.querySelector('#warp');
    raw.src = images + 'horse-ref-' + view + '.webp';
    raw.alt = 'Horse sculpture, view ' + view;
    warp.src = images + 'horse-warp-' + view + '.webp';
    warp.alt = 'Pixels from view ' + view + ' projected into the target view';
  });

  document.querySelectorAll('.generalization-demo').forEach(demo => {
    const update = setupDivider(demo.querySelector('.comparison'));
    const [input, truth] = demo.querySelectorAll('.comparison-left img');
    choose(demo.querySelector('.compare-mode'), button => {
      input.hidden = button.dataset.mode === 'truth';
      truth.hidden = !input.hidden;
      update(button.textContent);
    });
  });

  const tables = document.querySelectorAll('#results .studio-table-scroll');
  function showBenchmark(button) {
    for (const table of tables) table.hidden = table.id !== button.getAttribute('aria-controls');
  }
  const benchmarks = document.querySelector('.benchmark-picker');
  choose(benchmarks, showBenchmark);
  showBenchmark(benchmarks.firstElementChild);

  const dialog = document.querySelector('.studio-lightbox');
  document.addEventListener('click', event => {
    const link = event.target.closest('main a[href*=".webp"], .generalization-grid a, .masked-photo');
    if (!link || !dialog.showModal || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (link.closest('#inscription')) {
      playing = false;
      updatePlayback();
    }
    const frame = dialog.querySelector('.lightbox-photo');
    const image = link.querySelector('img').cloneNode();
    image.loading = 'eager';
    frame.replaceChildren(image);
    const overlay = link.querySelector('.query-mask');
    if (overlay) frame.append(overlay.cloneNode());
    dialog.querySelector('#photo-title').textContent = image.alt;
    dialog.showModal();
  });
  dialog.addEventListener('click', event => {
    if (event.target === dialog) dialog.close();
  });
})();
