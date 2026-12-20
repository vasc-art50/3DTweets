export {};

let activeGallery: HTMLElement | null = null;
let articleImages: HTMLImageElement[] = [];
let opener: HTMLElement | null = null;

const showSlide = (gallery: HTMLElement, index: number, scrollThumbnail = true) => {
  const thumbnails = Array.from(gallery.querySelectorAll<HTMLButtonElement>('[data-gallery-thumb]'));
  if (thumbnails.length < 2) return;

  const activeIndex = ((index % thumbnails.length) + thumbnails.length) % thumbnails.length;
  const thumbnail = thumbnails[activeIndex];
  const image = gallery.querySelector<HTMLImageElement>('[data-gallery-image]');
  const background = gallery.querySelector<HTMLImageElement>('.hero-stage__background');
  if (!image || !background || !thumbnail.dataset.fullSrc) return;

  image.src = thumbnail.dataset.fullSrc;
  image.width = Number(thumbnail.dataset.fullWidth);
  image.height = Number(thumbnail.dataset.fullHeight);
  image.alt = thumbnail.dataset.fullAlt ?? '';
  background.src = thumbnail.dataset.fullSrc;
  background.width = image.width;
  background.height = image.height;
  gallery.dataset.activeIndex = String(activeIndex);
  thumbnails.forEach((item, itemIndex) => {
    item.setAttribute('aria-pressed', String(itemIndex === activeIndex));
  });
  if (scrollThumbnail) {
    thumbnail.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
  }
};

const showLightboxSlide = (dialog: HTMLDialogElement, index: number) => {
  const image = dialog.querySelector<HTMLImageElement>('[data-lightbox-image]');
  const counter = dialog.querySelector<HTMLElement>('[data-lightbox-counter]');
  if (!image || !counter) return;

  if (articleImages.length) {
    const activeIndex = ((index % articleImages.length) + articleImages.length) % articleImages.length;
    const source = articleImages[activeIndex];
    const caption = dialog.querySelector<HTMLElement>('[data-lightbox-caption]');
    if (!caption) return;
    image.src = source.currentSrc || source.src;
    image.alt = source.alt;
    image.removeAttribute('width');
    image.removeAttribute('height');
    caption.textContent = source.closest('figure')?.querySelector('figcaption')?.textContent?.trim()
      || source.title.trim() || source.alt.trim();
    caption.hidden = !caption.textContent;
    dialog.dataset.lightboxIndex = String(activeIndex);
    counter.textContent = `${activeIndex + 1} / ${articleImages.length}`;
    return;
  }

  if (!activeGallery) return;
  const thumbnails = Array.from(activeGallery.querySelectorAll<HTMLButtonElement>('[data-gallery-thumb]'));
  if (thumbnails.length === 0) {
    const source = activeGallery.querySelector<HTMLImageElement>('[data-gallery-image]');
    if (!source) return;
    image.src = source.currentSrc || source.src;
    image.alt = source.alt;
    image.width = Number(source.getAttribute('width'));
    image.height = Number(source.getAttribute('height'));
    return;
  }

  const activeIndex = ((index % thumbnails.length) + thumbnails.length) % thumbnails.length;
  const thumbnail = thumbnails[activeIndex];
  if (!thumbnail.dataset.fullSrc) return;
  image.src = thumbnail.dataset.fullSrc;
  image.alt = thumbnail.dataset.fullAlt ?? '';
  image.width = Number(thumbnail.dataset.fullWidth);
  image.height = Number(thumbnail.dataset.fullHeight);
  dialog.dataset.lightboxIndex = String(activeIndex);
  counter.textContent = `${activeIndex + 1} / ${thumbnails.length}`;
  if (activeGallery.dataset.activeIndex !== String(activeIndex)) {
    showSlide(activeGallery, activeIndex, false);
  }
};

const openLightbox = (trigger: HTMLImageElement) => {
  const dialog = document.querySelector<HTMLDialogElement>('[data-lightbox-dialog]');
  const image = dialog?.querySelector<HTMLImageElement>('[data-lightbox-image]');
  const caption = dialog?.querySelector<HTMLElement>('[data-lightbox-caption]');
  if (!dialog || !image || !caption || dialog.open) return;

  const article = trigger.hasAttribute('data-lightbox-article');
  activeGallery = article ? null : trigger.closest<HTMLElement>('[data-model-gallery]');
  if (!article && !activeGallery) return;
  const group = article ? trigger.closest<HTMLElement>('.aw-markdown-figure-group') : null;
  articleImages = article
    ? group ? Array.from(group.querySelectorAll<HTMLImageElement>(':scope > .aw-markdown-figure > [data-lightbox-article]')) : [trigger]
    : [];
  dialog.toggleAttribute('data-lightbox-article-mode', article);
  dialog.toggleAttribute('data-lightbox-single-mode', article && articleImages.length === 1);

  const thumbnails = activeGallery?.querySelectorAll<HTMLButtonElement>('[data-gallery-thumb]');
  const hasNavigation = article ? articleImages.length > 1 : (thumbnails?.length ?? 0) > 1;
  dialog.querySelectorAll<HTMLElement>('[data-lightbox-prev], [data-lightbox-next], [data-lightbox-counter]')
    .forEach((control) => { control.hidden = !hasNavigation; });

  if (article) {
    showLightboxSlide(dialog, Math.max(0, articleImages.indexOf(trigger)));
  } else {
    caption.textContent = '';
    caption.hidden = true;
    const activeIndex = Math.max(0, Array.from(thumbnails ?? []).findIndex(
      (item) => item.getAttribute('aria-pressed') === 'true',
    ));
    showLightboxSlide(dialog, activeIndex);
  }

  opener = trigger;
  dialog.showModal();
  document.body.classList.add('aw-lightbox-open');
};

document.addEventListener('astro:page-load', () => {
  const dialog = document.querySelector<HTMLElement>('[data-lightbox-dialog]');
  const label = dialog?.dataset.lightboxOpenLabel;
  if (!label) return;
  document.querySelectorAll<HTMLImageElement>('[data-lightbox-article]').forEach((image) => {
    const description = image.alt.trim()
      || image.closest('figure')?.querySelector('figcaption')?.textContent?.trim();
    image.setAttribute('aria-label', description ? `${description} — ${label}` : label);
  });
});

document.addEventListener('click', (event) => {
  if (!(event.target instanceof Element)) return;
  const control = event.target.closest<HTMLElement>(
    '[data-gallery-thumb], [data-gallery-previous], [data-gallery-next]',
  );
  const gallery = control?.closest<HTMLElement>('[data-model-gallery]');
  if (control && gallery) {
    if (control.matches('[data-gallery-thumb]')) {
      showSlide(gallery, Number(control.dataset.galleryIndex));
    } else {
      const currentIndex = Number(gallery.dataset.activeIndex ?? 0);
      showSlide(gallery, currentIndex + (control.matches('[data-gallery-next]') ? 1 : -1));
    }
    return;
  }

  const trigger = event.target.closest<HTMLImageElement>('[data-lightbox-trigger], [data-lightbox-article]');
  if (trigger) {
    openLightbox(trigger);
    return;
  }

  const dialog = event.target.closest<HTMLDialogElement>('[data-lightbox-dialog][open]');
  if (!dialog) return;
  if (
    event.target === dialog ||
    event.target.matches('[data-lightbox-content]') ||
    event.target.closest('[data-lightbox-close], [data-lightbox-counter]') ||
    (dialog.hasAttribute('data-lightbox-single-mode') && event.target.matches('[data-lightbox-image]'))
  ) {
    dialog.close();
  } else if (event.target.closest('[data-lightbox-prev], [data-lightbox-next]')) {
    const direction = event.target.closest('[data-lightbox-next]') ? 1 : -1;
    showLightboxSlide(dialog, Number(dialog.dataset.lightboxIndex) + direction);
  }
});

document.addEventListener('keydown', (event) => {
  if (!(event.target instanceof Element)) return;
  const trigger = event.target.closest<HTMLImageElement>('[data-lightbox-trigger], [data-lightbox-article]');
  if (trigger && (event.key === 'Enter' || event.key === ' ')) {
    event.preventDefault();
    openLightbox(trigger);
    return;
  }

  const dialog = event.target.closest<HTMLDialogElement>('[data-lightbox-dialog][open]');
  if (dialog && event.key === 'Escape') {
    event.preventDefault();
    dialog.close();
    return;
  }
  if (dialog && (activeGallery || articleImages.length > 1) && ['ArrowLeft', 'ArrowRight'].includes(event.key)) {
    event.preventDefault();
    showLightboxSlide(dialog, Number(dialog.dataset.lightboxIndex ?? 0) + (event.key === 'ArrowRight' ? 1 : -1));
    return;
  }

  const gallery = event.target.closest<HTMLElement>('[data-model-gallery]');
  if (!gallery || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
  event.preventDefault();
  const currentIndex = Number(gallery.dataset.activeIndex ?? 0);
  showSlide(gallery, currentIndex + (event.key === 'ArrowRight' ? 1 : -1));
});

document.addEventListener('close', (event) => {
  const dialog = event.target;
  if (!(dialog instanceof HTMLDialogElement) || !dialog.matches('[data-lightbox-dialog]') || dialog.open) return;
  if (document.querySelector('[data-lightbox-dialog][open]')) return;
  document.body.classList.remove('aw-lightbox-open');
  if (opener?.isConnected) opener.focus();
  opener = null;
  activeGallery = null;
  articleImages = [];
}, true);

document.addEventListener('astro:before-swap', () => {
  opener = null;
  activeGallery = null;
  articleImages = [];
  document.querySelectorAll<HTMLDialogElement>('[data-lightbox-dialog][open]').forEach((dialog) => dialog.close());
  document.body.classList.remove('aw-lightbox-open');
});
