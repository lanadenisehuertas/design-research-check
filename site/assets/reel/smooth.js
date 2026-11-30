// Inertia scrolling for the wheel and trackpad, with Lenis (MIT, assets/vendor/lenis). The page still scrolls
// natively underneath, so sticky stages, anchors and the reel engine keep reading the real scroll position. Touch keeps
// the native scroll; nothing runs under reduced motion; inner scrollers carry data-lenis-prevent.
const reduce = matchMedia("(prefers-reduced-motion: reduce)");
let lenis = null;

function start() {
  if (lenis || reduce.matches || typeof window.Lenis !== "function") return;
  lenis = new window.Lenis({
    lerp: 0.085, // the share of the remaining distance covered each frame: lower is silkier, higher is tighter
    wheelMultiplier: 1,
    smoothWheel: true,
    syncTouch: false,
    anchors: true,
    autoRaf: true,
    autoToggle: true, // pauses while the page itself cannot scroll (an open menu)
  });
}

function stop() {
  if (!lenis) return;
  lenis.destroy();
  lenis = null;
}

reduce.addEventListener("change", () => (reduce.matches ? stop() : start()));
start();
