/**
 * Meta pixel + Conversions API (browser side).
 *
 * - Loads the pixel when window.__ENV__.META_PIXEL_ID is set (no-op otherwise).
 * - PageView: one event_id, given to the pixel AND sent to the server endpoint
 *   (/api/event on the chatbot API), so Meta keeps one and drops the duplicate.
 * - Lead: the server sends it when the chatbot saves a contact and returns the
 *   event_id; the widget calls metaTracking.lead(id) so the pixel uses the same id.
 * - context() gives the server the _fbp/_fbc cookies, which a cross-origin
 *   request to Vercel can't read by itself.
 */
(function () {
  'use strict';

  var env = window.__ENV__ || {};
  var pixelId = env.META_PIXEL_ID;
  var endpoint = env.META_EVENT_URL;

  function noop() {}
  if (!pixelId) {
    window.metaTracking = { context: function () { return null; }, lead: noop };
    return;
  }

  function uuid() {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') return window.crypto.randomUUID();
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
      var r = (Math.random() * 16) | 0;
      return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
    });
  }

  function cookie(name) {
    var m = document.cookie.match(new RegExp('(?:^|; )' + name + '=([^;]*)'));
    return m ? decodeURIComponent(m[1]) : null;
  }

  // Standard base code, minus the automatic PageView (we send ours with an event_id).
  /* eslint-disable */
  !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?
  n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;
  n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;
  t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,
  document,'script','https://connect.facebook.net/en_US/fbevents.js');
  /* eslint-enable */
  window.fbq('init', pixelId);

  function context() {
    return { fbp: cookie('_fbp'), fbc: cookie('_fbc'), url: window.location.href };
  }

  function toServer(eventName, eventId) {
    if (!endpoint) return;
    var c = context();
    var body = JSON.stringify({ event_name: eventName, event_id: eventId, url: c.url, fbp: c.fbp, fbc: c.fbc });
    // text/plain keeps this a "simple" cross-origin request (no preflight), which sendBeacon needs.
    var blob = new Blob([body], { type: 'text/plain;charset=UTF-8' });
    if (navigator.sendBeacon && navigator.sendBeacon(endpoint, blob)) return;
    fetch(endpoint, { method: 'POST', body: body, keepalive: true, mode: 'cors' }).catch(noop);
  }

  var pageViewId = uuid();
  window.fbq('track', 'PageView', {}, { eventID: pageViewId });
  // Give the pixel a moment to set _fbp, so the server event carries it too.
  setTimeout(function () { toServer('PageView', pageViewId); }, 1500);

  window.metaTracking = {
    context: context,
    lead: function (eventId) {
      if (eventId) window.fbq('track', 'Lead', { content_name: 'Portfolio chatbot' }, { eventID: eventId });
    }
  };
})();
