/* Plays the animated diagrams ("pieces") on the page.
   A piece is an SVG whose elements carry data-in / data-out times in seconds.
   The picture is a pure function of the current time, so it can be scrubbed.
   Playback loops while the piece is on screen. */
(function () {
  'use strict';

  var FADE_IN = 0.5, FADE_OUT = 0.4, RISE = 14;
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function ease(x) {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    return x * x * (3 - 2 * x);
  }

  function setup(root) {
    var duration = parseFloat(root.getAttribute('data-duration'));
    var svg = root.querySelector('svg');
    var bar = root.querySelector('.piece__bar');
    var button = root.querySelector('.piece__play');
    var track = root.querySelector('.piece__track');
    var fill = root.querySelector('.piece__fill');

    var items = Array.prototype.map.call(svg.querySelectorAll('[data-in]'), function (el) {
      var out = el.getAttribute('data-out');
      return {
        el: el,
        tin: parseFloat(el.getAttribute('data-in')),
        tout: out === null ? Infinity : parseFloat(out),
        rise: !el.hasAttribute('data-flat')
      };
    });

    var t = 0, playing = false, last = 0, frame = 0;
    var heldByUser = false;   // paused by the viewer, so scrolling must not resume it

    function render() {
      items.forEach(function (it) {
        var a = ease((t - it.tin) / FADE_IN);
        var b = 1 - ease((t - it.tout) / FADE_OUT);
        it.el.style.opacity = (a * b).toFixed(3);
        if (it.rise) it.el.style.transform = 'translateY(' + ((1 - a) * RISE).toFixed(1) + 'px)';
      });
      // fade the last picture out before the loop restarts; a paused picture stays whole
      svg.style.opacity = playing ? (1 - ease((t - duration + FADE_OUT) / FADE_OUT)).toFixed(3) : 1;
      fill.style.width = (t / duration * 100).toFixed(2) + '%';
      track.setAttribute('aria-valuenow', t.toFixed(1));
    }

    function setPlaying(on) {
      playing = on;
      root.classList.toggle('is-paused', !on);
      button.setAttribute('aria-label', on ? 'Pause' : 'Play');
      cancelAnimationFrame(frame);
      if (on) {
        last = 0;
        frame = requestAnimationFrame(tick);
      }
    }

    function tick(now) {
      if (!playing) return;
      if (last) t += Math.min((now - last) / 1000, 0.1);
      last = now;
      if (t >= duration) t = 0;   // loop
      render();
      frame = requestAnimationFrame(tick);
    }

    function toggle() {
      if (playing) {
        heldByUser = true;
        setPlaying(false);
        render();
      } else {
        heldByUser = false;
        if (t >= duration) t = 0;
        setPlaying(true);
      }
    }

    function seek(seconds) {
      t = Math.max(0, Math.min(duration, seconds));
      render();
    }

    function seekToPointer(e) {
      var box = track.getBoundingClientRect();
      seek((e.clientX - box.left) / box.width * duration);
    }

    button.addEventListener('click', toggle);
    svg.addEventListener('click', toggle);

    track.addEventListener('pointerdown', function (e) {
      track.setPointerCapture(e.pointerId);
      root.classList.add('is-dragging');
      heldByUser = true;
      setPlaying(false);
      seekToPointer(e);
    });
    track.addEventListener('pointermove', function (e) {
      if (root.classList.contains('is-dragging')) seekToPointer(e);
    });
    ['pointerup', 'pointercancel'].forEach(function (type) {
      track.addEventListener(type, function () { root.classList.remove('is-dragging'); });
    });
    track.addEventListener('keydown', function (e) {
      var step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (!step) return;
      e.preventDefault();
      heldByUser = true;
      setPlaying(false);
      seek(t + step);
    });

    bar.hidden = false;

    if (reduceMotion) {
      // show the finished picture; the play button still works
      t = duration;
      render();
      setPlaying(false);
      return;
    }

    render();
    setPlaying(false);

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        var visible = entries[0].isIntersecting;
        if (visible && !playing && !heldByUser) setPlaying(true);
        if (!visible && playing) setPlaying(false);
      }, { threshold: 0.5 }).observe(root);
    } else {
      setPlaying(true);
    }
  }

  Array.prototype.forEach.call(document.querySelectorAll('[data-piece]'), setup);
})();
