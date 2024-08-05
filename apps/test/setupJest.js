import 'whatwg-fetch';

/**
 * Import locales to jest environment
 */
import '../build/locales/en_us/common_locale.js';
import '../build/locales/en_us/aichat_locale.js';
import '../build/locales/en_us/applab_locale.js';
import '../build/locales/en_us/javalab_locale.js';
import '../build/locales/en_us/music_locale.js';
import '../build/locales/en_us/netsim_locale.js';
import '../build/locales/en_us/standaloneVideo_locale.js';
import '../build/locales/en_us/tutorialExplorer_locale.js';
import '../build/locales/en_us/weblab_locale.js';
import '../build/locales/en_us/gamelab_locale.js';
import '../build/locales/en_us/poetry_locale.js';
import '../build/locales/en_us/spritelab_locale.js';
import '../build/locales/en_us/studio_locale.js';
import '../build/locales/en_us/craft_locale.js';
import '../build/locales/en_us/flappy_locale.js';

import Adapter from '@wojtekmaj/enzyme-adapter-react-17';
import enzyme from 'enzyme'; // eslint-disable-line no-restricted-imports
import mockFetch from 'jest-fetch-mock';
import $ from 'jquery';
import {TextEncoder, TextDecoder} from 'util';

enzyme.configure({adapter: new Adapter()});
window.IN_UNIT_TEST = true;
window.IN_STORYBOOK = false;
window.scrollTo = jest.fn();
window.fetch = mockFetch;

global.ResizeObserver = jest.fn().mockImplementation(() => ({
  observe: jest.fn(),
  unobserve: jest.fn(),
  disconnect: jest.fn(),
}));

Range.prototype.getBoundingClientRect = () => ({
  bottom: 0,
  height: 0,
  left: 0,
  right: 0,
  top: 0,
  width: 0,
});

Range.prototype.getClientRects = () => ({
  item: () => null,
  length: 0,
  [Symbol.iterator]: jest.fn(),
});

// jQuery visibility tests (showProjectAdminTest)
// https://github.com/jsdom/jsdom/issues/1048
window.Element.prototype.getClientRects = function () {
  var node = this;
  while (node) {
    if (node === document) {
      break;
    }
    // don't know why but style is sometimes undefined
    if (
      !node.style ||
      node.style.display === 'none' ||
      node.style.visibility === 'hidden'
    ) {
      return [];
    }
    node = node.parentNode;
  }
  var self = $(this);
  return [{width: self.width(), height: self.height()}];
};

const SUPPRESSED_ERRORS = [
  // Example error message:
  //
  //       Warning: An update to RubricContainer inside a test was not wrapped in act(...).
  //
  //       When testing, code that causes React state updates should be wrapped into act(...):
  //
  //       act(() => {
  //         /* fire events that update state */
  //       });
  //       /* assert on the output */
  //
  //       This ensures that you're testing the behavior the user would see in the browser. Learn more at https://reactjs.org/link/wrap-tests-with-act
  //
  // Unfortunately we sometimes get this message when rendering the initial component.
  //
  // Don't disable this one globally because it could represent a real problem.
  // If you want you can suppress it for a specific test (see RubricContainerTest).
  // 'not wrapped in act',

  // Full error message:
  //   "Warning: Can't perform a React state update on an unmounted component.
  //   This is a no-op, but it indicates a memory leak in your application."
  // this means you have called setState after your component has unmounted. according to
  // https://reacttraining.com/blog/setting-state-on-unmounted-component,
  // this probably does not actually mean you have a memory leak.
  // Either way, the warning will be going away in react 18.
  "Can't perform a React state update on an unmounted component.",

  // we use jest-fetch-mock to mock fetch requests in unit tests, which uses
  // cross-fetch, which in turn uses node-fetch. This error message comes from
  // node-fetch, when we encounter calls like `fetch('/foo')` in unit tests.
  // node-fetch maintainers say they won't fix this:
  // https://github.com/node-fetch/node-fetch/issues/481 since this doesn't seem
  // to prevent us from mocking these calls, it seems safe to ignore.
  'Only absolute URLs are supported',
];

function getConsoleMessage(args) {
  if (typeof args[0] === 'string') {
    return args[0];
  }
  if (args[0] instanceof Error) {
    return args[0].message;
  }
}

// filter out unactionable error messages to keep them from cluttering our test output
function suppressError(message) {
  return SUPPRESSED_ERRORS.some(error => message.includes(error));
}

(() => {
  const originalConsole = window.console;

  window.console = {
    ...window.console,

    error: (...args) => {
      const message = getConsoleMessage(args);
      if (message && suppressError(message)) {
        return true;
      }
      originalConsole.error(...args);
    },
  };
})();

global.$ = global.jQuery = $;
global.IN_UNIT_TEST = true;
global.TextEncoder = TextEncoder;
global.TextDecoder = TextDecoder;
global.PISKEL_DEVELOPMENT_MODE = 'false';

jest.mock('@cdo/apps/lib/util/firehose', () => ({
  putRecord: jest.fn(),
}));
// Mock out toImage as it produces a live image relying on browser callbacks to properly instantiate
// imageUtils is tested in the integration test suite instead of jest.
jest.mock('@cdo/apps/imageUtils', () => ({
  ...jest.requireActual('@cdo/apps/imageUtils'),
  toImage: jest.fn(),
  dataURIToSourceSize: jest.fn(),
}));
fetch.mockIf('/api/v1/users/current', JSON.stringify(''));
