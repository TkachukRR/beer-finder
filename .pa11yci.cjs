// WCAG 2.2 AA with axe-core and HTML_CodeSniffer: the start page, a search and
// the dialogs. The beers come from PunkAPI or, if it is down, from data/.
const url = `${process.env.PA11Y_BASE_URL ?? 'http://localhost:8080'}/`;
const beersAreShown = 'wait for element .beer to be visible';

module.exports = {
  defaults: {
    standard: 'WCAG2AA',
    runners: ['axe', 'htmlcs'],
    timeout: 60000,
    // axe "incomplete" results (it could not compute the colors, e.g. text
    // over photos) are reported as warnings; confirmed violations stay errors.
    levelCapWhenNeedsReview: 'warning',
    chromeLaunchConfig: {
      ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}),
      args: ['--no-sandbox', '--force-prefers-reduced-motion'],
    },
  },
  urls: [
    { url, actions: [beersAreShown] },
    {
      url: `${url}#search`,
      actions: [
        beersAreShown,
        'set field #search to punk',
        'click element .search__button',
        'wait for element .history to be visible',
      ],
    },
    {
      url: `${url}#details`,
      actions: [
        beersAreShown,
        'click element .beer__name button',
        'wait for element .details to be visible',
      ],
    },
    {
      url: `${url}#favourites`,
      actions: [
        beersAreShown,
        'click element .button--favourite',
        'click element .header__favourites',
        'wait for element .favourites to be visible',
      ],
    },
    {
      url: `${url}#comparison`,
      actions: [
        beersAreShown,
        'click element .beer:nth-child(1) .beer__actions button:nth-child(2)',
        'click element .beer:nth-child(2) .beer__actions button:nth-child(2)',
        'click element .compare-bar .button',
        'wait for element .measure to be visible',
      ],
    },
  ],
};
