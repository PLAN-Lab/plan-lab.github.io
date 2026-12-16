(() => {
  'use strict';

  // Counts are the saved runs for each scene, in reference order.
  const scenes = {
    milan: {
      title: 'Milan Cathedral', counts: [3], split: 46,
      note: document.querySelector('#scene-note').textContent,
    },
    cat: {
      title: 'Cat on a sofa', counts: [4], split: 43,
      note: 'Most of the photograph is missing. Compare the tabby’s face and the folds of the blanket with the original photograph.',
    },
    dessert: {
      title: 'Dessert tray', counts: [1, 2, 3], split: 61,
      note: 'Try one, two, then three reference photos. Watch how the pastries in the lower-right bowl change shape as more of the tray comes into view.',
    },
    petra: {
      title: 'The Treasury at Petra', counts: [1, 4], split: 46,
      note: 'The entire upper façade is missing. Switch between one and four reference photos to compare the columns and the central pavilion.',
    },
    horse: {
      title: 'Horse sculpture', counts: [1, 4], split: 34,
      note: 'The lamp and the framed print are visible in the input. Compare how one and four reference photos guide the reconstruction of the horse beneath the lamp.',
    },
    mosaic: {
      title: 'Mosaic lizard', counts: [1, 2, 3, 4], split: 44, dataset: 'MegaDepth',
      note: 'A brushstroke crosses the blue and yellow tiles. Follow the grout lines across the mask, then compare individual tile shapes with the original.',
    },
    feeder: {
      title: 'Cat feeder', counts: [3], split: 38,
      note: 'The mask follows the outline of the feeder and its bowls. Look for the curved metal rims and the shadows they cast on the floor.',
    },
    spires: {
      title: 'Cathedral tracery', counts: [1, 2, 3, 4], split: 47, dataset: 'MegaDepth',
      note: 'Several thin strokes cross the stonework and the sky. Drag across the central window to see how WEAVE connects the carved patterns on either side.',
    },
    board: {
      title: 'Tabletop game', counts: [2], split: 51,
      note: 'The whole circular board is missing. Compare the colors and grouping of the pieces with the original photograph.',
    },
    market: {
      title: 'Market signs', counts: [1, 2, 3, 4], split: 49, dataset: 'MegaDepth',
      note: 'The mask crosses two signs at different heights. Compare how the lettering changes as the model gets more views of the market.',
    },
  };

  const images = 'static/images/';
  const comparison = document.querySelector('.comparison');
  const slider = document.querySelector('#split');
  const mask = document.querySelector('#mask');
  const target = document.querySelector('#target');
  const prediction = document.querySelector('#prediction');
  const completion = document.querySelector('#completion');
  const fill = completion.cloneNode();
  const label = document.querySelector('#left-label');
  const resultLabel = document.querySelector('.comparison-right .photo-label');
  const counts = document.querySelector('#counts');
  const references = document.querySelector('.references');
  let current = 'milan';

  function updateSplit() {
    comparison.style.setProperty('--split', slider.value + '%');
    const width = comparison.clientWidth;
    const divider = width * slider.valueAsNumber / 100;
    label.style.visibility = divider < label.offsetWidth + 20 ? 'hidden' : '';
    resultLabel.style.visibility = width - divider < resultLabel.offsetWidth + 20 ? 'hidden' : '';
    slider.setAttribute('aria-valuetext', slider.value + '% ' + label.textContent + ', ' +
      (100 - slider.value) + '% WEAVE');
  }
  slider.addEventListener('input', updateSplit);
  new ResizeObserver(updateSplit).observe(comparison);
  slider.hidden = false;
  document.querySelector('.comparison-controls').hidden = false;

  function choose(group, onSelect) {
    group.hidden = false;
    group.addEventListener('click', event => {
      const button = event.target.closest('button');
      if (!button) return;
      for (const item of group.children) item.setAttribute('aria-pressed', String(item === button));
      onSelect(button);
    });
  }

  function showPrediction(count) {
    const title = scenes[current].title;
    prediction.src = images + current + '-weave-' + count + '.webp' + (current === 'horse' ? '?v=2' : '');
    prediction.alt = title + ' reconstructed by WEAVE with ' + count + (count === 1 ? ' reference' : ' references');
    renderCompletion(prediction.src);
    [...references.children].forEach((link, index) => {
      link.classList.toggle('unused', index >= count);
      link.querySelector('img').alt = title + ', reference ' + (index + 1) + (index >= count ? ' (unused)' : '');
    });
  }

  function updateLabel() {
    label.textContent = mask.hidden ? 'Ground truth' : 'Masked input';
    target.alt = scenes[current].title + ' — ' + label.textContent;
    updateSplit();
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
  choose(document.querySelector('.compare-mode'), button => {
    mask.hidden = button.dataset.mode === 'truth';
    updateLabel();
  });
  loadScene(current);

  const crops = document.querySelector('.crop-picker');
  const fullPhoto = document.querySelector('.inscription-photo');
  document.querySelector('#crop-hint').hidden = false;
  choose(crops, button => {
    const truth = button.dataset.photo === 'gt';
    const caption = (truth ? '' : 'WEAVE · ') + button.textContent;
    const photo = fullPhoto.querySelector('img');
    photo.src = images + 'inscription/' + button.dataset.photo + '.webp';
    photo.alt = 'Reichstag façade · ' + caption;
    fullPhoto.querySelector('figcaption').textContent = caption;
    const count = [...crops.children].indexOf(button) + 1;
    document.querySelectorAll('.inscription-inputs figure').forEach((figure, i) => {
      figure.classList.toggle('unused', i > 0 && (truth || i > count));
    });
  });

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

  const geometryNote = document.querySelector('#geometry-note');
  const geometryNotes = {
    natural: geometryNote.textContent,
    perturbed: 'Here the researchers deliberately perturbed camera pose and depth for the Q-Warp alone. Without R-Warps, the paintings overlap on the left and the rightmost frame is too wide. The full model separates the frames and recovers more of the wall.',
  };
  choose(document.querySelector('.geometry-picker'), button => {
    const example = button.dataset.case;
    document.querySelectorAll('.geometry-grid a').forEach(link => {
      const image = link.querySelector('img');
      const url = link.getAttribute('href').replace(/(natural|perturbed)-/, example + '-');
      link.href = image.src = url;
      image.alt = button.textContent + ' · ' + link.nextElementSibling.textContent;
    });
    geometryNote.textContent = geometryNotes[example];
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
    const link = event.target.closest('main a[href$=".webp"]');
    if (!link || !dialog.showModal || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const image = dialog.querySelector('img');
    image.src = link.href;
    image.alt = link.querySelector('img').alt;
    dialog.querySelector('#photo-title').textContent = image.alt;
    dialog.showModal();
  });
  dialog.addEventListener('click', event => {
    if (event.target === dialog) dialog.close();
  });
})();
