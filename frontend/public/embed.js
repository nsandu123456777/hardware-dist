/**
 * Zorah CRM Scheduler Embed Widget
 *
 * This script allows external websites to embed the Zorah scheduler
 * in three ways:
 * 1. Popup - Opens scheduler in a new popup window
 * 2. Inline - Embeds scheduler in an iframe within a container
 * 3. Widget - Floating button that opens a popup
 *
 * Usage:
 *   <script src="https://app.zorahcrm.com/embed.js"></script>
 *
 *   // Popup mode
 *   ZorahScheduler.open('tenant-slug', 'meeting-type-slug');
 *
 *   // Inline mode
 *   ZorahScheduler.inline('#container', 'tenant-slug', 'meeting-type-slug');
 *
 *   // Widget mode (floating button)
 *   ZorahScheduler.widget({
 *     tenantSlug: 'tenant-slug',
 *     meetingSlug: 'meeting-type-slug',
 *     buttonText: 'Book a Meeting',
 *   });
 */

(function() {
  'use strict';

  // Get base URL from script src or default
  var scripts = document.getElementsByTagName('script');
  var currentScript = scripts[scripts.length - 1];
  var scriptSrc = currentScript.src || '';
  var SCHEDULER_BASE_URL = scriptSrc.replace('/embed.js', '') || 'https://app.zorahcrm.com';

  // Ensure we have the correct base URL
  if (SCHEDULER_BASE_URL.indexOf('localhost') === -1 && SCHEDULER_BASE_URL.indexOf('http') === -1) {
    SCHEDULER_BASE_URL = 'https://app.zorahcrm.com';
  }

  /**
   * Open scheduler in a popup window
   *
   * @param {string} tenantSlug - The tenant's URL slug
   * @param {string} meetingSlug - The meeting type's URL slug
   * @param {object} options - Optional settings (width, height)
   */
  function open(tenantSlug, meetingSlug, options) {
    options = options || {};
    var url = SCHEDULER_BASE_URL + '/book/' + tenantSlug + '/' + meetingSlug;
    var width = options.width || 500;
    var height = options.height || 700;
    var left = (window.screen.width - width) / 2;
    var top = (window.screen.height - height) / 2;

    window.open(
      url,
      'zorah-scheduler',
      'width=' + width + ',height=' + height + ',left=' + left + ',top=' + top + ',toolbar=no,menubar=no,scrollbars=yes'
    );
  }

  /**
   * Embed scheduler inline in an iframe
   *
   * @param {string|HTMLElement} container - CSS selector or DOM element
   * @param {string} tenantSlug - The tenant's URL slug
   * @param {string} meetingSlug - The meeting type's URL slug
   * @param {object} options - Optional settings
   * @returns {HTMLIFrameElement} The created iframe element
   */
  function inline(container, tenantSlug, meetingSlug, options) {
    options = options || {};

    var element = typeof container === 'string'
      ? document.querySelector(container)
      : container;

    if (!element) {
      console.error('ZorahScheduler: Container not found');
      return null;
    }

    var iframe = document.createElement('iframe');
    iframe.src = SCHEDULER_BASE_URL + '/book/' + tenantSlug + '/' + meetingSlug + '?embed=true';
    iframe.style.width = options.width || '100%';
    iframe.style.height = options.height || '700px';
    iframe.style.border = 'none';
    iframe.style.borderRadius = options.borderRadius || '8px';
    iframe.style.overflow = 'hidden';
    iframe.allow = 'payment';
    iframe.setAttribute('loading', 'lazy');

    element.appendChild(iframe);

    // Listen for messages from iframe
    function handleMessage(event) {
      // Verify origin
      if (event.origin !== SCHEDULER_BASE_URL) return;

      if (event.data && event.data.type === 'zorah-booking-complete') {
        if (options.onBookingComplete && typeof options.onBookingComplete === 'function') {
          options.onBookingComplete(event.data.booking);
        }
      }

      if (event.data && event.data.type === 'zorah-resize') {
        iframe.style.height = event.data.height + 'px';
      }
    }

    window.addEventListener('message', handleMessage);

    // Return iframe for reference
    iframe._cleanup = function() {
      window.removeEventListener('message', handleMessage);
    };

    return iframe;
  }

  /**
   * Create a floating widget button
   *
   * @param {object} options - Widget configuration
   * @returns {HTMLButtonElement} The created button element
   */
  function widget(options) {
    options = options || {};

    if (!options.tenantSlug || !options.meetingSlug) {
      console.error('ZorahScheduler.widget requires tenantSlug and meetingSlug');
      return null;
    }

    var buttonText = options.buttonText || 'Book a Meeting';
    var position = options.position || 'bottom-right';
    var backgroundColor = options.backgroundColor || '#10b981';
    var textColor = options.textColor || '#ffffff';

    // Create button
    var button = document.createElement('button');
    button.innerHTML = buttonText;
    button.className = 'zorah-scheduler-widget-button';
    button.setAttribute('aria-label', buttonText);

    button.onclick = function() {
      open(options.tenantSlug, options.meetingSlug, options);
    };

    // Position styles
    var positions = {
      'bottom-right': 'bottom: 20px; right: 20px;',
      'bottom-left': 'bottom: 20px; left: 20px;',
      'top-right': 'top: 20px; right: 20px;',
      'top-left': 'top: 20px; left: 20px;'
    };

    var positionStyle = positions[position] || positions['bottom-right'];

    // Inject styles (only once)
    if (!document.getElementById('zorah-widget-styles')) {
      var style = document.createElement('style');
      style.id = 'zorah-widget-styles';
      style.textContent = [
        '.zorah-scheduler-widget-button {',
        '  position: fixed;',
        '  ' + positionStyle,
        '  padding: 12px 24px;',
        '  background: ' + backgroundColor + ';',
        '  color: ' + textColor + ';',
        '  border: none;',
        '  border-radius: 8px;',
        '  font-size: 16px;',
        '  font-weight: 500;',
        '  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;',
        '  cursor: pointer;',
        '  box-shadow: 0 4px 12px rgba(0,0,0,0.15);',
        '  transition: transform 0.2s, box-shadow 0.2s;',
        '  z-index: 9999;',
        '}',
        '.zorah-scheduler-widget-button:hover {',
        '  transform: translateY(-2px);',
        '  box-shadow: 0 6px 16px rgba(0,0,0,0.2);',
        '}',
        '.zorah-scheduler-widget-button:active {',
        '  transform: translateY(0);',
        '}'
      ].join('\n');

      document.head.appendChild(style);
    }

    // Apply position
    button.style.cssText = positionStyle + ' position: fixed;';

    document.body.appendChild(button);

    return button;
  }

  /**
   * Remove widget from page
   *
   * @param {HTMLButtonElement} button - The button to remove
   */
  function removeWidget(button) {
    if (button && button.parentNode) {
      button.parentNode.removeChild(button);
    }
  }

  /**
   * Get the base URL being used
   *
   * @returns {string} The scheduler base URL
   */
  function getBaseUrl() {
    return SCHEDULER_BASE_URL;
  }

  // Expose API
  window.ZorahScheduler = {
    open: open,
    inline: inline,
    widget: widget,
    removeWidget: removeWidget,
    getBaseUrl: getBaseUrl
  };

})();
