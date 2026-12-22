class VideoPlaybackManager {
  constructor() {
    this.registry = new Map();
    this.observer = null;
  }

  ensureObserver() {
    if (this.observer || typeof window === "undefined") return;

    this.observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const id = entry.target.dataset.videoCardId;
          const record = this.registry.get(id);
          if (!record) return;

          const visibleNow =
            entry.isIntersecting &&
            entry.intersectionRatio >= record.minThreshold;

          if (record.isVisible !== visibleNow) {
            record.isVisible = visibleNow;
            record.setShouldPlay(visibleNow);
          }
        });
      },
      {
        threshold: [0, 0.75, 0.98, 1.0],
      },
    );
  }

  register(id, el, minThreshold, setShouldPlay) {
    if (!el) return;
    this.ensureObserver();

    el.dataset.videoCardId = id;
    this.registry.set(id, {
      id,
      el,
      minThreshold,
      setShouldPlay,
      isVisible: false,
    });

    this.observer?.observe(el);
  }

  unregister(id) {
    const record = this.registry.get(id);
    if (!record) return;

    this.observer?.unobserve(record.el);
    this.registry.delete(id);
  }

  reconcile() {
    this.registry.forEach((rec) => {
      if (!rec.el) return;
      const rect = rec.el.getBoundingClientRect();
      const vw = window.innerWidth || document.documentElement.clientWidth;
      const vh = window.innerHeight || document.documentElement.clientHeight;

      const visibleW = Math.max(0, Math.min(rect.right, vw) - Math.max(rect.left, 0));
      const visibleH = Math.max(0, Math.min(rect.bottom, vh) - Math.max(rect.top, 0));
      const totalArea = rect.width * rect.height;
      const ratio = totalArea > 0 ? (visibleW * visibleH) / totalArea : 0;

      const visibleNow = ratio >= rec.minThreshold;
      if (rec.isVisible !== visibleNow) {
        rec.isVisible = visibleNow;
        rec.setShouldPlay(visibleNow);
      }
    });
  }

  // Video khatam hone par agar abhi bhi visible hai to turant replay
  notifyEnded(endedId) {
    const rec = this.registry.get(endedId);
    if (!rec || !rec.isVisible) return;

    rec.setShouldPlay(false);
    requestAnimationFrame(() => rec.setShouldPlay(true));
  }
}

export const videoPlaybackManager = new VideoPlaybackManager();