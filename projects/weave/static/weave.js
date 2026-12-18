(() => {
  'use strict';

  // Only counts shown in the teaser, RealBench, perturbation and MegaDepth figures.
  // MegaDepth IDs are the archived md_diverse directories in display order.
  const scenes = {
    milan: {
      title: 'Milan Cathedral', count: 3, split: 46,
      note: document.querySelector('#scene-note').textContent,
    },
    arch: { // 009
      title: 'Arc de Triomphe', count: 4, split: 48, dataset: 'MegaDepth',
      note: 'Follow the curve of the arch through the missing region. Look for the carved relief on the left pillar.',
    },
    petra: {
      title: 'The Treasury at Petra', count: 4, split: 45,
      note: 'The mask hides the upper half of the façade. Follow the columns up to the round pavilion between the two triangular pediments.',
    },
    venice: { // 021
      title: 'Venice canal', count: 4, split: 63, dataset: 'MegaDepth',
      note: 'A long stroke crosses the canal and hides a row of façades. Compare the windows on the right and their reflections in the water.',
    },
    horse: {
      title: 'Horse sculpture', count: 4, split: 34,
      note: 'The lamp and framed print are visible in the input. Look at how the horse’s silhouette fits beneath the lamp.',
    },
    louvre: { // 005
      title: 'The Louvre', count: 4, split: 42, dataset: 'MegaDepth',
      note: 'Follow the roofline from the sky to the central pavilion. Look for the carved figures between the windows.',
    },
    trevi: { // 026
      title: 'Trevi Fountain', count: 4, split: 36, dataset: 'MegaDepth',
      note: 'Look at the folds of the drapery on the central statue and the shadows between them.',
    },
    mural: { // 007
      title: 'Artwork beneath an arch', count: 4, split: 57, dataset: 'MegaDepth',
      note: 'Two separate regions are missing. Drag across the figures at the bottom, then compare the gold background on the right.',
    },
    munich: { // 043
      title: 'Munich skyline', count: 4, split: 67, dataset: 'MegaDepth',
      note: 'The twin towers on the left are visible in the input. The mask covers the spire on the right and the rooftops around it.',
    },
    skyline: { // RealBench 18
      title: 'Manhattan skyline', count: 3, split: 32,
      note: 'The three views look past a rooftop railing. Follow the rows of windows on the stone tower and the dark glass building beside it.',
    },
  };

  const images = 'static/images/';
  const comparison = document.querySelector('#examples .comparison');
  const slider = document.querySelector('#split');
  const mask = document.querySelector('#mask');
  const maskedInput = document.querySelector('#masked-input');
  const prediction = document.querySelector('#prediction');
  const completion = document.querySelector('#completion');
  const references = document.querySelector('.references');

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

  // Use the same input pixels on both sides of every preview divider.
  async function renderCompletion(src) {
    completion.hidden = true;
    try {
      await Promise.all([mask.decode(), maskedInput.decode(), prediction.decode()]);
    } catch {
      return; // A different scene may have started loading.
    }
    if (prediction.src !== src) return;
    // The input is black inside the mask, so the two layers have disjoint support.
    const ctx = completion.getContext('2d');
    ctx.globalCompositeOperation = 'copy';
    ctx.drawImage(mask, 0, 0);
    ctx.globalCompositeOperation = 'multiply';
    ctx.drawImage(prediction, 0, 0);
    ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(maskedInput, 0, 0);
    completion.hidden = false;
  }

  function loadScene(name) {
    const scene = scenes[name];
    const total = scene.count;
    document.querySelector('#dataset').textContent = scene.dataset || 'RealBench';
    document.querySelector('#scene-title').textContent = scene.title;
    document.querySelector('#scene-note').textContent = scene.note;
    slider.value = scene.split;
    maskedInput.src = images + name + '-input.webp';
    maskedInput.alt = scene.title + ' — masked input';
    mask.src = images + name + '-mask.webp';
    updateSplit('Masked input');

    prediction.src = images + name + '-weave-' + total + '.webp' + (name === 'horse' ? '?v=2' : '');
    prediction.alt = scene.title + ' reconstructed by WEAVE with ' + total + ' references';
    renderCompletion(prediction.src);
    references.replaceChildren(...Array.from({length: total}, (_, i) => {
      const link = document.createElement('a');
      link.href = images + name + '-ref-' + (i + 1) + '.webp';
      const photo = new Image();
      photo.src = link.href;
      photo.alt = scene.title + ', reference ' + (i + 1);
      link.append(photo);
      return link;
    }));
  }

  choose(document.querySelector('.scene-picker'), button => loadScene(button.dataset.scene));
  loadScene('milan');

  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  // Fade the outgoing frame over the new one so the background never flashes through.
  function crossfade(previous, next) {
    if (previous === next) return;
    next.getAnimations().forEach(animation => animation.cancel());
    next.inert = false;
    if (!previous) return;
    previous.inert = true;
    if (!reducedMotion.matches) {
      previous.animate([{opacity: 1, zIndex: 1}, {opacity: 0, zIndex: 1}],
        {duration: 400, easing: 'ease-in-out'});
    }
  }

  // Only cycle through predictions. Ground truth is available for manual inspection.
  function setupCycle(picker, playback, viewport, show) {
    const steps = [...picker.querySelectorAll('button:enabled:not([data-photo="gt"])')];
    let playing = !reducedMotion.matches;
    let inView = false;
    let timer;
    let index = 0;

    function select(button) {
      index = steps.indexOf(button);
      markSelected(picker, button);
      show(button, index);
    }
    function advance() {
      select(steps[(index + 1) % steps.length]);
    }
    function update() {
      clearInterval(timer);
      playback.title = playing ? 'Pause' : 'Play';
      playback.setAttribute('aria-label', playback.title);
      if (playing && inView && !document.hidden) {
        timer = setInterval(advance, 2000);
      }
    }
    function pause() {
      playing = false;
      update();
    }
    playback.addEventListener('click', () => {
      playing = !playing;
      if (playing && index < 0) advance();
      if (playing && !inView) viewport.scrollIntoView({block: 'center'});
      update();
    });
    choose(picker, button => {
      pause();
      select(button);
    });
    select(steps[0]);
    update();
    document.addEventListener('visibilitychange', update);
    new IntersectionObserver(([entry]) => {
      inView = entry.intersectionRatio >= .5;
      update();
    }, {threshold: .5}).observe(viewport);
    return pause;
  }

  const detailPicker = document.querySelector('.detail-picker');
  function selectDetail(button) {
    for (const option of detailPicker.children) {
      document.getElementById(option.getAttribute('aria-controls')).hidden = option !== button;
    }
  }
  choose(detailPicker, selectDetail);
  selectDetail(detailPicker.firstElementChild);

  document.querySelectorAll('.inscription-grid').forEach(grid => {
    const crops = grid.querySelector('.crop-picker');
    const fullPhoto = grid.querySelector('.inscription-photo');
    const template = fullPhoto.querySelector('a');
    const slides = new Map();
    for (const button of crops.children) {
      const slide = template.cloneNode(true);
      const photo = slide.querySelector('img');
      const zoom = slide.querySelector('.inscription-detail');
      const preview = button.querySelector('img');
      // Dessert uses a CSS crop of the full frame. The inscription has separate close-ups.
      slide.href = photo.src = zoom
        ? images + grid.dataset.prefix + button.dataset.photo + '.webp?v=2'
        : preview.src;
      photo.alt = grid.dataset.title + ' · ' + button.textContent.trim();
      if (zoom) zoom.src = preview.src;
      slide.inert = true;
      slide.classList.toggle('ground-truth', button.dataset.photo === 'gt');
      slides.set(button, slide);
    }
    template.replaceWith(...slides.values());
    let activeSlide;
    function showDetail(button, index) {
      const slide = slides.get(button);
      crossfade(activeSlide, slide);
      activeSlide = slide;
      const truth = button.dataset.photo === 'gt';
      fullPhoto.querySelector('figcaption').textContent = truth ? 'Ground truth' : 'WEAVE · ' + button.textContent.trim();
      fullPhoto.querySelector('.inscription-scores').hidden = truth;
      fullPhoto.querySelector('.full-psnr').textContent = truth ? '—' : button.dataset.fullPsnr + ' dB';
      fullPhoto.querySelector('.mask-psnr').textContent = truth ? '—' : button.dataset.maskPsnr + ' dB';
      grid.querySelectorAll('.inscription-inputs figure').forEach((figure, i) => {
        figure.classList.toggle('unused', i > index + 1);
      });
    }
    grid.querySelector('.crop-hint').hidden = false;
    const pause = setupCycle(crops, grid.querySelector('.playback'), fullPhoto, showDetail);
    grid.addEventListener('click', event => {
      if (event.target.closest('a, .masked-photo')) pause();
    });
  });

  async function setupWarps() {
    const views = document.querySelector('.warp-picker');
    const playback = document.querySelector('#warp-playback');
    const grid = document.querySelector('.warp-grid');
    const stacks = [...grid.querySelectorAll('.warp-stack')];
    const buttons = [...views.children];
    buttons.forEach(button => button.disabled = true);
    document.querySelector('.warp-controls').hidden = false;

    // Decode both images for every view before starting the timer. Skip incomplete pairs.
    const pairs = buttons.map((_, index) => stacks.map(stack => stack.children[index]));
    const ready = await Promise.allSettled(pairs.map(pair => Promise.all(pair.map(img => img.decode()))));
    buttons.forEach((button, i) => button.disabled = ready[i].status === 'rejected');
    const available = buttons.filter(button => !button.disabled);
    function showView(button) {
      const pair = pairs[buttons.indexOf(button)];
      stacks.forEach((stack, i) => crossfade(stack.querySelector('img:not([inert])'), pair[i]));
    }
    if (available.length < 2) {
      document.querySelector('.warp-controls').hidden = true;
      if (available.length) showView(available[0]);
      return;
    }
    playback.disabled = false;
    setupCycle(views, playback, grid, showView);
  }
  setupWarps();

  document.querySelectorAll('.generalization-demo').forEach(demo => {
    const update = setupDivider(demo.querySelector('.comparison'));
    const options = demo.querySelector('.compare-mode');
    const photos = demo.querySelectorAll('.comparison-left img');
    choose(options, button => {
      photos.forEach((photo, i) => photo.hidden = options.children[i] !== button);
      update(button.textContent);
    });
  });

  document.querySelectorAll('.benchmark-picker').forEach(picker => {
    const panels = [...picker.children].map(button => document.getElementById(button.getAttribute('aria-controls')));
    function showBenchmark(button) {
      for (const panel of panels) panel.hidden = panel.id !== button.getAttribute('aria-controls');
    }
    choose(picker, showBenchmark);
    showBenchmark(picker.querySelector('[aria-pressed=true]'));
  });

  // Reuse the full-size photos for the divider and all three detail views.
  document.querySelectorAll('.comparison-tip').forEach(tip => tip.hidden = false);
  document.querySelectorAll('.result-view').forEach(view => {
    const [baseline, weave, truth] = [...view.querySelectorAll('.result-details img')].map(photo => photo.cloneNode());
    view.prepend(document.querySelector('#result-controls').content.cloneNode(true));
    const frame = view.querySelector('.comparison');
    const modes = view.querySelector('.result-mode');
    const overlay = new Image(512, 512);
    overlay.alt = '';
    overlay.className = 'query-mask';
    overlay.src = view.dataset.mask;
    frame.prepend(weave);
    frame.querySelector('.comparison-left').prepend(truth, overlay, baseline);
    frame.querySelector('input').value = view.dataset.split || 50;
    const setLabel = setupDivider(frame);
    modes.firstElementChild.textContent = view.querySelector('.result-details a').textContent.trim();
    function setMode(button) {
      baseline.hidden = button.dataset.view !== 'baseline';
      truth.hidden = !baseline.hidden;
      overlay.hidden = button.dataset.view !== 'masked';
      truth.alt = view.getAttribute('aria-label') + ' · ' + button.textContent;
      setLabel(button.textContent);
    }
    choose(modes, setMode);
    setMode(modes.firstElementChild);
    setupZoom(view, frame);
  });

  function setupZoom(view, frame) {
    const box = frame.querySelector('.zoom-box');
    const picker = view.querySelector('.zoom-picker');
    const initial = picker.querySelector('[aria-pressed=true]');
    let x, y, zoom;
    // The box and every crop use coordinates relative to the uncropped image.
    function move(cx, cy) {
      const half = 0.5 / zoom;
      x = Math.max(half, Math.min(1 - half, cx));
      y = Math.max(half, Math.min(1 - half, cy));
      view.style.setProperty('--crop-x', (x - half) * 100 + '%');
      view.style.setProperty('--crop-y', (y - half) * 100 + '%');
    }
    function magnify(button) {
      zoom = Number(button.value);
      view.style.setProperty('--zoom', zoom);
      move(x, y);
    }
    function reset() {
      x = view.dataset.x / 100;
      y = view.dataset.y / 100;
      markSelected(picker, initial);
      magnify(initial);
    }
    choose(picker, magnify);
    view.querySelector('.reset-zoom').addEventListener('click', reset);
    reset();

    // Wait for a click outside the box so scrolling on touchscreens won't move it.
    frame.addEventListener('click', event => {
      if (event.target !== frame) return;
      const rect = frame.getBoundingClientRect();
      move((event.clientX - rect.left) / rect.width, (event.clientY - rect.top) / rect.height);
    });
    let offsetX, offsetY;
    box.addEventListener('pointerdown', event => {
      if (!event.isPrimary || event.button !== 0) return;
      const rect = frame.getBoundingClientRect();
      offsetX = (event.clientX - rect.left) / rect.width - x;
      offsetY = (event.clientY - rect.top) / rect.height - y;
      box.setPointerCapture(event.pointerId);
    });
    box.addEventListener('pointermove', event => {
      if (!box.hasPointerCapture(event.pointerId)) return;
      const rect = frame.getBoundingClientRect();
      move((event.clientX - rect.left) / rect.width - offsetX,
        (event.clientY - rect.top) / rect.height - offsetY);
    });
    box.addEventListener('keydown', event => {
      const step = event.shiftKey ? 0.1 : 0.02;
      switch (event.key) {
        case 'ArrowLeft': move(x - step, y); break;
        case 'ArrowRight': move(x + step, y); break;
        case 'ArrowUp': move(x, y - step); break;
        case 'ArrowDown': move(x, y + step); break;
        case 'Home': reset(); break;
        default: return;
      }
      event.preventDefault();
    });
  }

  // RealBench architecture ablation (tables/4_ablations.tex).
  // Bit flags: raw references = 1, Q-Warp = 2, R-Warps = 4.
  // Columns: masked PSNR, masked SSIM, masked LPIPS, DreamSim.
  const measurements = {
    dit: {
      1: [15.99, 0.497, 0.250, 0.035],
      2: [16.08, 0.469, 0.264, 0.048],
      3: [17.02, 0.511, 0.197, 0.030],
      4: [17.71, 0.560, 0.189, 0.032],
      5: [18.18, 0.575, 0.171, 0.027],
      6: [17.93, 0.562, 0.186, 0.032],
      7: [18.35, 0.576, 0.166, 0.027],
    },
    unet: {
      1: [12.90, 0.338, 0.456, 0.097],
      2: [13.11, 0.371, 0.449, 0.145],
      3: [14.07, 0.378, 0.411, 0.091],
      4: [14.78, 0.422, 0.354, 0.079],
      5: [14.75, 0.425, 0.353, 0.075],
      6: [15.45, 0.437, 0.355, 0.082],
      7: [15.58, 0.450, 0.342, 0.077],
    },
  };
  // Keep the axis bounds fixed across all seven input sets for each backbone.
  const scales = {
    dit: [[15.5, 18.5], [0.45, 0.60], [0.15, 0.28], [0.025, 0.050]],
    unet: [[12.5, 16], [0.32, 0.46], [0.32, 0.48], [0.07, 0.15]],
  };
  const inputs = [...document.querySelectorAll('.ablation-inputs button')];
  const bars = document.querySelectorAll('#ablation-bars > div');
  const backbone = document.querySelector('.backbone-picker');
  const summary = document.querySelector('#ablation-summary');

  function renderAblation() {
    const selected = inputs.reduce((key, input) => input.ariaPressed === 'true' ? key | input.value : key, 0);
    const model = backbone.querySelector('[aria-pressed=true]').dataset.backbone;
    const scores = measurements[model];
    const values = scores[selected];
    const baseline = scores[1];
    bars.forEach((bar, index) => {
      const format = n => n.toFixed(index === 0 ? 2 : 3) + (index === 0 ? ' dB' : '');
      const change = bar.querySelector('small');
      const [min, max] = scales[model][index];
      const height = score => (score - min) / (max - min) * 100 + '%';
      bar.dataset.min = min;
      bar.dataset.max = max;
      bar.style.setProperty('--height', values ? height(values[index]) : '0%');
      bar.style.setProperty('--baseline', height(baseline[index]));
      bar.querySelector('strong').textContent = values ? format(values[index]) : '—';
      if (!values) {
        change.textContent = '';
        return;
      }
      const diff = values[index] - baseline[index];
      const better = index < 2 ? diff > 0 : diff < 0;
      change.dataset.direction = diff === 0 ? 'same' : better ? 'better' : 'worse';
      change.textContent = diff === 0 ? 'No change' : (diff > 0 ? '+' : '−') + format(Math.abs(diff));
    });
    summary.textContent = values ? '' : 'We did not evaluate WEAVE without any inputs. Select at least one input to see scores.';
  }
  choose(backbone, renderAblation);
  inputs.forEach(input => input.addEventListener('click', () => {
    input.ariaPressed = String(input.ariaPressed !== 'true');
    renderAblation();
  }));
  renderAblation();
  document.querySelector('.ablation-chart').hidden = false;

  const dialog = document.querySelector('.studio-lightbox');
  document.addEventListener('click', event => {
    const link = event.target.closest('main a[href*=".webp"], main a[href$=".jpg"], .masked-photo');
    if (!link || !dialog.showModal || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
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
