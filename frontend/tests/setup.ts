import '@testing-library/jest-dom';

// jsdom does not implement WebGL getContext; return null cleanly for 3D stage fallback tests.
if (typeof HTMLCanvasElement !== 'undefined') {
  HTMLCanvasElement.prototype.getContext = (() => null) as typeof HTMLCanvasElement.prototype.getContext;
}
